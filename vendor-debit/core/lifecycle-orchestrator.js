'use strict';
/** Durable, bounded specialist proposals. Operational/financial transitions retain their existing controls. */
const crypto=require('node:crypto');
const model=require('./lifecycle-model');
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const WORKFLOW=Object.freeze([
 {id:'program-validation',stage:0,agent:'policy_analysis',objective:'Validate the applicable program or inherited return authorization, source, dates and pricing checks. Do not create a promotional loading step for RETURN context.'},
 {id:'claim-preparation',stage:1,agent:'debit_preparation',objective:'Inspect eligible sales, source completeness, duplicates and the deterministic claim calculation.'},
 {id:'collection-review',stage:2,agent:'vendor_response',objective:'Inspect recorded vendor response and recovery evidence. Do not manufacture receipt or acceptance.'},
 {id:'reconciliation',stage:3,agent:'exposure_analysis',objective:'Inspect credit allocation, remaining balance, adjustment evidence and AP acknowledgment.'},
 {id:'closure-quality',stage:3,agent:'quality_control',objective:'Review lifecycle evidence and unresolved controls before a separate closure decision.'}
]);
function inputFor(c){return {contractVersion:'lifecycle-handoff-1',caseId:c.id,stage:c.stage,erp:c.erp||null,frontOfficeContext:{requestType:model.fo(c).requestType,pricingMode:model.fo(c).pricingMode,amendmentIntent:model.fo(c).amendmentIntent,humanTask:c.frontOffice?.humanTask||null,fieldReviews:c.frontOffice?.fieldReviews||{}},backOffice:c.stage>=1?model.backOffice(c):null,recovery:c.stage>=2?model.recovery(c):null,ruleVersion:'DEMO-v2',fixtureId:c.fixtureId||c.id,source:c.sourceEmail||{kind:'PREPARED_FIXTURE',reference:c.program},extraction:c.extraction||null,terms:{program:c.program,approval:c.approval,vendor:c.vendor,country:c.country,currency:c.currency,approved:c.approved,sold:c.sold,rate:c.rate},calculation:model.totals(c),checks:model.blockers(c),edits:c.edits||{},repaired:!!c.repaired,duplicateResolved:!!c.duplicateResolved,reviewed:c.reviewed,paused:!!c.paused,control:c.control||null,creditReceived:!!c.creditReceived,adjusted:!!c.adjusted,posted:!!c.posted,delivery:!!c.delivery};}
function plan(c){
 if(c.operational||c.stage===4)return [];
 if(c.stage===0&&c.requiresExtraction&&(!c.extraction||c.extraction.schemaVersion!=='lifecycle-fields-3'))return [{id:'source-extraction',agent:'intake',kind:'EXTRACTION',stage:0}];
 const blocked=model.blockers(c);
 const fields=Object.values(c.extraction?.fields||{}),needsSource=!!c.clarificationPending||!!c.pendingClarification||fields.some(f=>['MISSING','FAIL'].includes(f.status));
 if(c.stage===0&&!needsSource&&(c.extraction?.reviewRequired||blocked.length))return [{id:'human-review-brief',agent:'hitl_briefing',kind:'PROPOSAL',stage:0,objective:'Prepare the source comparison and field-specific decision brief for the human. Do not request already supplied information from the PM/GTM sender.'}];
 if(c.stage===0&&needsSource)return [{id:'clarification',agent:'communication',kind:'PROPOSAL',stage:0,objective:'Prepare an unsent request limited to unresolved fields. Do not imply that low-confidence facts are missing or promise settlement.'}];
 if(c.stage===2&&c.recovery?.dispute&&!c.recovery.dispute.state.startsWith('RESOLVED'))return [{id:'dispute-investigation',agent:'vendor_response',stage:2,kind:'PROPOSAL',objective:'Compare original debit, vendor credit and approved FO source; prepare discrepancy and escalation evidence. Never create credit receipts or approve an adjustment.'},{id:'fo-correction-review',agent:'policy_analysis',stage:2,kind:'PROPOSAL',objective:'Prepare a version-preserving FO source correction or contest brief. Human or configured demo policy controls the financial decision.'}];
 return WORKFLOW.filter(s=>s.stage===c.stage).map(s=>({...s,kind:'PROPOSAL'}));
}
// The agent gateway refuses inputs over 12,000 characters, so keep the handoff under that:
// first shorten what earlier agents said, then drop the oldest of them. The case facts are never cut.
const HANDOFF_LIMIT=11500;
function fitHandoff(objective,input){
 const size=x=>JSON.stringify({objective:objective||'',handoff:x}).length;if(size(input)<=HANDOFF_LIMIT)return input;
 const cut=(v,n)=>typeof v==='string'&&v.length>n?v.slice(0,n)+'…':v;
 let upstream=(input.upstream||[]).map(u=>({...u,output:u.output&&{summary:cut(u.output.summary,300),findings:(u.output.findings||[]).slice(0,4).map(x=>cut(x,160)),nextActions:(u.output.nextActions||[]).slice(0,2).map(x=>cut(x,160))}}));
 let out={...input,upstream,upstreamTrimmed:true};
 while(size(out)>HANDOFF_LIMIT&&upstream.length){upstream=upstream.slice(1);out={...input,upstream,upstreamTrimmed:true};}
 return out;
}
// A failure keeps its own code (UNSUPPORTED_PROVIDER, MODEL_NOT_ALLOWLISTED, ...) so the step can say why in plain words.
function failureCode(e){const m=String(e?.message||'');if(/^(AGENT_|LIFECYCLE_|INVALID_)[A-Z0-9_]{1,80}$/.test(m))return m;if(/^[A-Z][A-Z0-9_]{2,60}$/.test(m))return 'AGENT_'+m;return 'AGENT_EXECUTION_FAILED';}
function safeDiagnostic(d){if(!d||typeof d!=='object')return null;const out={};for(const k of ['stage','provider','model','httpStatus','providerCode','failure','missing']){const v=d[k];if(typeof v==='number'&&Number.isFinite(v))out[k]=v;else if(typeof v==='string'&&/^[A-Za-z0-9_./:-]{1,80}$/.test(v))out[k]=v;}return Object.keys(out).length?out:null;}
function validateResult(result){
 if(result?.mode!=='AI_PROPOSAL')throw Error('AGENT_'+(String(result?.reason||'PROVIDER_UNAVAILABLE').replace(/[^A-Z0-9_]/g,'').slice(0,80)));
 const p=result.proposal;if(!p||typeof p.summary!=='string'||p.summary.length>2000||!['findings','nextActions'].every(k=>Array.isArray(p[k])&&p[k].length<=12&&p[k].every(s=>typeof s==='string'&&s.length<=1000)))throw Error('AGENT_HANDOFF_SCHEMA_INVALID');
 return {summary:p.summary,findings:p.findings,nextActions:p.nextActions};
}
class LifecycleOrchestrator{
 constructor(service,{invoke=require('../../api/agents').invoke,clock=()=>Date.now()}={}){this.service=service;this.ledger=service.ledger;this.env=service.env;this.invoke=invoke;this.clock=clock;}
 async update(caseId,fn){return this.ledger._tx(async db=>{const r=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.service.workspace,caseId]);const state=r.rows[0]?.state;if(!state?.lifecycle)throw Error('LIFECYCLE_CASE_NOT_FOUND');const c=model.upgradeFo(state.lifecycle);const result=await fn(c,db);if(result?.unchanged)return result.value;c.version++;await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.service.workspace,caseId,JSON.stringify(state)]);return result;});}
 async next({caseId,expectedVersion,retry=false,allowAutoAdvance=true,automated=false,autoStageZeroOnly=false},actor){
 if(this.env.AI_ENABLED!=='true')throw Error('LIFECYCLE_AI_DISABLED');
 const opCase=await this.service.get(caseId);
 if(opCase?.operational){if(opCase.version!==expectedVersion)throw Error('STALE_LIFECYCLE_VERSION');if(opCase.stage>=1&&opCase.stage<=3&&!automated&&this.env.VD_BO_AGENT_REVIEW_ENABLED==='true')return this.service.reviewBoAgent({caseId,expectedVersion},actor);return opCase;}
 const claimed=await this.update(caseId,async(c,db)=>{
 if(c.version!==expectedVersion)throw Error('STALE_LIFECYCLE_VERSION');
 if(c.paused||c.control==='HUMAN')throw Error('LIFECYCLE_AGENT_HUMAN_CONTROL');
 const input=inputFor(c),inputHash=digest(input),steps=plan(c);c.agentWorkflow=c.agentWorkflow||{version:'lifecycle-handoff-1',tasks:[]};
 const tasks=c.agentWorkflow.tasks;
 for(const t of tasks.filter(t=>t.status==='RUNNING')){if(!retry||this.clock()-Date.parse(t.startedAt)<120000)throw Error('LIFECYCLE_AGENT_RUNNING_REVIEW_REQUIRED');t.status='FAILED';t.error='AGENT_INTERRUPTED_NO_RESULT';t.finishedAt=new Date(this.clock()).toISOString();}
 if(tasks.length>=100)throw Error('LIFECYCLE_AGENT_HISTORY_LIMIT');
 const step=steps.find(s=>!tasks.some(t=>t.stepId===s.id&&t.inputHash===inputHash&&['COMPLETED','WAITING_INFORMATION','WAITING_HUMAN','MANUAL'].includes(t.status)));
 if(!step)return {unchanged:true,value:{done:true,case:c}};
 const prior=tasks.filter(t=>t.stepId===step.id&&t.inputHash===inputHash);
 if(prior.length&&!retry)throw Error('LIFECYCLE_AGENT_EXPLICIT_RETRY_REQUIRED');
 if(prior.length>=3)throw Error('LIFECYCLE_AGENT_RETRY_LIMIT');
 const task={taskId:crypto.randomUUID(),stepId:step.id,agentId:step.agent,kind:step.kind,stage:c.stage,inputHash,inputVersion:c.version,ruleVersion:'DEMO-v1',contractVersion:'lifecycle-handoff-1',status:'RUNNING',attempt:prior.length+1,startedAt:new Date(this.clock()).toISOString(),input:fitHandoff(step.objective,{...input,upstream:tasks.filter(t=>t.status==='COMPLETED').slice(-5).map(t=>({taskId:t.taskId,agentId:t.agentId,output:t.output}))}),predecessorTaskId:tasks.filter(t=>t.status==='COMPLETED').at(-1)?.taskId||null};
 tasks.push(task);await this.ledger._event(db,caseId,'LIFECYCLE_AGENT_STARTED',actor,caseId+':AGENT:'+task.taskId+':START',{taskId:task.taskId,agent:step.agent,inputHash});return {task,step};
 });
 if(claimed.done){const c=claimed.case;if(allowAutoAdvance&&(!autoStageZeroOnly||c.stage===0)&&c.stage<4&&c.mode==='Touchless'&&this.env.VD_LIFECYCLE_AUTO_POLICY==='DEMO-AUTO-001'&&!model.blockers(c).length&&!c.extraction?.reviewRequired)return this.service.act({caseId,expectedVersion:c.version,key:'agent-route-'+c.stage+'-'+digest(inputFor(c)).slice(0,40),action:{type:'RUN_NEXT'}},actor,{automated});return c;}
 const {task,step}=claimed;let outcome,error,raw,thrown=null;
 try{
 if(step.kind==='EXTRACTION'){const current=await this.service.get(caseId);if(!current.sourceEmail?.messageId)throw Error('LIFECYCLE_SOURCE_NOT_FOUND');const extracted=await this.service.extractSource({caseId,messageId:current.sourceEmail.messageId},actor);outcome={mode:'LIVE_MODEL',execution:extracted.extraction.execution,proposal:{summary:'Typed source extraction completed; field checks retained.',findings:Object.entries(extracted.extraction.fields).map(([k,f])=>k+': '+f.status),nextActions:extracted.extraction.reviewRequired?['Request source correction or human confidence review.']:['Continue program validation.']}};}
 else{raw=await this.invoke(step.agent,JSON.stringify({objective:step.objective,handoff:task.input}),{env:this.env});outcome={...raw,proposal:validateResult(raw)};}
 }catch(e){outcome=null;error=failureCode(e);thrown=/^[A-Za-z]{1,40}$/.test(String(e?.name))?e.name:'Error';}
 await this.update(caseId,async(c,db)=>{const stored=c.agentWorkflow.tasks.find(t=>t.taskId===task.taskId);if(stored.status!=='RUNNING')throw Error('LIFECYCLE_AGENT_TASK_CONFLICT');
 const changed=step.kind!=='EXTRACTION'&&digest(inputFor(c))!==task.inputHash;
 stored.finishedAt=new Date(this.clock()).toISOString();stored.status=error?'FAILED':changed?'STALE':step.id==='clarification'?'WAITING_INFORMATION':step.id==='human-review-brief'||c.extraction?.reviewRequired?'WAITING_HUMAN':'COMPLETED';stored.error=error||(changed?'INPUT_CHANGED_DURING_INFERENCE':null);if(outcome){stored.output=outcome.proposal;stored.execution={mode:outcome.mode,provider:outcome.provider||outcome.execution?.provider,model:outcome.model||outcome.execution?.model,requestedModel:outcome.requestedModel||outcome.execution?.requestedModel||null,runId:outcome.runId||null};}
 else if(raw){stored.execution={mode:raw.mode||null,provider:raw.diagnostic?.provider||null,model:raw.diagnostic?.model||null,requestedModel:null,runId:raw.runId||null};}
 if(error)stored.diagnostic=safeDiagnostic(raw?.diagnostic)||(error==='AGENT_EXECUTION_FAILED'?{failure:thrown}:null);
 model.event(c,'Agent '+stored.status.toLowerCase(),step.agent+': '+(stored.error||stored.output?.summary||''),actor,{taskId:task.taskId});await this.ledger._event(db,caseId,'LIFECYCLE_AGENT_FINISHED',actor,caseId+':AGENT:'+task.taskId+':END',{taskId:task.taskId,status:stored.status,error:stored.error});return c;
 });return this.service.get(caseId);
 }
}
module.exports={LifecycleOrchestrator,failureCode,WORKFLOW,plan,inputFor,validateResult,fitHandoff,HANDOFF_LIMIT};
