"use strict";
/**
 * Backend-only Neon adapters for a static Vercel + Node API application.
 * No credentials are imported into HTML or browser JavaScript.
 * Each method fails closed when the linked Neon branch's env vars are absent.
 */
const SERVICE_KEYS={
 postgres:["DATABASE_URL"],
 auth:["NEON_AUTH_BASE_URL","NEON_AUTH_JWKS_URL"],
 gateway:["NEON_AI_GATEWAY_BASE_URL","NEON_AI_GATEWAY_TOKEN"],
 storage:["AWS_ACCESS_KEY_ID","AWS_SECRET_ACCESS_KEY","AWS_ENDPOINT_URL_S3","AWS_REGION"],
 realtime:["NEON_REALTIME_URL","NEON_REALTIME_SECRET"],
 functions:["NEON_FUNCTION_HEALTH_URL"]
};
function configured(service,env=process.env){
 const keys=SERVICE_KEYS[service];if(!keys)throw Error("UNKNOWN_NEON_SERVICE");
 return keys.every(key=>typeof env[key]==="string"&&env[key].length>0);
}
function requireService(service,env){
 if(!configured(service,env))throw Error("NEON_"+service.toUpperCase()+"_NOT_CONFIGURED");
}
function safeUrl(value){const url=new URL(value);if(url.protocol!=="https:"&&!["localhost","127.0.0.1"].includes(url.hostname))throw Error("NEON_HTTPS_REQUIRED");return url;}
async function postgresPing({env=process.env,Pool}={}){
 requireService("postgres",env);
 const Driver=Pool||require("pg").Pool, pool=new Driver({connectionString:env.DATABASE_URL,max:1,connectionTimeoutMillis:6000});
 try{const r=await pool.query("SELECT 1 AS ok");return {service:"postgres",ok:r.rows?.[0]?.ok===1};}finally{await pool.end();}
}
async function authJwksPing({env=process.env,fetchImpl=fetch}={}){
 requireService("auth",env);
 const url=safeUrl(env.NEON_AUTH_JWKS_URL);
 const r=await fetchImpl(url,{method:"GET",headers:{"Accept":"application/json"},signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("NEON_AUTH_JWKS_UNREACHABLE");
 const x=await r.json();
 if(!Array.isArray(x.keys)||!x.keys.length)throw Error("NEON_AUTH_JWKS_EMPTY");
 return {service:"auth",ok:true,keyCount:x.keys.length}; // Not a login or JWT validation proof
}
async function gatewayModels({env=process.env,fetchImpl=fetch}={}){
 requireService("gateway",env);
 const url=safeUrl(env.NEON_AI_GATEWAY_BASE_URL);
 url.pathname=url.pathname.replace(/\/$/,"")+"/v1/models";
 const r=await fetchImpl(url,{method:"GET",headers:{"Authorization":"Bearer "+env.NEON_AI_GATEWAY_TOKEN},signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("NEON_AI_GATEWAY_UNAVAILABLE");
 const x=await r.json();return {service:"gateway",ok:Array.isArray(x.data),modelCount:Array.isArray(x.data)?x.data.length:0};
}
async function gatewaySummary(context,{env=process.env,fetchImpl=fetch}={}){
 requireService("gateway",env);
 const model=env.NEON_AI_MODEL;
 if(!model)throw Error("NEON_AI_MODEL_NOT_CONFIGURED");
 if(typeof context!=="string"||context.length>3000)throw Error("INVALID_AI_CONTEXT");
 const url=safeUrl(env.NEON_AI_GATEWAY_BASE_URL);
 url.pathname=url.pathname.replace(/\/$/,"")+"/v1/chat/completions";
 const r=await fetchImpl(url,{method:"POST",headers:{"Authorization":"Bearer "+env.NEON_AI_GATEWAY_TOKEN,"Content-Type":"application/json"},
 body:JSON.stringify({model,max_tokens:220,temperature:0,messages:[
  {role:"system",content:"Summarize vendor-debit operational context. Do not approve claims, fabricate vendor agreement, perform posting, or issue external communications."},
  {role:"user",content:context}
 ]}),signal:AbortSignal.timeout(15000)});
 if(!r.ok)throw Error("NEON_AI_GATEWAY_UNAVAILABLE");
 const x=await r.json(),text=x.choices?.[0]?.message?.content;
 if(typeof text!=="string"||text.length>4000)throw Error("INVALID_GATEWAY_OUTPUT");
 return {service:"gateway",model,text,appliedActions:[],financialAuthority:"NONE"};
}
function storageClient({env=process.env,S3Client}={}){
 requireService("storage",env);const Driver=S3Client||require("@aws-sdk/client-s3").S3Client;
 safeUrl(env.AWS_ENDPOINT_URL_S3);
 return new Driver({region:env.AWS_REGION,endpoint:env.AWS_ENDPOINT_URL_S3,forcePathStyle:true,credentials:{accessKeyId:env.AWS_ACCESS_KEY_ID,secretAccessKey:env.AWS_SECRET_ACCESS_KEY}});
}
async function storageRoundTrip(bytes,{env=process.env,S3Client,commands}={}){
 const data=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes||"");
 if(!data.length||data.length>1024*1024)throw Error("INVALID_STORAGE_PROBE_SIZE");
 const c=storageClient({env,S3Client});
 const sdk=commands||require("@aws-sdk/client-s3");
 const bucket="vendor-debit-evidence";
 const key="probe/"+require("node:crypto").randomUUID()+".txt";
 let stored=false;
 try{
  await c.send(new sdk.PutObjectCommand({Bucket:bucket,Key:key,Body:data,ContentType:"text/plain"}));stored=true;
  const got=await c.send(new sdk.GetObjectCommand({Bucket:bucket,Key:key}));
  const out=Buffer.from(await got.Body.transformToByteArray());
  if(!out.equals(data))throw Error("NEON_STORAGE_READBACK_MISMATCH");
  return {service:"storage",ok:true,bytes:out.length};
 }finally{
  if(stored)await c.send(new sdk.DeleteObjectCommand({Bucket:bucket,Key:key}));
  c.destroy?.();
 }
}
async function functionPing({env=process.env,fetchImpl=fetch}={}){
 requireService("functions",env);
 const url=safeUrl(env.NEON_FUNCTION_HEALTH_URL);
 const r=await fetchImpl(url,{method:"GET",signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error("NEON_FUNCTION_UNAVAILABLE");
 const x=await r.json();
 if(x?.service!=="vendor-debit-neon"||x?.status!=="ok")throw Error("NEON_FUNCTION_INVALID_RESPONSE");
 return {service:"functions",ok:true,version:x.version};
}
function realtimeConfig({env=process.env}={}){
 requireService("realtime",env);
 const url=safeUrl(env.NEON_REALTIME_URL);
 return {service:"realtime",configured:true,endpoint:url.origin,secretServerOnly:true,liveSubscriptionVerified:false};
}
module.exports={SERVICE_KEYS,configured,requireService,postgresPing,authJwksPing,gatewayModels,gatewaySummary,storageClient,storageRoundTrip,functionPing,realtimeConfig};
