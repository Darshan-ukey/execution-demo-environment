'use strict';
/** With autonomy on, every new case runs on autopilot from the moment its email is read. A failed start never undoes the intake.
    VD_LIFECYCLE_STEP_MODE (set per message by the demo inbox) starts it step by step and runs no agent ahead of the person. */
async function autoStart(service,c,env){
 if(env.VD_LIFECYCLE_AUTONOMY!=='true'||!c?.id||c.autopilot||c.operational||c.postCloseNotice||c.stage>=4)return c;
 try{return await service.act({caseId:c.id,expectedVersion:c.version,key:'autopilot-start',action:{type:'AUTOPILOT_START',...(env.VD_LIFECYCLE_STEP_MODE==='true'?{stepMode:true}:{})}},'Workflow orchestrator',{automated:true});}catch{return await service.get(c.id)||c;}
}
/** Opt-in adapter: the existing indexed Gmail case retains its identity and evidence. */
const {LifecycleStore}=require('./lifecycle-store');
const model=require('./lifecycle-model');
function contacts(env){try{const c=JSON.parse(env.VD_LIFECYCLE_CONTACTS_JSON||'[]');return Array.isArray(c)?c:[];}catch{return [];}}
function registeredVendor(sender,env,body=''){if(require('./lifecycle-intake').simple(env)&&env.VD_LIFECYCLE_ENABLED==='true'&&require('./lifecycle-intake').authorized(sender,{},env)){const matches=matchFixture(body);if(matches.length===1)return matches[0].vendor;return null;}if(env.VD_LIFECYCLE_ENABLED!=='true')return null;const codes=[...new Set(contacts(env).filter(c=>c.email?.toLowerCase()===sender.toLowerCase()).map(c=>c.vendorCode))];if(codes.length!==1)return null;return model.VENDORS.find(v=>v.code===codes[0])?.name||null;}
function matchFixture(body){return model.makeCases().filter(c=>{const key=c.program.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');return new RegExp('(^|[^A-Za-z0-9_-])'+key+'(?=$|[^A-Za-z0-9_-])','i').test(body);});}
async function processMessage(ledger,message,env,{service=new LifecycleStore(ledger,{env})}={}){
 if(env.VD_LIFECYCLE_ENABLED!=='true')return {status:'DISABLED'};
 if(['HUMAN_REVIEW','CONTENT_CONFLICT_REVIEW'].includes(message.decision))return {status:'REVIEW_REQUIRED'};
 let current=await service.get(message.caseId);
 const operational=require('./fo-operational-case');
 if(current?.operational||(!current&&operational.enabled(env)&&matchFixture((message.subject||'')+'\n'+message.body).length===0)){
  if(!operational.enabled(env))return {status:'OPERATIONAL_MODE_DISABLED',caseId:message.caseId};
  if(current?.stage>0)return {status:'INDEXED_FOR_STAGE_REVIEW',stage:current.stage,caseId:current.id};
  let c=await service.intakeOperational({caseId:message.caseId,messageId:message.messageId},'Front Office operational intake');
  let sentNow=false;
  if(c.pendingClarification?.status==='PREPARED_NOT_SENT'&&c.pendingClarification.autoEligible===true&&env.VD_LIFECYCLE_AUTO_EMAIL==='true'&&env.GMAIL_OUTBOUND_ENABLED==='true'&&env.VD_FO_OPERATIONAL_MODE==='DEMO'){c=await service.sendClarification(c.id,'Configured operational clarification policy');sentNow=!!c.clarificationSentNow;}
  return {status:c.operational.status,caseId:c.id,stage:c.stage,clarification:c.pendingClarification?.status||null,sentNow};
 }

 if(current?.origin==='EMAIL'||(!current&&matchFixture((message.subject||'')+'\n'+message.body).length!==1)){
  const mail=require('./lifecycle-mail'),read=mail.read(message.subject,message.body);
  if(!current&&!read.fields.program&&!read.lines.length)return {status:'PROGRAM_REFERENCE_REQUIRED'};
  let c=await service.intakeEmail({caseId:message.caseId,messageId:message.messageId},'Lifecycle intake agent');
  let sentNow=false;
  if(c.pendingClarification?.status==='PREPARED_NOT_SENT'&&env.VD_LIFECYCLE_AUTO_EMAIL==='true'&&env.GMAIL_OUTBOUND_ENABLED==='true'){c=await service.sendClarification(c.id,'Configured lifecycle clarification policy');sentNow=!!c.clarificationSentNow;}
  // With autonomy on, the next specialist agent starts as soon as the email is read. Its failure never undoes the intake.
  if(env.VD_LIFECYCLE_AUTONOMY==='true'&&env.AI_ENABLED==='true'&&env.VD_LIFECYCLE_STEP_MODE!=='true'&&!c.postCloseNotice&&!c.pendingChange&&!c.clarificationPending&&c.stage<4){try{c=await require('./lifecycle-auto-coordinator').drain(service,c.id,{maxSteps:1});}catch{c=await service.get(c.id)||c;}}
  c=await autoStart(service,c,env);
  const status=c.postCloseNotice?'CLOSED_CASE_FLAGGED':c.pendingChange?'CHANGE_HELD_FOR_PERSON':c.clarificationPending?'WAITING_INFORMATION':c.failure?'SOURCE_REVIEW_REQUIRED':'FIELDS_VALIDATED';
  return {status,caseId:c.id,stage:c.stage,modelUsed:c.extractionRun?.mode==='AI_READER',reader:c.extractionRun?.mode||null,clarification:c.pendingClarification?.status||null,sentNow};
 }
 if(!current){const refs=matchFixture((message.subject||'')+'\n'+message.body);if(refs.length!==1)return {status:'PROGRAM_REFERENCE_REQUIRED'};current=await service.create({fixtureId:refs[0].id,caseId:message.caseId},'GMAIL_LIFECYCLE_ADAPTER');}
 if(current.stage!==0)return {status:'INDEXED_FOR_STAGE_REVIEW',stage:current.stage};
 // Older duplicates must not replace the latest source revision or reopen a resolved clarification.
 if(message.decision==='DUPLICATE_DELIVERY'&&current.sourceEmail?.messageId!==message.messageId&&current.sourceEmail?.messages?.some(m=>m.messageId===message.messageId))return {status:'ALREADY_PROCESSED',caseId:current.id,stage:current.stage};
 let result=await service.extractSource({caseId:message.caseId,messageId:message.messageId},'Lifecycle intake agent');
 if(result.pendingClarification&&env.VD_LIFECYCLE_AUTO_EMAIL==='true'&&env.GMAIL_OUTBOUND_ENABLED==='true')result=await service.sendClarification(result.id,'Configured lifecycle clarification policy');
 if(env.VD_LIFECYCLE_AUTONOMY==='true'&&env.AI_ENABLED==='true'&&env.VD_LIFECYCLE_STEP_MODE!=='true'){
  const sentNow=!!result.clarificationSentNow;
  result=await require('./lifecycle-auto-coordinator').drain(service,result.id,{maxSteps:1});
  result={...result,clarificationSentNow:sentNow};
 }
 result=await autoStart(service,result,env);
 return {status:result.pendingClarification?'WAITING_INFORMATION':result.extraction.reviewRequired?'SOURCE_REVIEW_REQUIRED':result.frontOffice&&model.blockers(result).length?'PROGRAM_CHECKS_PENDING':'FIELDS_VALIDATED',caseId:result.id,stage:result.stage,modelUsed:result.extraction.execution.mode==='LIVE_MODEL',clarification:result.pendingClarification?.status||null,sentNow:!!result.clarificationSentNow};
}
module.exports={registeredVendor,matchFixture,processMessage};
