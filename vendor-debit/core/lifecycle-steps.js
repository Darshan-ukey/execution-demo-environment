/* The tracked steps of every team's work, and what happens when one fails.
   kind: SYSTEM (adapter), AI (model call), RULE (deterministic code), HUMAN (a person decides). */
(function(root){
'use strict';
const step=(id,name,kind,fault)=>Object.freeze({id,name,kind,fault});
const STEPS=Object.freeze([
 [step('receive','Receive email, open case','SYSTEM','Mailbox connection dropped before the email was saved'),
  step('classify','Classify the request','AI','Could not tell whether this is a new program or an amendment'),
  step('extract','Extract program and SKU lines','AI','AI service did not respond in time'),
  step('completeness','Check completeness','RULE','Vendor or SKU not found in the price list'),
  step('calculate','Calculate discount per line','RULE','A line has no price to calculate from'),
  step('quality','Quality check','AI','AI service did not respond in time'),
  step('verify','Verify','HUMAN'),
  step('sap','Create SAP agreement','SYSTEM','SAP rejected the agreement')],
 [step('sales','Pull eligible sales','SYSTEM','Sales register could not be read'),
  step('claim','Build and check the claim','RULE','Sales lines do not match the program'),
  step('claimqa','Review duplicates and returns','AI','AI service did not respond in time'),
  step('approve','Approve debit','HUMAN'),
  step('issue','Send debit note','SYSTEM','Debit note could not be sent to the vendor')],
 [step('send','Submit and follow up','SYSTEM','Vendor follow-up email bounced'),
  step('response','Read vendor reply','AI','Vendor reply could not be understood with confidence'),
  step('match','Match credit to debit','RULE','Credit reference matches no open debit'),
  step('confirm','Confirm recovery','HUMAN'),
  step('route','Hand to AP','SYSTEM','Handover to AP failed')],
 [step('reconcile','Reconcile balance','RULE','Balance does not tie to the documents'),
  step('postqa','Check posting instruction','AI','AI service did not respond in time'),
  step('post','Post to AP','SYSTEM','AP system rejected the posting'),
  step('clear','Confirm clearing','HUMAN'),
  step('close','Close case','SYSTEM','Case could not be closed')]
]);
// Who does each step, in the words the case screens use. Agent ids are the server's specialist agents.
const AGENT_NAMES=Object.freeze({intake:'Intake agent',policy_analysis:'Program validation agent',hitl_briefing:'Review brief agent',communication:'Email agent',debit_preparation:'Claim agent',vendor_response:'Collection agent',exposure_analysis:'Reconciliation agent',quality_control:'Quality check agent'});
const OWNER=Object.freeze({receive:'Email agent',classify:'Intake agent',extract:'Intake agent',completeness:'Program validation agent',calculate:'Program validation agent',quality:'Program validation agent',verify:'You',sap:'SAP connector',
 sales:'SAP connector',claim:'Claim agent',claimqa:'Claim agent',approve:'You',issue:'Email agent',
 send:'Email agent',response:'Collection agent',match:'Collection agent',confirm:'You',route:'AP connector',
 reconcile:'Reconciliation agent',postqa:'Reconciliation agent',post:'AP connector',clear:'You',close:'Quality check agent'});
const agentName=id=>AGENT_NAMES[id]||String(id||'Agent').replace(/_/g,' ');
// Agent gateway reasons in plain words, for the person who takes over.
const REASONS=Object.freeze({PROVIDER_NOT_CONFIGURED:'No AI key is set for this agent',PROVIDER_HTTP_ERROR:'The AI service returned an error (often no credit or a bad key)',PROVIDER_OR_SCHEMA_ERROR:'The AI service did not answer in time, or its answer could not be read',INVALID_INPUT:'The case was too large to hand to the agent',MODEL_NOT_ALLOWLISTED:'The chosen model is not on the allowed list',AGENT_DISABLED:'This agent is switched off in model settings',AI_DISABLED:'AI is switched off for this app',CONFIG_STORE_UNAVAILABLE:'Model settings could not be read',HANDOFF_SCHEMA_INVALID:'The agent answered in the wrong format',INTERRUPTED_NO_RESULT:'The agent stopped before it answered',EXECUTION_FAILED:'The agent run failed',INPUT_CHANGED_DURING_INFERENCE:'The case changed while the agent was working'});
function reasonText(code){const k=String(code||'').replace(/^AGENT_/,'');return REASONS[k]?REASONS[k]+' ('+code+')':String(code||'no result');}
const find=id=>{for(let stage=0;stage<STEPS.length;stage++){const s=STEPS[stage].find(x=>x.id===id);if(s)return {...s,stage};}return null;};
// Server agent task ids mapped onto the step the user sees.
const TASK_STEP=Object.freeze({'source-extraction':'extract','clarification':'completeness','human-review-brief':'quality','program-validation':'quality','claim-preparation':'claimqa','collection-review':'response','dispute-investigation':'response','fo-correction-review':'response','reconciliation':'postqa','closure-quality':'postqa'});
/** The one unresolved failure on the current stage, whether recorded here or by a server agent run. */
function failureOf(c){
 if(!c||c.stage>3)return null;
 if(c.failure&&c.failure.stage===c.stage)return c.failure;
 const last=c.agentWorkflow?.tasks?.at(-1);
 if(last&&['FAILED','STALE'].includes(last.status)&&(last.stage??c.stage)===c.stage){
  const s=find(TASK_STEP[last.stepId]||'quality');
  return {stepId:s.id,stage:c.stage,reason:last.status==='STALE'?'The case changed while the agent was working':agentName(last.agentId)+' failed: '+reasonText(last.error),attempts:last.attempt||1,at:last.finishedAt,taskId:last.taskId,agent:agentName(last.agentId)};
 }
 return null;
}
function fail(c,stepId,reason){
 const s=find(stepId);
 if(!s||s.kind==='HUMAN')throw Error('STEP_NOT_FAILABLE');
 if(c.stage!==s.stage)throw Error('STEP_NOT_CURRENT');
 if(failureOf(c))throw Error('STEP_ALREADY_FAILED');
 c.failure={stepId,stage:s.stage,reason:reason||s.fault,attempts:1,at:new Date().toISOString()};
 return {title:s.name+' failed',detail:c.failure.reason+'. Sent to a person.'};
}
function retry(c){
 const f=failureOf(c);if(!f)throw Error('NO_FAILED_STEP');
 if(f.attempts>=3)throw Error('RETRY_LIMIT: complete this step manually');
 const s=find(f.stepId);c.failure=null;
 return {title:s.name+' retried successfully'+(c.origin==='EMAIL'?'':' (simulated)'),detail:'Attempt '+(f.attempts+1)+' succeeded.'};
}
function manual(c,actor,reason){
 const f=failureOf(c);if(!f)throw Error('NO_FAILED_STEP');
 if(!reason||reason.trim().length<8)throw Error('Say what you did, in at least 8 characters');
 const s=find(f.stepId);c.failure=null;
 const task=c.agentWorkflow?.tasks?.find(t=>t.taskId===f.taskId);if(task)task.status='MANUAL';
 (c.manualSteps=c.manualSteps||{})[s.id]={by:actor,reason:reason.trim(),at:new Date().toISOString()};
 return {title:s.name+' done by hand',detail:reason.trim()};
}
/** Step list for one stage with the status of each, derived from the case itself. */
function view(c,stage,{blocked=false,waiting=false}={}){
 const list=STEPS[stage]||[],f=stage===c.stage?failureOf(c):null,past=stage<c.stage;
 const humanAt=list.findIndex(s=>s.kind==='HUMAN'),failedAt=f?list.findIndex(s=>s.id===f.stepId):-1;
 let currentAt=waiting?list.findIndex(s=>s.id===(stage===0?'completeness':stage===2?'response':stage===3?'post':'claim')):blocked?Math.max(0,list.findIndex(s=>s.kind==='RULE')):humanAt;
 if(stage===3&&!c.posted&&!waiting&&!blocked)currentAt=list.findIndex(s=>s.id==='post');
 if(failedAt>=0)currentAt=failedAt;
 return list.map((s,i)=>{
  const by=c.manualSteps?.[s.id];
  const status=past?'done':i===failedAt?'failed':i<currentAt?'done':i===currentAt?(waiting?'waiting':'current'):'pending';
  return {id:s.id,name:s.name,kind:s.kind,by:OWNER[s.id]||'',status,note:i===failedAt?f.reason:by?'Done by '+by.by+': '+by.reason:''};
 });
}
const API={STEPS,find,failureOf,fail,retry,manual,view,AGENT_NAMES,OWNER,TASK_STEP,agentName,reasonText};
if(typeof module!=='undefined'&&module.exports)module.exports=API;root.LifecycleSteps=API;
})(typeof window!=='undefined'?window:globalThis);
