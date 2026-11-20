"use strict";
/** Incremental vendor-message correlation. No fixed lifetime message-count ceiling.
 * APIs may bound individual requests/pages; storage determines practical capacity. */
const crypto=require("node:crypto");
const clean=s=>String(s??"").trim();
const norm=s=>clean(s).toUpperCase().replace(/[^A-Z0-9]/g,"");
const sha=s=>crypto.createHash("sha256").update(s).digest("hex");
const REF_TYPES=["caseId","debitRef","purchaseOrder","invoice","rma","imei","vendorClaimRef"];
const STRICT_REFS=new Set(["caseId","debitRef","invoice","vendorClaimRef"]);
function message(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw Error("INVALID_MESSAGE");
 const id=clean(input.messageId),vendor=clean(input.vendor),subject=clean(input.subject),body=clean(input.body);
 if(!id||id.length>250||!vendor||vendor.length>120||!subject||subject.length>300||body.length>40000)throw Error("INVALID_MESSAGE_FIELDS");
 if(!/^[\w@.<>=:/+-]{3,250}$/.test(id))throw Error("INVALID_MESSAGE_ID");
 const refs={};
 for(const type of REF_TYPES){const value=clean(input.refs?.[type]);if(value){if(value.length>120)throw Error("INVALID_REFERENCE");refs[type]=norm(value);}}
 const sentAt=clean(input.sentAt);
 if(sentAt&&!Number.isFinite(Date.parse(sentAt)))throw Error("INVALID_MESSAGE_DATE");
 const source=clean(input.source)||"EMAIL",threadId=clean(input.threadId)||null;
 if(!/^[A-Za-z0-9_-]{2,32}$/.test(source)||threadId?.length>250)throw Error("INVALID_SOURCE_CHANNEL");
 const hash=sha(JSON.stringify([source,id,norm(vendor),subject,body,refs,threadId]));
 return Object.freeze({id,source,vendor,vendorKey:norm(vendor),subject,body,refs,sentAt:sentAt||null,threadId,hash,summary:body.slice(0,240)+(body.length>240?"…":"")});
}
function values(group,type){
 if(group.refSets instanceof Map)return group.refSets.get(type)||new Set();
 return new Set(group.refs?.[type]?[group.refs[type]]:[]);
}
function overlap(a,b){
 let score=0;const reasons=[];
 for(const type of REF_TYPES){
  if(a.refs[type]&&values(b,type).has(a.refs[type])){
   score+=type==="caseId"||type==="debitRef"?8:type==="invoice"||type==="vendorClaimRef"?5:3;
   reasons.push(type);
  }
 }
 if(a.threadId&&(b.threadIds instanceof Set?b.threadIds.has(a.threadId):a.threadId===b.threadId)){score+=5;reasons.push("threadId");}
 // Subject similarity is contextual only and never sufficient for automatic case linkage.
 const cleanSubject=s=>norm(s.replace(/^(?:(?:RE|FW|FWD):\s*)+/ig,""));
 if(cleanSubject(a.subject)===cleanSubject(b.subject||"")&&a.subject){score++;reasons.push("subject");}
 return {score,reasons};
}
function decide(message,candidates){
 const ranked=candidates.filter(g=>g.vendorKey===message.vendorKey).map(g=>({g,...overlap(message,g)})).sort((a,b)=>b.score-a.score||a.g.id.localeCompare(b.g.id));
 const first=ranked[0],second=ranked[1];
 if(!first||first.score<3)return {decision:"NEW_CASE",candidate:null,score:0,reasons:[]};
 const conflict=[...STRICT_REFS].some(type=>message.refs[type]&&values(first.g,type).size&&!values(first.g,type).has(message.refs[type]));
 if(conflict||(second&&second.score===first.score))return {decision:"HUMAN_REVIEW",candidate:null,score:first.score,reasons:first.reasons,relatedCases:ranked.filter(r=>r.score>=first.score).map(r=>r.g.id)};
 return {decision:"RELATED_MESSAGE",candidate:first.g,score:first.score,reasons:first.reasons};
}
function createIndex(){return {groups:[],byMessage:new Map(),byRef:new Map(),byThread:new Map(),decisions:[],received:0};}
function put(map,key,group){let set=map.get(key);if(!set){set=new Set();map.set(key,set);}set.add(group);}
function ingest(index,input){
 if(!index||!(index.byMessage instanceof Map))throw Error("INVALID_INDEX");
 const m=message(input);index.received++;
 const key=m.source+":"+m.id,existing=index.byMessage.get(key);
 if(existing){
  if(existing.hash!==m.hash)throw Error("CONFLICTING_MESSAGE_ID");
  const entry={messageId:m.id,source:m.source,caseId:existing.caseId,decision:"DUPLICATE_DELIVERY",score:0,reasons:[]};
  index.decisions.push(entry);return entry;
 }
 const pool=new Set();
 for(const [type,value] of Object.entries(m.refs)){
  const set=index.byRef.get([m.vendorKey,type,value].join("|"));
  if(set)for(const g of set)pool.add(g);
 }
 if(m.threadId){const set=index.byThread.get(m.vendorKey+"|"+m.threadId);if(set)for(const g of set)pool.add(g);}
 const decision=decide(m,[...pool]);
 let group=decision.candidate;
 if(!group){
  const number=index.groups.length+1,id=decision.decision==="HUMAN_REVIEW"?"HOLD-"+String(number).padStart(4,"0"):"VD-CORR-"+String(number).padStart(4,"0");
  group={id,vendor:m.vendor,vendorKey:m.vendorKey,status:decision.decision==="HUMAN_REVIEW"?"HITL_CORRELATION":"OPEN",messages:[],refSets:new Map(),threadIds:new Set(),subject:m.subject};
  index.groups.push(group);
 }
 group.messages.push(m);
 for(const [type,value] of Object.entries(m.refs)){
  if(!group.refSets.has(type))group.refSets.set(type,new Set());
  group.refSets.get(type).add(value);
  put(index.byRef,[m.vendorKey,type,value].join("|"),group);
 }
 if(m.threadId){group.threadIds.add(m.threadId);put(index.byThread,m.vendorKey+"|"+m.threadId,group);}
 index.byMessage.set(key,{hash:m.hash,caseId:group.id});
 const entry={messageId:m.id,source:m.source,caseId:group.id,decision:decision.decision,score:decision.score,reasons:decision.reasons,relatedCases:decision.relatedCases||[]};
 index.decisions.push(entry);return entry;
}
function snapshot(index,{offset=0,limit=null,includeMessages=true,includeDecisions=true}={}){
 if(!Number.isSafeInteger(offset)||offset<0||limit!==null&&(!Number.isSafeInteger(limit)||limit<1||limit>200))throw Error("INVALID_PAGE");
 const groups=limit===null?index.groups:index.groups.slice(offset,offset+limit);
 const cases=groups.map(g=>{
  const references=Object.fromEntries([...g.refSets].map(([type,values])=>[type,[...values].at(-1)]));
  const ids=g.messages.map(m=>m.id);
  const v={caseId:g.id,vendor:g.vendor,status:g.status,messageCount:g.messages.length,messageIds:ids,references,summary:g.messages.slice(-5).map(m=>m.summary).join(" | ").slice(0,1200)};
  if(includeMessages)v.messages=g.messages.map(m=>({...m}));
  return v;
 });
 return {cases,decisions:includeDecisions?[...index.decisions]:[],received:index.received,uniqueMessages:index.byMessage.size,totalCases:index.groups.length,nextOffset:limit!==null&&offset+limit<index.groups.length?offset+limit:null};
}
function correlate(items,options){
 if(!Array.isArray(items))throw Error("INVALID_BATCH");
 const index=createIndex();
 for(const item of items)ingest(index,item);
 return snapshot(index,options);
}
module.exports={message,overlap,decide,createIndex,ingest,snapshot,correlate,REF_TYPES};
