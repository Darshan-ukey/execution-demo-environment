"use strict";
const adapters=require("../vendor-debit/neon/service-adapters");
const {authorized}=require("./case-ledger");
module.exports=async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(!process.env.DEMO_OPERATOR_TOKEN||!authorized(req,process.env.DEMO_OPERATOR_TOKEN))return res.status(401).json({error:"DEMO_ACCESS_REQUIRED"});
 const op=String(req.query?.operation||"readiness");
 if(op==="ai"){
  if(req.method!=="POST")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
  const context=req.body?.context;
  if(typeof context!=="string"||context.length<1||context.length>3000)return res.status(422).json({error:"INVALID_AI_CONTEXT"});
  try{return res.status(200).json(await adapters.gatewaySummary(context));}
  catch(e){return res.status(String(e.message||"").includes("NOT_CONFIGURED")?503:502).json({error:"NEON_AI_UNAVAILABLE",appliedActions:[]});}
 }
 if(op==="evidence"){
  if(req.method!=="POST")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
  if(req.body?.operation!=="HEALTH_PROBE")return res.status(422).json({error:"UNSUPPORTED_STORAGE_OPERATION"});
  try{return res.status(200).json(await adapters.storageRoundTrip(Buffer.from("Vendor debit private storage probe: no case data")));}
  catch{return res.status(503).json({error:"NEON_STORAGE_UNAVAILABLE"});}
 }
 if(op!=="readiness")return res.status(422).json({error:"UNKNOWN_OPERATION"});
 if(req.method!=="GET")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
 const service=String(req.query?.service||"all"),allowed=["postgres","auth","gateway","storage","functions","realtime"];
 if(!allowed.includes(service)&&service!=="all")return res.status(422).json({error:"UNKNOWN_NEON_SERVICE"});
 const checks=service==="all"?allowed:[service],result={};
 for(const name of checks){
  result[name]={configured:adapters.configured(name)};
  if(!result[name].configured)continue;
  try{
   if(name==="postgres")result[name].probe=await adapters.postgresPing();
   if(name==="auth")result[name].probe=await adapters.authJwksPing();
   if(name==="gateway")result[name].probe=await adapters.gatewayModels();
   if(name==="functions")result[name].probe=await adapters.functionPing();
   if(name==="storage")result[name].probe={note:"Authenticated storage round-trip verification required."};
   if(name==="realtime")result[name].probe={note:"Authenticated subscription verification required.",...adapters.realtimeConfig()};
  }catch{result[name].probe={ok:false,error:"NEON_SERVICE_PROBE_FAILED"};}
 }
 return res.status(200).json({services:result,source:"ACTUAL_SERVER_ENV",externalFinancialWrites:false});
};
