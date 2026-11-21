"use strict";
const runtime=require("../vendor-debit/core/agent-task-runtime");
module.exports=async function handler(req,res){
 if(req.query?.view==="personas"||/(?:[?&])view=personas(?:&|$)/.test(req.url||"")){
  if(req.method!=="GET"){res.setHeader("Cache-Control","no-store");return res.status(405).json({error:"METHOD_NOT_ALLOWED"});}
  const {manifest}=require("../vendor-debit/core/agent-personas"),{manifest:contracts}=require("../vendor-debit/core/agent-contracts");
  res.setHeader("Cache-Control","public, max-age=300");
  return res.status(200).json({version:"synthetic-mvp-1",agents:manifest(),contracts:contracts(),financialAuthority:"DETERMINISTIC_WORKFLOW_ONLY",synthetic:true});
 }
 res.setHeader("Cache-Control","no-store");if(req.method!=="POST")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});try{const body=req.body||{};if(JSON.stringify(body).length>70000||!Array.isArray(body.events)||body.events.length>40)throw Error("INVALID_TASK_REQUEST");let s=runtime.create(body.caseId);for(const e of body.events)s=runtime.dispatch(s,e);return res.status(200).json({...runtime.inspection(s),persistence:"REQUEST_REPLAY_ONLY",externalWrites:false});}catch(e){return res.status(422).json({error:e.message});}};
