"use strict";
/** Demo inbox: a typed email enters the same server intake a Gmail message uses.
 * The message is stored under its own source (DEMO_INBOX) so it is never mistaken for real mail,
 * and nothing is ever sent back to its sender, because the sender address is made up. */
const crypto=require("node:crypto");
const SOURCE="DEMO_INBOX",PREFIX="DEMO-INBOX-";
const isDemoMessage=id=>typeof id==="string"&&id.startsWith(PREFIX);
function input({from,subject,body,replyTo}={}){
 const f=String(from||"").trim(),s=String(subject||"").trim(),b=String(body||"").replace(/\r\n/g,"\n");
 if(!/^[^\s@<>"]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/.test(f))throw Error("DEMO_INBOX_SENDER_INVALID");
 if(!s||s.length>300)throw Error("DEMO_INBOX_SUBJECT_REQUIRED");
 if(!b.trim()||b.length>40000)throw Error("DEMO_INBOX_BODY_REQUIRED");
 if(replyTo!==undefined&&replyTo!==null&&replyTo!==""&&!/^VD-[A-Za-z0-9-]{3,80}$/.test(String(replyTo)))throw Error("DEMO_INBOX_REPLY_CASE_INVALID");
 return {from:f.toLowerCase(),subject:s,body:b,replyTo:replyTo?String(replyTo):null};
}
async function receive(store,raw,env=process.env,{processMessage=require("./lifecycle-gmail").processMessage,references=require("./gmail-oauth").references,now=()=>new Date()}={}){
 if(env.VD_LIFECYCLE_ENABLED!=="true")throw Error("DEMO_INBOX_LIFECYCLE_DISABLED");
 const {from,subject,body,replyTo}=input(raw),lg=require("./lifecycle-gmail");
 const messageId=PREFIX+now().getTime()+"-"+crypto.randomBytes(4).toString("hex");
 let threadId=messageId,registryVendor=lg.registeredVendor(from,env,body+"\n"+subject);
 if(replyTo){
  // A reply joins the case it was written on, like a reply on the same Gmail thread.
  const linked=await store.pool.query("SELECT m.thread_id,c.vendor FROM vd_messages m JOIN vd_cases c ON c.workspace_id=m.workspace_id AND c.case_id=m.case_id WHERE m.workspace_id=$1 AND m.case_id=$2 AND m.source=$3 ORDER BY m.message_seq LIMIT 1",[store.workspace,replyTo,SOURCE]);
  if(!linked.rows.length)throw Error("DEMO_INBOX_REPLY_CASE_NOT_FOUND");
  threadId=linked.rows[0].thread_id;registryVendor=linked.rows[0].vendor;
 }
 const declared=(body.match(/(?:^|\n)\s*(?:vendor|supplier)\s*:\s*([^\r\n]{2,120})/i)?.[1]||"").trim().replace(/[<>]/g,"").slice(0,120);
 const vendor=registryVendor||declared||from.slice(0,120);
 const vendorSource=registryVendor?"SCOPED_CONTACT_REGISTRY":declared?"UNVERIFIED_BODY_DECLARATION":"SENDER_ADDRESS";
 const refs=references(subject,body);
 const read=require("./lifecycle-mail").read(subject,body);
 const programMail=lg.matchFixture(subject+"\n"+body).length===1||!!read.fields.program||read.lines.length>0;
 if(!replyTo&&!programMail)throw Error("DEMO_INBOX_NOT_A_PROGRAM_EMAIL");
 const result=await store.ingestMessage({source:SOURCE,messageId,vendor,subject,body,threadId,sentAt:now().toISOString(),vendorSource,senderAddress:from.slice(0,254),refs,attachments:[]});
 // Same lifecycle processing as Gmail, with the clarification auto-send switched off for this message.
 const quiet={...env,VD_LIFECYCLE_AUTO_EMAIL:"false",...(raw?.run==="step"?{VD_LIFECYCLE_STEP_MODE:"true"}:{})};
 try{result.lifecycle=await processMessage(store,{...result,body,subject},quiet);}
 catch(e){result.lifecycle={status:"PROCESSING_HELD",reason:/^(LIFECYCLE_|INVALID_EXTRACTION_)/.test(e.message||"")?e.message:"LIFECYCLE_PROCESSING_UNCONFIRMED"};}
 return {source:SOURCE,messageId,caseId:result.lifecycle?.caseId||result.caseId,decision:result.decision,lifecycle:result.lifecycle};
}
/** True when any message on the case came from the demo inbox. Such a case never emails its sender. */
async function onCase(pool,workspace,caseId){
 const r=await pool.query("SELECT 1 FROM vd_messages WHERE workspace_id=$1 AND case_id=$2 AND source=$3 LIMIT 1",[workspace,caseId,SOURCE]);
 return r.rows.length>0;
}
module.exports={SOURCE,PREFIX,isDemoMessage,input,receive,onCase};
