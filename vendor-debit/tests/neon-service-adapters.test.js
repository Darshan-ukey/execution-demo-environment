"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const s=require("../neon/service-adapters");
const env={DATABASE_URL:"postgres://fixture",NEON_AUTH_BASE_URL:"https://auth.example",NEON_AUTH_JWKS_URL:"https://auth.example/jwks",
 NEON_AI_GATEWAY_BASE_URL:"https://gateway.example",NEON_AI_GATEWAY_TOKEN:"test-token",NEON_AI_MODEL:"test-model",
 AWS_ACCESS_KEY_ID:"fixture",AWS_SECRET_ACCESS_KEY:"fixture-secret",AWS_ENDPOINT_URL_S3:"https://s3.example",AWS_REGION:"us-east-2",
 NEON_REALTIME_URL:"https://realtime.example",NEON_REALTIME_SECRET:"very-private-realtime-key-123",NEON_FUNCTION_HEALTH_URL:"https://health.example"};
test("all six Neon services require their actual branch env values",()=>{
 for(const k of Object.keys(s.SERVICE_KEYS))assert.equal(s.configured(k,env),true);
 for(const k of Object.keys(s.SERVICE_KEYS)){const copy={...env};delete copy[s.SERVICE_KEYS[k][0]];assert.equal(s.configured(k,copy),false);}
 assert.throws(()=>s.configured("mystery",env),/UNKNOWN_NEON_SERVICE/);
});
test("postgres ping uses a bounded pool and closes it",async()=>{
 let closed=false;
 class FakePool{async query(q){assert.match(q,/SELECT 1/);return {rows:[{ok:1}]};}async end(){closed=true;}}
 const r=await s.postgresPing({env,Pool:FakePool});assert.equal(r.ok,true);assert.equal(closed,true);
});
test("auth JWKS probe checks keys and rejects empty responses",async()=>{
 const f=async()=>({ok:true,json:async()=>({keys:[{kid:"demo"}]})});
 assert.equal((await s.authJwksPing({env,fetchImpl:f})).keyCount,1);
 await assert.rejects(()=>s.authJwksPing({env,fetchImpl:async()=>({ok:true,json:async()=>({keys:[]})})}),/NEON_AUTH_JWKS_EMPTY/);
});
test("gateway model discovery and bounded advisory call use server token",async()=>{
 let calls=[];
 const f=async (url,req)=>{calls.push({url:String(url),req});return req.method==="GET"
 ?{ok:true,json:async()=>({data:[{id:"test-model"}]})}
 :{ok:true,json:async()=>({choices:[{message:{content:"Invoice needs evidence review"}}]})};};
 const models=await s.gatewayModels({env,fetchImpl:f});assert.equal(models.modelCount,1);
 const answer=await s.gatewaySummary("Invoice INV-1 is disputed",{env,fetchImpl:f});
 assert.equal(answer.appliedActions.length,0);assert.equal(answer.financialAuthority,"NONE");
 assert.ok(calls[0].req.headers.Authorization.includes("test-token"));
 assert.equal(JSON.parse(calls[1].req.body).max_tokens,220);
 await assert.rejects(()=>s.gatewaySummary("x".repeat(3001),{env,fetchImpl:f}),/INVALID_AI_CONTEXT/);
});
test("private storage can upload, read back and delete a probe object",async()=>{
 const calls=[];let destroyed=false;
 class PutObjectCommand{constructor(input){this.input=input;}}
 class GetObjectCommand{constructor(input){this.input=input;}}
 class DeleteObjectCommand{constructor(input){this.input=input;}}
 class FakeS3{
  async send(command){calls.push(command);if(command instanceof GetObjectCommand)return {Body:{transformToByteArray:async()=>Buffer.from("probe")}};return {};}
  destroy(){destroyed=true;}
 }
 const r=await s.storageRoundTrip("probe",{env,S3Client:FakeS3,commands:{PutObjectCommand,GetObjectCommand,DeleteObjectCommand}});
 assert.equal(r.ok,true);assert.equal(r.bytes,5);
 assert.equal(calls.length,3);assert.equal(calls[0].input.Bucket,"vendor-debit-evidence");assert.equal(destroyed,true);
});
test("Neon Function GET and realtime configuration do not expose any secret",async()=>{
 const health=await s.functionPing({env,fetchImpl:async()=>({ok:true,json:async()=>({service:"vendor-debit-neon",status:"ok",version:1})})});
 assert.equal(health.ok,true);
 const real=s.realtimeConfig({env});assert.equal(real.configured,true);assert.equal(real.liveSubscriptionVerified,false);
 assert.ok(!JSON.stringify(real).includes(env.NEON_REALTIME_SECRET));
});
test("no Neon credentials or URL means fail closed before network access",async()=>{
 await assert.rejects(()=>s.gatewayModels({env:{},fetchImpl:async()=>{throw Error("SHOULD_NOT_FETCH")}}),/NOT_CONFIGURED/);
 await assert.rejects(()=>s.authJwksPing({env:{...env,NEON_AUTH_JWKS_URL:"http://unsafe.example"},fetchImpl:async()=>{throw Error("SHOULD_NOT_FETCH")}}),/NEON_HTTPS_REQUIRED/);
});
