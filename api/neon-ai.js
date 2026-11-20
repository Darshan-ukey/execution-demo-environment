"use strict";
const {gatewaySummary}=require("../vendor-debit/neon/service-adapters");
const {authorized}=require("./case-ledger");
/** Optional read-only AI summary. Requires configured Neon AI Gateway and demo authorization. */
module.exports=async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(!process.env.DEMO_OPERATOR_TOKEN||!authorized(req,process.env.DEMO_OPERATOR_TOKEN))return res.status(401).json({error:"DEMO_ACCESS_REQUIRED"});
 if(req.method!=="POST")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
 const context=req.body?.context;
 if(typeof context!=="string"||context.length<1||context.length>3000)return res.status(422).json({error:"INVALID_AI_CONTEXT"});
 try{return res.status(200).json(await gatewaySummary(context));}
 catch(e){const msg=e.message||"";return res.status(msg.includes("NOT_CONFIGURED")?503:502).json({error:"NEON_AI_UNAVAILABLE",appliedActions:[]});}
};
