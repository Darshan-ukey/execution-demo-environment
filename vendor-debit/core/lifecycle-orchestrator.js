'use strict';
/** Durable, bounded specialist proposals. Operational/financial transitions retain their existing controls. */
const crypto=require('node:crypto');
const model=require('./lifecycle-model');
const steps=require('./lifecycle-steps');
const digest=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const WORKFLOW=Object.freeze([
 {id:'program-validation',stage:0,agent:'policy_analysis',objective:'Commercial validation. The rule checks in handoff.ruleChecks (completeness, dates, SKUs and the discount on each line) have already run. Explain their results in plain words for the reviewer, and flag only a real blocker that should stop the load to SAP. Do not repeat the checks or invent new ones. Do not create a promotional loading step for RETURN context.'},
 {id:'claim-preparation',stage:1,agent:'debit_preparation',objective:'Inspect eligible sales, source completeness, duplicates and the deterministic claim calculation.'},
 {id:'collection-review',stage:2,agent:'vendor_response',objective:'Inspect recorded vendor response and recovery evidence. Do not manufacture receipt or acceptance.'},
 {id:'reconciliation',stage:3,agent:'exposure_analysis',objective:'Inspect credit allocation, remaining balance, adjustment evidence and AP acknowledgment.'},
 {id:'closure-quality',stage:3,agent:'quality_control',objective:'Review lifecycle evidence and unresolved controls before a separate closure decision.'}
]);
function inputFor(c){return {contractVersion:'lifecycle-handoff-1',caseId:c.id,stage:c.stage,erp:c.erp||null,frontOfficeContext:{requestType:model.fo(c).requestType,pricingMode:model.fo(c).pricingMode,amendmentIntent:model.fo(c).amendmentIntent,humanTask:c.frontOffice?.humanTask||null,fieldReviews:c.frontOffice?.fieldReviews||{}},backOffice:c.stage>=1?model.backOffice(c):null,recovery:c.stage>=2?model.recovery(c):null,ruleVersion:'DEMO-v2',fixtureId:c.fixtureId||c.id,source:c.sourceEmail||{kind:'PREPARED_FIXTURE',reference:c.program},extraction:c.extraction||null,terms:{program:c.program,approval:c.approval,vendor:c.vendor,country:c.country,currency:c.currency,approved:c.approved,sold:c.sold,rate:c.rate},calculation:model.totals(c),checks:model.blockers(c),...(c.stage===0?{ruleChecks:model.foChecks(c).map(x=>({check:x.key,result:x.status,reason:x.reason}))}:{}),edits:c.edits||{},repaired:!!c.repaired,duplicateResolved:!!c.duplicateResolved,reviewed:c.reviewed,paused:!!c.paused,control:c.control||null,creditReceived:!!c.creditReceived,adjusted:!!c.adjusted,posted:!!c.posted,delivery:!!c.delivery};}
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
// The agent gateway refuses inputs over 12,000 characters, so keep the handoff under that.
// A case that came in by email and has been through several workbenches carries the whole email thread,
// the extraction with its quotes, ERP, Back Office and recovery records. Later agents need the facts,
// not the full text, so cut in this order and stop as soon as it fits:
// 1 the copies of each email body kept per message, 2 what earlier agents said, 3 the extraction quotes,
// 4 the email body down to an excerpt, 5 the oldest earlier outputs, 6 long text and long lists anywhere.
// The terms, totals, checks and recovery figures are kept whole unless step 6 is reached.
const HANDOFF_LIMIT=11500;
const cutText=(v,n)=>typeof v==='string'&&v.length>n?v.slice(0,n)+'…':v;
function slimMessages(src){if(!src||!Array.isArray(src.messages))return src;return {...src,messages:src.messages.map(m=>({messageId:m?.messageId??null,sender:m?.sender??null,subject:cutText(m?.subject,160)??null,bodyLength:typeof m?.body==='string'?m.body.length:0}))};}
function slimExtraction(x){if(!x||typeof x!=='object'||!x.fields)return x;const fields={};for(const [k,f] of Object.entries(x.fields))fields[k]=f&&typeof f==='object'?{value:f.value??null,status:f.status??null,...(f.confidence!=null?{confidence:f.confidence}:{})}:f;return {schemaVersion:x.schemaVersion,complete:x.complete,reviewRequired:x.reviewRequired,...(x.execution?{execution:x.execution}:{}),fields,quotesOmitted:true};}
function excerptBody(src,n){if(!src||typeof src.body!=='string'||src.body.length<=n)return src;return {...src,body:src.body.slice(0,n)+'…',bodyLength:src.body.length,bodyExcerpt:true};}
function shrinkDeep(v,text,list,depth=0){if(typeof v==='string')return cutText(v,text);if(Array.isArray(v))return v.slice(-list).map(x=>shrinkDeep(x,text,list,depth+1));if(v&&typeof v==='object'&&depth<12){const o={};for(const [k,x] of Object.entries(v))o[k]=shrinkDeep(x,text,list,depth+1);return o;}return v;}
function fitHandoff(objective,input){
 const size=x=>JSON.stringify({objective:objective||'',handoff:x}).length;if(size(input)<=HANDOFF_LIMIT)return input;
 const trimmed=[];let out={...input};const done=()=>size(out)<=HANDOFF_LIMIT;const finish=()=>(out.upstream!==input.upstream&&(out.upstreamTrimmed=true),trimmed.length&&(out.trimmed=trimmed),out);
 if(out.source?.messages){out={...out,source:slimMessages(out.source)};trimmed.push('source.messages');if(done())return finish();}
 let upstream=(input.upstream||[]).map(u=>({...u,output:u.output&&{summary:cutText(u.output.summary,300),findings:(u.output.findings||[]).slice(0,4).map(x=>cutText(x,160)),nextActions:(u.output.nextActions||[]).slice(0,2).map(x=>cutText(x,160))}}));
 out={...out,upstream};if(done())return finish();
 if(out.extraction?.fields){out={...out,extraction:slimExtraction(out.extraction)};trimmed.push('extraction');if(done())return finish();}
 for(const n of [1500,600]){if(typeof out.source?.body==='string'&&out.source.body.length>n){out={...out,source:excerptBody(out.source,n)};if(!trimmed.includes('source.body'))trimmed.push('source.body');if(done())return finish();}}
 while(!done()&&upstream.length){upstream=upstream.slice(1);out={...out,upstream};}
 if(done())return finish();
 // Last resort: shorten every long text and long list, keeping the newest entries of each list.
 for(const [text,list] of [[400,20],[200,10],[120,6],[60,3]]){out=shrinkDeep(out,text,list);if(!trimmed.includes('long text and lists'))trimmed.push('long text and lists');if(done())return finish();}
 for(const k of ['extraction','source','edits','erp']){if(out[k]!=null){out={...out,[k]:null};trimmed.push(k);if(done())return finish();}}
 return finish();
}
// A failure keeps its own code (UNSUPPORTED_PROVIDER, MODEL_NOT_ALLOWLISTED, ...) so the step can say why in plain words.
function failureCode(e){const m=String(e?.message||'');if(/^(AGENT_|LIFECYCLE_|INVALID_)[A-Z0-9_]{1,80}$/.test(m))return m;if(/^[A-Z][A-Z0-9_]{2,60}$/.test(m))return 'AGENT_'+m;return 'AGENT_EXECUTION_FAILED';}
// When the AI service stays unavailable (busy, too slow, or an answer it could not read) on a second try, the step is
// finished by the same rule checks the screen shows, and says so. If any rule check fails, the step stays with a person.
// Commercial validation never stops a case on its own: if the AI cannot explain the rule results, the step passes on them
// and says so. A failing rule check is listed and stops the case at Verify, through the rules themselves.
// Commercial validation needs only the programme terms, the lines, the totals and the rule check results. Sending just
// those (not the email, its quotes or earlier agents' notes) keeps the request small so Gemini answers quickly.
function commercialInput(c,input){const f=model.fo(c),lines=(Array.isArray(f.preparedLines)&&f.preparedLines.length?f.preparedLines:[]).map(l=>({sku:l.sku??null,reseller:l.reseller??null,quantity:l.quantity??null,cost:l.base??null,fundingPerUnit:l.rate??null,rule:l.rule||l.discountLabel||null}));return {contractVersion:input.contractVersion,caseId:input.caseId,stage:0,frontOfficeContext:{requestType:f.requestType||null,pricingMode:f.pricingMode||null,amendmentIntent:f.amendmentIntent||null},terms:input.terms,lines,calculation:input.calculation,ruleChecks:input.ruleChecks||[],checks:input.checks};}
function commercialFallback(c){
 const checks=model.foChecks(c),ok=checks.filter(x=>x.status==='VALID'),bad=checks.filter(x=>x.status!=='VALID'&&x.status!=='NA');
 return {summary:bad.length?'AI explanation unavailable. Rule checks: '+ok.length+' of '+checks.length+' pass; the failing check stops the case at Verify.':'AI explanation unavailable, passed on rule checks: '+ok.length+' of '+checks.length+' pass.',findings:(bad.length?bad:checks).slice(0,12).map(x=>(x.status==='VALID'?'Pass: ':x.status==='NA'||x.status==='NOT_APPLICABLE'?'Not needed: ':'Fail: ')+String(x.reason||x.key).slice(0,300)),nextActions:bad.length?['A person reviews the failing check at Verify.']:['Continue to Verify.']};
}
function rulesResult(c){
 const checks=c.stage===0?model.foChecks(c).map(x=>({ok:x.status==='VALID',reason:x.reason})):c.stage===1?model.boChecks(c):model.recoveryChecks(c,{posting:c.stage===3});
 const bad=checks.filter(x=>!x.ok);
 return {ok:!bad.length,proposal:{summary:'The AI service was unavailable twice, so this step was checked by rules: '+(checks.length-bad.length)+' of '+checks.length+' checks pass.',findings:(bad.length?bad:checks).slice(0,6).map(x=>String(x.reason||'').slice(0,300)).filter(Boolean),nextActions:bad.length?['A person checks this step and does it by hand.']:['Continue to the next step.']}};
}
function safeDiagnostic(d){if(!d||typeof d!=='object')return null;const out={};for(const k of ['stage','provider','model','httpStatus','providerCode','failure','missing','finishReason','attempts','elapsedMs','timeoutMs']){const v=d[k];if(typeof v==='number'&&Number.isFinite(v))out[k]=v;else if(typeof v==='string'&&/^[A-Za-z0-9_./:-]{1,80}$/.test(v))out[k]=v;}return Object.keys(out).length?out:null;}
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
 const task={taskId:crypto.randomUUID(),stepId:step.id,agentId:step.agent,kind:step.kind,stage:c.stage,inputHash,inputVersion:c.version,ruleVersion:'DEMO-v1',contractVersion:'lifecycle-handoff-1',status:'RUNNING',attempt:prior.length+1,startedAt:new Date(this.clock()).toISOString(),input:step.id==='program-validation'?commercialInput(c,input):fitHandoff(step.objective,{...input,upstream:tasks.filter(t=>t.status==='COMPLETED').slice(-5).map(t=>({taskId:t.taskId,agentId:t.agentId,output:t.output}))}),predecessorTaskId:tasks.filter(t=>t.status==='COMPLETED').at(-1)?.taskId||null};
 tasks.push(task);await this.ledger._event(db,caseId,'LIFECYCLE_AGENT_STARTED',actor,caseId+':AGENT:'+task.taskId+':START',{taskId:task.taskId,agent:step.agent,inputHash});return {task,step};
 });
 if(claimed.done){const c=claimed.case;if(allowAutoAdvance&&!c.autopilot?.on&&(!autoStageZeroOnly||c.stage===0)&&c.stage<4&&c.mode==='Touchless'&&this.env.VD_LIFECYCLE_AUTO_POLICY==='DEMO-AUTO-001'&&!model.blockers(c).length&&!c.extraction?.reviewRequired)return this.service.act({caseId,expectedVersion:c.version,key:'agent-route-'+c.stage+'-'+digest(inputFor(c)).slice(0,40),action:{type:'RUN_NEXT'}},actor,{automated});return c;}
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
 if(error&&step.id==='program-validation'&&this.env.VD_AGENT_RULES_FALLBACK!=='false'){stored.status=changed?'STALE':'COMPLETED';stored.fallbackFrom=stored.error;stored.error=changed?'INPUT_CHANGED_DURING_INFERENCE':null;stored.output=commercialFallback(c);stored.execution={...(stored.execution||{}),mode:'RULES_FALLBACK',provider:stored.diagnostic?.provider||null,model:stored.diagnostic?.model||null};}
 else if(error&&step.kind!=='EXTRACTION'&&stored.attempt>=2&&this.env.VD_AGENT_RULES_FALLBACK!=='false'&&steps.transient(stored)){const r=rulesResult(c);if(r.ok){stored.status=changed?'STALE':'COMPLETED';stored.fallbackFrom=stored.error;stored.error=changed?'INPUT_CHANGED_DURING_INFERENCE':null;stored.output=r.proposal;stored.execution={...(stored.execution||{}),mode:'RULES_FALLBACK',provider:stored.diagnostic?.provider||null,model:stored.diagnostic?.model||null};}}
 model.event(c,'Agent '+stored.status.toLowerCase(),step.agent+': '+(stored.error||stored.output?.summary||''),actor,{taskId:task.taskId});await this.ledger._event(db,caseId,'LIFECYCLE_AGENT_FINISHED',actor,caseId+':AGENT:'+task.taskId+':END',{taskId:task.taskId,status:stored.status,error:stored.error});return c;
 });return this.service.get(caseId);
 }
}
module.exports={LifecycleOrchestrator,failureCode,WORKFLOW,plan,inputFor,validateResult,fitHandoff,commercialInput,HANDOFF_LIMIT};
