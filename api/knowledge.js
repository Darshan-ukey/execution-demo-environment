"use strict";
/** Authenticated, read-only V4 reference endpoint. Never executes unverified A5 work. */
const access=require("../vendor-debit/core/demo-role-access");
const reference=require("../vendor-debit/knowledge/v4-process-reference.json");
function createHandler({env=process.env}={}){
 return function handler(req,res){
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  if(req.method!=="GET")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
  if(!env.DEMO_OPERATOR_TOKEN&&env.VD_ACCESS_MODE!=="role_tokens")return res.status(503).json({error:"KNOWLEDGE_AUTH_NOT_CONFIGURED"});
  const principal=access.principal(req,env);
  if(!principal)return res.status(401).json({error:"DEMO_ACCESS_REQUIRED"});
  if(!access.permitted(principal,"read"))return res.status(403).json({error:"ROLE_PERMISSION_DENIED"});
  if(String(req.query?.view||"")!=="v4")return res.status(422).json({error:"UNKNOWN_KNOWLEDGE_VIEW"});
  if(reference.metadata?.referenceOnly!==true||reference.metadata?.notExecutable!==true||reference.stages.length!==9||reference.tasks.length!==55||reference.rules.length!==36||reference.exceptions.length!==24)return res.status(503).json({error:"V4_REFERENCE_INTEGRITY_FAILED"});
  return res.status(200).json(reference);
 };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
