"use strict";
/** Request-scoped correlation preview. No durable data; for production use /api/case-ledger. */
const {correlate}=require("../vendor-debit/core/communication-index");
module.exports=async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
 try{
  const input=req.body||{},messages=input.messages;
  if(JSON.stringify(input).length>260000)return res.status(413).json({error:"REQUEST_TOO_LARGE",hint:"For ongoing correspondence use database-backed incremental intake"});
  const pageOffset=input.pageOffset??0,pageSize=input.pageSize??50;
  return res.status(200).json({...correlate(messages,{offset:pageOffset,limit:pageSize,includeMessages:false}),externalWrites:false,persistence:"REQUEST_ONLY",requestLimitNote:"Per-request payload only; no lifetime email count limit"});
 }catch(e){return res.status(422).json({error:e.message});}
};
