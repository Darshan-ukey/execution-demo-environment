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
  step('quality','Commercial validation','AI','AI explanation unavailable'),
  step('verify','Verify','HUMAN'),
  step('sap','Create SAP agreement','SYSTEM','SAP rejected the agreement'),
  step('readback','Read back from SAP','RULE','The agreement in SAP does not match the approved programme')],
 [step('sales','Commercial activity: pull eligible sales','SYSTEM','Sales register could not be read'),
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
const AGENT_NAMES=Object.freeze({intake:'Intake agent',policy_analysis:'Commercial validation agent',hitl_briefing:'Review brief agent',communication:'Email agent',debit_preparation:'Claim agent',vendor_response:'Collection agent',exposure_analysis:'Reconciliation agent',quality_control:'Quality check agent'});
const OWNER=Object.freeze({receive:'Email agent',classify:'Intake agent',extract:'Intake agent',completeness:'Program validation agent',calculate:'Program validation agent',quality:'Commercial validation agent',verify:'You',sap:'SAP connector',readback:'Verification agent',
 sales:'SAP connector',claim:'Claim agent',claimqa:'Claim agent',approve:'You',issue:'Email agent',
 send:'Email agent',response:'Collection agent',match:'Collection agent',confirm:'You',route:'AP connector',
 reconcile:'Reconciliation agent',postqa:'Reconciliation agent',post:'AP connector',clear:'You',close:'Quality check agent'});
const agentName=id=>AGENT_NAMES[id]||String(id||'Agent').replace(/_/g,' ');
// Agent gateway reasons in plain words, for the person who takes over.
const REASONS=Object.freeze({PROVIDER_NOT_CONFIGURED:'No AI key is set for this agent',PROVIDER_HTTP_ERROR:'The AI service returned an error (often no credit or a bad key)',PROVIDER_OR_SCHEMA_ERROR:'The AI service did not answer in time, or its answer could not be read',INVALID_INPUT:'The case was too large to hand to the agent',MODEL_NOT_ALLOWLISTED:'The chosen model is not on the allowed list',AGENT_DISABLED:'This agent is switched off in model settings',AI_DISABLED:'AI is switched off for this app',CONFIG_STORE_UNAVAILABLE:'Model settings could not be read',HANDOFF_SCHEMA_INVALID:'The agent answered in the wrong format',INTERRUPTED_NO_RESULT:'The agent stopped before it answered',EXECUTION_FAILED:'The agent run failed',INPUT_CHANGED_DURING_INFERENCE:'The case changed while the agent was working',UNSUPPORTED_PROVIDER_SETTING:'The AI provider setting (LIFECYCLE_AI_PROVIDER) is not one the app can use',UNSUPPORTED_PROVIDER:'This agent is set to an AI provider the app does not support',UNKNOWN_AGENT:'The app does not know this agent',PROVIDER_SELECTION_FAILED:'The app could not work out which AI service to use',LIFECYCLE_SOURCE_NOT_FOUND:'The case has no source email to read',LIFECYCLE_AI_DISABLED:'AI is switched off for this app',LIFECYCLE_AGENT_EXPLICIT_RETRY_REQUIRED:'The last try failed. Press Retry the agent to try again',LIFECYCLE_AGENT_RETRY_LIMIT:'The agent has been tried three times. Do it by hand',LIFECYCLE_AGENT_HUMAN_CONTROL:'A person has control of this case',LIFECYCLE_AGENT_RUNNING_REVIEW_REQUIRED:'The agent is still working on this step',STALE_LIFECYCLE_VERSION:'The case changed on another screen. Try again'});
// What each agent task was asked to check, and how a person does the same work by hand.
const TASK_ASKED=Object.freeze({'source-extraction':'Read the programme email and pull out each field with an exact quote from the email.','program-validation':'Explain the results of the rule checks on the programme (completeness, dates, SKUs and the discount on each line) and flag anything that should stop the load to SAP.','human-review-brief':'Prepare a short brief that compares the email with the fields that need a person to decide.','clarification':'Prepare an unsent request to the sender, limited to the fields that are missing.','claim-preparation':'Check the eligible sales, that the source is complete, that nothing is claimed twice, and the claim calculation.','collection-review':'Check the vendor reply and the recovery evidence.','dispute-investigation':'Compare the debit, the vendor credit and the programme source, and list the differences.','fo-correction-review':'Prepare a brief on whether the programme source should be corrected or contested.','reconciliation':'Check how the credit was applied, the balance left and the AP acknowledgement.','closure-quality':'Review the case evidence and any open controls before the case is closed.'});
const TASK_BY_HAND=Object.freeze({'source-extraction':'Open the email, check each field in Compare and validate against the email text, then choose Do it by hand and say what you checked.','program-validation':'Read the rule check results in steps 4 and 5. If they all pass, choose Do it by hand and say that you reviewed them.','human-review-brief':'Open Compare and validate, confirm or correct the fields marked for review, then choose Do it by hand.','clarification':'Write to the sender yourself about the missing fields, then choose Do it by hand.','claim-preparation':'Check the sales lines against the programme and look for lines claimed before, then choose Do it by hand and say what you checked.','collection-review':'Read the vendor reply and match it to the debit note, then choose Do it by hand.','dispute-investigation':'Compare the vendor reply with the debit note and the programme, then choose Do it by hand and note the differences.','fo-correction-review':'Decide whether the programme source needs a correction, then choose Do it by hand and say why.','reconciliation':'Check the credit against the open balance and the AP acknowledgement, then choose Do it by hand.','closure-quality':'Check that every step has its evidence, then choose Do it by hand.'});
/** What would fix the failure, from its code and the short diagnostic the server keeps. Plain words, no secrets. */
function fixText(code,d={}){
 const k=String(code||'').replace(/^AGENT_/,''),st=Number(d?.httpStatus)||0,svc=d?.provider==='openrouter'?'OpenRouter':d?.provider==='gemini'?'Gemini':'The AI service';
 if(k==='UNSUPPORTED_PROVIDER_SETTING')return 'In Vercel, set LIFECYCLE_AI_PROVIDER to gemini or openrouter and redeploy.';
 if(k==='UNSUPPORTED_PROVIDER')return 'Choose Gemini or OpenRouter for this agent in the supervisor model settings, or set LIFECYCLE_AI_PROVIDER to gemini.';
 if(k==='PROVIDER_NOT_CONFIGURED')return d?.missing&&d.missing!=='MODEL'?'Add '+d.missing+' in Vercel and redeploy.':'Add the AI key and model for this agent in Vercel and redeploy.';
 if(k==='PROVIDER_HTTP_ERROR'){
  if(st===400)return svc+' refused the request (HTTP 400'+(d.providerCode?', '+d.providerCode:'')+'). With Gemini this usually means the API key is not valid. Check GEMINI_API_KEY.';
  if(st===401||st===403)return svc+' refused the key (HTTP '+st+'). Check the API key and that the API is enabled for it.';
  if(st===404)return svc+' does not know the model '+(d.model||'')+' (HTTP 404). Check the model name.';
  if(st===402)return svc+' says the account has no credit (HTTP 402).';
  if(st===429)return svc+' hit its quota or rate limit (HTTP 429). The app waits and tries again; if it keeps happening, wait a minute or check the plan.';
  if(st>=500)return svc+' was busy (HTTP '+st+'). The app waits and tries again, then checks the step by rules. You can also retry.';
  return 'Check the AI key and model, then retry.';
 }
 if(k==='PROVIDER_OR_SCHEMA_ERROR')return d?.finishReason==='MAX_TOKENS'?svc+' ran out of room before it finished its answer. Retry, and raise the answer limit if it happens again.':d?.failure==='TIMEOUT'?'Retry. The app retries once by itself and then checks the step by rules.':d?.failure==='NETWORK'?'Check the connection to '+svc+', then retry.':'Retry once. The app retries once by itself and then checks the step by rules.';
 if(k==='MODEL_NOT_ALLOWLISTED')return 'Pick a model on the allowed list in the supervisor model settings.';
 if(k==='AGENT_DISABLED')return 'Switch this agent back on in the supervisor model settings.';
 if(k==='AI_DISABLED'||k==='LIFECYCLE_AI_DISABLED')return 'Set AI_ENABLED to true in Vercel and redeploy.';
 if(k==='CONFIG_STORE_UNAVAILABLE')return 'The database did not answer. Retry in a moment.';
 if(k==='HANDOFF_SCHEMA_INVALID'||k==='INTERRUPTED_NO_RESULT')return 'Retry once.';
 if(k==='EXECUTION_FAILED')return 'Something unexpected broke while the agent ran. Retry once, and if it fails again, do it by hand.';
 return '';
}
function ranOn(t){const x=t?.execution||{},d=t?.diagnostic||{},p=x.provider||d.provider,m=x.model||d.model;const name=p==='gemini'?'Gemini':p==='openrouter'?'OpenRouter':p||'';return name||m?[name,m].filter(Boolean).join(' · '):'';}
// Plain words for the errors a person can meet while running a case, each with what to do next.
const PLAIN=[
 [/^AUTOPILOT_AGENT_NOT_READY/,'The agent for this step has not finished yet. Wait a few seconds and press Run next step again. If it stays stuck, use Do it by hand.'],
 [/^CASE_LEDGER_UNAVAILABLE/,'The server could not finish this step. Your case is saved as it was. Press Run next step again, and if it fails twice, use Do it by hand.'],
 [/^BUSINESS_DUPLICATE_CLAIM:?(.*)/,m=>'These sales lines were already claimed'+(m[1]?' on case '+m[1]:'')+', so the debit note was not sent. Use Do it by hand to record a decision, or close this case.'],
 [/^PROGRAM_ENTITLEMENT_EXCEEDED/,'Earlier cases already used this programme\'s approved units, so the debit note was not sent. Use Do it by hand to record a decision, or close this case.'],
 [/^STALE_LIFECYCLE_VERSION|^STALE_/,'The case changed while you were acting. The screen has been refreshed. Try again.'],
 [/^AUTOPILOT_STEP_CHANGED/,'Another screen already ran this step. The screen has been refreshed.'],
 [/^AUTOPILOT_NOTHING_TO_DO:?(.*)/,m=>m[1]&&!/^(STOP|OFF|DONE|HANDOVER)$/.test(m[1])?m[1]:'Nothing to run now. The case is waiting for a person.'],
 [/^AUTOPILOT_NO_HANDOVER/,'This workbench has already started.'],
 [/^STEP_NOT_CURRENT/,'That step is not the current one. Pick the step the case is on.'],
 [/^LIFECYCLE_AUTOPILOT_DISABLED/,'The autopilot is switched off on the server (VD_LIFECYCLE_AUTO_POLICY).'],
];
function reasonText(code){
 const raw=String(code||''),inner=raw.replace(/^LIFECYCLE_ACTION_BLOCKED:/,'');
 for(const [re,text] of PLAIN){const m=inner.match(re);if(m)return typeof text==='function'?text(m):text;}
 const k=inner.replace(/^AGENT_/,'');
 if(REASONS[k])return REASONS[k]+' ('+code+')';
 // A business rule wrapped by the action path is already a sentence.
 if(inner!==raw)return inner;
 return raw||'no result';
}
/** The failed agent task in plain words: why, what it was asked to check, what would fix it, how to do it by hand. */
/** Busy, too slow or an unreadable answer: worth one automatic retry, then rules. A bad key or setting is not. */
function transient(t){const k=String(t?.error||'').replace(/^AGENT_/,''),st=Number(t?.diagnostic?.httpStatus)||0;return k==='PROVIDER_OR_SCHEMA_ERROR'||k==='HANDOFF_SCHEMA_INVALID'||k==='INTERRUPTED_NO_RESULT'||(k==='PROVIDER_HTTP_ERROR'&&(st===429||st>=500));}
/** The reason in plain words, naming which kind of failure it was when the server recorded it. */
function whyText(t){
 const k=String(t?.error||'').replace(/^AGENT_/,''),d=t?.diagnostic||{},svc=d.provider==='openrouter'?'OpenRouter':d.provider==='gemini'?'Gemini':'The AI service',n=Number(d.attempts)||0,tries=n>1?' after '+n+' tries':'',secs=Number(d.timeoutMs)?Math.round(d.timeoutMs/1000)+' seconds':'the time allowed';
 if(k==='PROVIDER_OR_SCHEMA_ERROR'){
  const f=d.finishReason==='MAX_TOKENS'?'MAX_TOKENS':d.failure;
  const w=f==='TIMEOUT'?svc+' did not answer within '+secs:f==='MAX_TOKENS'?svc+' ran out of room before it finished its answer':f==='NETWORK'?'The app could not reach '+svc:f==='UNREADABLE_ANSWER'||f==='SCHEMA_OR_NETWORK'?svc+' answered, but not in the format the app needs':f==='UNREADABLE_RESPONSE'?svc+' sent a reply the app could not read':null;
  if(w)return w+' ('+t.error+')';
 }
 if(k==='PROVIDER_HTTP_ERROR'){const st=Number(d.httpStatus)||0;if(st===429)return svc+' is over its rate limit (HTTP 429'+tries+') ('+t.error+')';if(st>=500)return svc+' is busy or had a problem on its side (HTTP '+st+tries+') ('+t.error+')';}
 return reasonText(t?.error);
}
function explain(t){if(!t)return null;const why=t.status==='STALE'?'The case changed while the agent was working':whyText(t);return {why,asked:TASK_ASKED[t.stepId]||'',fix:t.status==='STALE'?'Retry the agent so it reads the case as it is now.':fixText(t.error,t.diagnostic),byHand:TASK_BY_HAND[t.stepId]||'Check this step yourself, then choose Do it by hand and say what you did.',ran:ranOn(t),code:t.error||null,runId:t.execution?.runId||null};}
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
  const x=explain(last);
  return {stepId:s.id,stage:c.stage,reason:last.status==='STALE'?x.why:agentName(last.agentId)+' failed: '+x.why,attempts:last.attempt||1,at:last.finishedAt,taskId:last.taskId,agent:agentName(last.agentId),asked:x.asked,fix:x.fix,byHand:x.byHand,ran:x.ran};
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
 // A guided intake snapshot says how far the Front Office had got.
 if(stage===0&&c.stage===0&&Number.isInteger(c.foThrough))currentAt=c.foThrough;
 return list.map((s,i)=>{
  const by=c.manualSteps?.[s.id];
  const status=past?'done':i===failedAt?'failed':i<currentAt?'done':i===currentAt?(waiting?'waiting':'current'):'pending';
  return {id:s.id,name:s.name,kind:s.kind,by:OWNER[s.id]||'',status,note:i===failedAt?f.reason:by?'Done by '+by.by+': '+by.reason:''};
 });
}
const API={STEPS,find,failureOf,transient,whyText,fail,retry,manual,view,AGENT_NAMES,OWNER,TASK_STEP,agentName,reasonText,explain,fixText,TASK_ASKED,TASK_BY_HAND};
if(typeof module!=='undefined'&&module.exports)module.exports=API;root.LifecycleSteps=API;
})(typeof window!=='undefined'?window:globalThis);
