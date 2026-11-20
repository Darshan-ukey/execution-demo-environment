"use strict";
const crypto=require("node:crypto");
const gmail=require("../vendor-debit/core/gmail-oauth");
const {authorized}=require("./case-ledger");
function createHandler({env=process.env,service=gmail}={}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","no-referrer");
  const route=String(req.query?.action||"");
  if(route==="callback"){
   if(req.method!=="GET")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
   if(req.query?.error)return res.status(400).send("Gmail authorization was declined.");
   try{
    const out=await service.callback(req.query,env);
    res.setHeader("Content-Type","text/html; charset=utf-8");
    return res.status(200).send("<!doctype html><title>Gmail connected</title><p>Gmail connected successfully. You may close this tab.</p>");
   }catch{return res.status(400).json({error:"GMAIL_OAUTH_CALLBACK_FAILED"});}
  }
  if(!authorized(req,env.DEMO_OPERATOR_TOKEN))return res.status(401).json({error:"DEMO_ACCESS_REQUIRED"});
  try{
   if(route==="status"&&req.method==="GET")return res.status(200).json(await service.status(env));
   if(route==="prepare"&&req.method==="POST")return res.status(200).json(await service.prepareReply(req.body||{},env));
   if(route==="send"&&req.method==="POST")return res.status(200).json(await service.sendApproved(req.body||{},env));
   if(route==="start"&&req.method==="POST")return res.status(200).json({authorizationUrl:await service.start(env)});
   if(route==="sync"&&req.method==="POST"){
    const mailbox=String(req.body?.mailbox||"");
    if(!/^\S+@\S+\.\S+$/.test(mailbox)||mailbox.length>254)return res.status(422).json({error:"INVALID_MAILBOX"});
    return res.status(200).json(await service.sync(mailbox,{max:req.body?.max},env));
   }
   return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
  }catch{return res.status(503).json({error:"GMAIL_INTEGRATION_UNAVAILABLE"});}
 };
}
module.exports=createHandler();module.exports.createHandler=createHandler;
