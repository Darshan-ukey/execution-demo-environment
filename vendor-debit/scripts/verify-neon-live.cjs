"use strict";
/** Safe live smoke from linked Codespaces; all synthetic DB writes are rolled back.
 * Only prints a bounded status matrix. Never prints credentials or emails.
 * Run: npm run verify:neon (Node 22+). */
const fs=require("node:fs");
const crypto=require("node:crypto");
const {Pool}=require("pg");
const service=require("../neon/service-adapters");
if(fs.existsSync(".env.local")){
 if(typeof process.loadEnvFile!=="function")throw Error("NODE_22_REQUIRED");
 process.loadEnvFile(".env.local");
}
const env={...process.env};
env.NEON_FUNCTION_HEALTH_URL=env.NEON_FUNCTION_HEALTH_URL||
 "https://br-crimson-snow-bdxe207i-vdneonhealth.compute.c-8.us-east-2.aws.neon.tech/";
const checks=[];
async function check(name,run,{required=true}={}){
 try{
  const detail=await run();
  checks.push({name,status:"PASS",detail});
 }catch(err){
  checks.push({name,status:required?"FAIL":"BLOCKED",reason:err.message==="DATABASE_URL_NOT_CONFIGURED"?"MISSING_DATABASE_ENV":err.message==="NO_AI_GATEWAY_MODELS_OR_CREDITS"?"NO_AVAILABLE_MODELS":"CHECK_FAILED"});
 }
}
async function databaseRoundTrip(){
 if(!env.DATABASE_URL)throw Error("DATABASE_URL_NOT_CONFIGURED");
 const pool=new Pool({connectionString:env.DATABASE_URL,max:1,connectionTimeoutMillis:6000});
 let client,inTransaction=false;
 try{
  client=await pool.connect();
  await client.query("BEGIN");inTransaction=true;
  const id="NEON-TEST-"+crypto.randomUUID();
  await client.query("INSERT INTO public.vd_cases(workspace_id,case_id,vendor,vendor_key,status,first_subject) VALUES($1,$2,$3,$4,'OPEN',$5)",
   ["demo",id,"Synthetic QA Vendor","synthetic-qa-vendor","Temporary readback test"]);
  await client.query("INSERT INTO public.vd_events(workspace_id,case_id,type,actor,event_key,payload) VALUES($1,$2,'SMOKE_TEST','QA',$3,$4::jsonb)",
   ["demo",id,id+":EVENT",JSON.stringify({synthetic:true,financialWrite:false})]);
  const q=await client.query("SELECT c.case_id,e.type FROM public.vd_cases c INNER JOIN public.vd_events e ON e.workspace_id=c.workspace_id AND e.case_id=c.case_id WHERE c.workspace_id=$1 AND c.case_id=$2",["demo",id]);
  if(q.rows.length!==1||q.rows[0].type!=="SMOKE_TEST")throw Error("DATABASE_READBACK_MISMATCH");
  return {caseAndEventReadback:true,rollbackOnExit:true};
 }finally{
  let rollbackFailed=false;
  try{if(client&&inTransaction)await client.query("ROLLBACK");}catch{rollbackFailed=true;}
  client?.release();await pool.end();
  if(rollbackFailed)throw Error("ROLLBACK_NOT_CONFIRMED");
 }
}
async function main(){
 await check("PostgreSQL transaction",databaseRoundTrip);
 await check("Neon Auth JWKS (not sign-in)",async()=>({keyCount:(await service.authJwksPing({env})).keyCount}));
 await check("Neon health function",async()=>({ok:(await service.functionPing({env})).ok}));
 await check("Private storage S3 roundtrip",async()=>({bytes:(await service.storageRoundTrip(Buffer.from("Synthetic safe storage probe"),{env})).bytes}));
 await check("Realtime configuration (not live subscription)",async()=>{
  const v=service.realtimeConfig({env});return {configured:v.configured,liveSubscriptionVerified:false};
 },{required:false});
 await check("AI Gateway model discovery (not inference)",async()=>{
  const v=await service.gatewayModels({env});
  if(v.modelCount===0)throw Error("NO_AI_GATEWAY_MODELS_OR_CREDITS");
  return {modelCount:v.modelCount,inferenceVerified:false};
 },{required:false});
 const failed=checks.filter(x=>x.status==="FAIL");
 console.log(JSON.stringify({status:failed.length?"FAIL":"CORE_CHECKS_COMPLETE",scope:"LIVE_NEON_SYNTHETIC_ONLY",checks,mailboxConnected:false,financialTransactions:0},null,2));
 if(failed.length)process.exitCode=1;
}
main().catch(()=>{console.error("NEON_VERIFICATION_UNAVAILABLE");process.exitCode=1;});
