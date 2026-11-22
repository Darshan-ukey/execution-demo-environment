"use strict";
const crypto=require("node:crypto");
const gmail=require("../vendor-debit/core/gmail-oauth");
const access=require("../vendor-debit/core/demo-role-access");

function makeSession(mailbox,env){
 const key=gmail.config(env).key;
 const payload=JSON.stringify({mailbox:mailbox.toLowerCase(),until:Date.now()+3600000,workspace:env.VD_WORKSPACE_ID||"demo"});
 return gmail.seal(payload,key);
}
function sessionMailbox(req,env){
 const item=String(req.headers?.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("vd_gmail_session="));
 if(!item)return null;
 try{
  const obj=JSON.parse(gmail.unseal(decodeURIComponent(item.slice("vd_gmail_session=".length)),gmail.config(env).key));
  if(obj.workspace!==(env.VD_WORKSPACE_ID||"demo")||obj.until<Date.now()||obj.mailbox!==env.GMAIL_ALLOWED_MAILBOX?.toLowerCase())return null;
  return obj.mailbox;
 }catch{return null;}
}
function sameOrigin(req,env){
 try{return String(req.headers?.origin||"")===new URL(env.GMAIL_OAUTH_REDIRECT_URI).origin;}
 catch{return false;} // Fail closed when OAuth origin has not yet been configured.
}

function createHandler({env=process.env,service=gmail}={}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","no-referrer");
  const route=String(req.query?.action||"");
  if(route==="connect"){
   if(req.method!=="GET")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
   if(!service.validAllowed(env))return res.status(503).json({error:"GMAIL_ALLOWED_MAILBOX_NOT_CONFIGURED"});
   try{
    const url=await service.start(env);
    res.status(303);res.setHeader("Location",url);return res.end();
   }catch{return res.status(503).json({error:"GMAIL_CONNECT_UNAVAILABLE"});}
  }
  if(route==="callback"){
   if(req.method!=="GET")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
   if(req.query?.error)return res.status(400).send("Gmail authorization was declined.");
   try{
    const out=await service.callback(req.query,env);
    res.setHeader("Set-Cookie","vd_gmail_session="+encodeURIComponent(makeSession(out.mailbox,env))+"; HttpOnly; Secure; SameSite=Lax; Path=/api/gmail-oauth; Max-Age=3600");
    res.setHeader("Content-Type","text/html; charset=utf-8");
    return res.status(200).send("<!doctype html><title>Gmail connected</title><p>Gmail connected successfully. You may close this tab.</p>");
   }catch{return res.status(400).json({error:"GMAIL_OAUTH_CALLBACK_FAILED"});}
  }
  const principal=access.principal(req,env);
  const operator=!!principal&&access.permitted(principal,"ingest");
  const viewer=!!principal&&access.permitted(principal,"read");
  const mailboxSession=sessionMailbox(req,env);
  if(!viewer&&!mailboxSession)return res.status(401).json({error:"DEMO_ACCESS_REQUIRED"});
  if(!operator&&req.method==="POST"&&!sameOrigin(req,env))return res.status(403).json({error:"SAME_ORIGIN_REQUIRED"});
  try{
   if(route==="status"&&req.method==="GET"){
    const data=await service.status(env);
    if(!viewer)return res.status(200).json({connected:data.mailboxes.some(x=>x.mailbox===mailboxSession),mailbox:mailboxSession});
    return res.status(200).json(data);
   }
   if(route==="prepare"&&req.method==="POST"){
    if(!operator)return res.status(403).json({error:"OPERATOR_REQUIRED"});
    return res.status(200).json(await service.prepareReply(req.body||{},env));
   }
   if(route==="approve"&&req.method==="POST"){
    if(!operator)return res.status(403).json({error:"OPERATOR_REQUIRED"});
    return res.status(200).json(await service.approveReply({...req.body,reviewer:env.VD_EMAIL_REVIEWER_LABEL||"Authorized Demo Operator"},env));
   }
   if(route==="outbox"&&req.method==="GET"){
    if(!mailboxSession)return res.status(403).json({error:"GMAIL_BROWSER_CONSENT_REQUIRED"});
    return res.status(200).json(await service.listOutbox(mailboxSession,env));
   }
   if(route==="send"&&req.method==="POST"){
    if(!mailboxSession)return res.status(403).json({error:"GMAIL_BROWSER_CONSENT_REQUIRED"});
    if(env.GMAIL_OUTBOUND_ENABLED!=="true")return res.status(403).json({error:"GMAIL_OUTBOUND_DISABLED"});
    return res.status(200).json(await service.sendApproved({approvalId:req.body?.approvalId,approvalRationale:req.body?.approvalRationale,approver:mailboxSession,expectedMailbox:mailboxSession},env));
   }
   if(route==="start"&&req.method==="POST"){
    if(!operator)return res.status(403).json({error:"OPERATOR_REQUIRED"});
    return res.status(200).json({authorizationUrl:await service.start(env)});
   }
   if(route==="cases"&&req.method==="GET"){
    if(!mailboxSession)return res.status(403).json({error:"GMAIL_BROWSER_CONSENT_REQUIRED"});
    const cases=require("../vendor-debit/core/gmail-case-workflow");
    return res.status(200).json(await cases.listCases(mailboxSession,env,{limit:req.query?.limit}));
   }
   if(route==="case"&&req.method==="GET"){
    if(!mailboxSession)return res.status(403).json({error:"GMAIL_BROWSER_CONSENT_REQUIRED"});
    const cases=require("../vendor-debit/core/gmail-case-workflow");
    const result=await cases.getCase(mailboxSession,env,String(req.query?.caseId||""));
    return res.status(result?200:404).json(result||{error:"UNKNOWN_GMAIL_CASE"});
   }
   if(route==="transition"&&req.method==="POST"){
    if(!mailboxSession)return res.status(403).json({error:"GMAIL_BROWSER_CONSENT_REQUIRED"});
    const cases=require("../vendor-debit/core/gmail-case-workflow");
    try{return res.status(200).json(await cases.transition(mailboxSession,env,req.body||{}));}
    catch(e){const reason=String(e.message||"INVALID_WORKFLOW_ACTION");
      return res.status(/^(INVALID|UNKNOWN|CASE_NOT_|CLOSED_|REVIEW_|EVIDENCE_|RESOLUTION_|ACCEPTED_|HANDOFF_|AP_HANDOFF_)/.test(reason)?422:503).json({error:/^[A-Z_]+$/.test(reason)?reason:"GMAIL_CASE_TRANSITION_FAILED"});
    }
   }
   if(route==="sync"&&req.method==="POST"){
    const mailbox=String(req.body?.mailbox||"");
    if(!/^\S+@\S+\.\S+$/.test(mailbox)||mailbox.length>254)return res.status(422).json({error:"INVALID_MAILBOX"});
    if(!operator&&mailbox.toLowerCase()!==mailboxSession)return res.status(403).json({error:"MAILBOX_SESSION_MISMATCH"});
    return res.status(200).json(await service.sync(mailbox,{max:req.body?.max,pageToken:req.body?.pageToken},env));
   }
   return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
  }catch{return res.status(503).json({error:"GMAIL_INTEGRATION_UNAVAILABLE"});}
 };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
