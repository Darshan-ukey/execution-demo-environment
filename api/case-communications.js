"use strict";
/** Stateless channel correlation preview. Gmail remains a separately configured connector. */
const {correlate}=require("../vendor-debit/core/communication-index");
module.exports=async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
 try{
  const input=req.body||{},messages=input.messages;
  if(JSON.stringify(input).length>180000)throw Error("BODY_TOO_LARGE");
  return res.status(200).json({...correlate(messages),externalWrites:false,persistence:"REQUEST_ONLY"});
 }catch(e){return res.status(422).json({error:e.message});}
};
