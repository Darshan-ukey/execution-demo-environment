"use strict";
/** Channel-independent email evidence indexing. No network access or external side effects. */
const crypto=require("node:crypto");
const clean=s=>String(s??"").trim();
const norm=s=>clean(s).toUpperCase().replace(/[^A-Z0-9]/g,"");
const sha=s=>crypto.createHash("sha256").update(s).digest("hex");
const REF_TYPES=["caseId","debitRef","purchaseOrder","invoice","rma","imei","vendorClaimRef"];
function message(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("INVALID_MESSAGE");
 const sourceId=clean(input.messageId),vendor=clean(input.vendor),body=clean(input.body),subject=clean(input.subject);
 if(!sourceId||sourceId.length>250||!vendor||vendor.length>120||!subject||subject.length>300||body.length>40000)throw Error("INVALID_MESSAGE_FIELDS");
 if(!/^[\w@.<>=:/+-]{3,250}$/.test(sourceId))throw Error("INVALID_MESSAGE_ID");
 const refs={};
 for(const k of REF_TYPES){const value=clean(input.refs?.[k]);if(value){if(value.length>120)throw Error("INVALID_REFERENCE");refs[k]=norm(value);}}
 const sentAt=clean(input.sentAt);
 if(sentAt&&(!Number.isFinite(Date.parse(sentAt))))throw Error("INVALID_MESSAGE_DATE");
 return Object.freeze({id:sourceId,vendor,vendorKey:norm(vendor),subject,body,refs,sentAt:sentAt||null,threadId:clean(input.threadId)||null,hash:sha([sourceId,subject,body].join("|")),source:"EMAIL",summary:body.slice(0,240)+(body.length>240?"…":"")});
}
function overlap(a,b){
 const strong=["caseId","debitRef","vendorClaimRef","invoice","purchaseOrder","rma","imei"];
 let score=0,reasons=[];
 for(const k of strong)if(a.refs[k]&&a.refs[k]===b.refs[k]){const pts=k==="caseId"||k==="debitRef"?8:k==="invoice"||k==="vendorClaimRef"?5:3;score+=pts;reasons.push(k);}
 if(a.threadId&&a.threadId===b.threadId){score+=5;reasons.push("threadId");}
 const subj=norm(a.subject.replace(/^(RE|FW|FWD):\s*/ig,""));
 const other=norm(b.subject.replace(/^(RE|FW|FWD):\s*/ig,""));
 if(subj&&subj===other){score+=1;reasons.push("subject");}
 return {score,reasons};
}
function correlate(items){
 if(!Array.isArray(items)||items.length>100)throw Error("INVALID_BATCH");
 const seen=new Map(),groups=[],log=[];
 for(const raw of items){
  const m=message(raw),prev=seen.get(m.id);
  if(prev){if(prev.hash!==m.hash)throw Error("CONFLICTING_MESSAGE_ID");log.push({messageId:m.id,decision:"DUPLICATE_DELIVERY",caseId:prev.caseId});continue;}
  const ranked=groups.filter(g=>g.vendorKey===m.vendorKey).map(g=>({g,...overlap(m,g.messages[0])})).sort((a,b)=>b.score-a.score);
  const best=ranked[0],second=ranked[1];
  const conflictingStrong=best&&Object.entries(m.refs).some(([k,v])=>["caseId","debitRef","invoice"].includes(k)&&best.g.messages[0].refs[k]&&best.g.messages[0].refs[k]!==v);
  const ambiguous=!!(best&&best.score>=3&&(conflictingStrong||(second&&second.score===best.score)));
  let target,decision;
  if(ambiguous){target={id:"HOLD-"+String(groups.length+1).padStart(4,"0"),vendor:m.vendor,vendorKey:m.vendorKey,messages:[],status:"HITL_CORRELATION"};groups.push(target);decision="HUMAN_REVIEW";}
  else if(best&&best.score>=3){target=best.g;decision="RELATED_MESSAGE";}
  else{target={id:"VD-CORR-"+String(groups.length+1).padStart(4,"0"),vendor:m.vendor,vendorKey:m.vendorKey,messages:[],status:"OPEN"};groups.push(target);decision="NEW_CASE";}
  target.messages.push(m);seen.set(m.id,{hash:m.hash,caseId:target.id});
  log.push({messageId:m.id,caseId:target.id,decision,reasons:best?.reasons||[],score:best?.score||0});
 }
 return {cases:groups.map(g=>({caseId:g.id,vendor:g.vendor,status:g.status,messageCount:g.messages.length,messageIds:g.messages.map(m=>m.id),references:Object.assign({},...g.messages.map(m=>m.refs)),summary:g.messages.map(m=>m.summary).join(" | ").slice(0,1200),messages:g.messages})),decisions:log,received:items.length,uniqueMessages:seen.size};
}
module.exports={message,correlate,overlap};
