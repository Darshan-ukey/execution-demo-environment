"use strict";
/** Authorized, read-only Neon service readiness probe.
 * Does not test billable inference, send mail, or write financial records. */
const adapters=require("../vendor-debit/neon/service-adapters");
const {authorized}=require("./case-ledger");
module.exports=async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(!process.env.DEMO_OPERATOR_TOKEN||!authorized(req,process.env.DEMO_OPERATOR_TOKEN))return res.status(401).json({error:"DEMO_ACCESS_REQUIRED"});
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
   if(name==="storage")result[name].probe={note:"Use an authenticated write/read/delete round-trip acceptance test before enabling uploads."};
   if(name==="realtime")result[name].probe={note:"Sealed-query subscription and mutation verification required; secrets must never reach browsers."};
  }catch(e){result[name].probe={ok:false,error:"NEON_SERVICE_PROBE_FAILED"};}
 }
 return res.status(200).json({services:result,source:"ACTUAL_SERVER_ENV",externalFinancialWrites:false});
};
