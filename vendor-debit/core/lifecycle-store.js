'use strict';
/** Additive lifecycle projection on the existing case/task/event ledger; no new schema. */
const crypto=require('node:crypto');
const model=require('./lifecycle-model');
const value=require('./lifecycle-value');
const extraction=require('./lifecycle-extraction');
const intake=require('./lifecycle-intake');
const mailReader=require('./lifecycle-mail-ai');
const mail=require('./lifecycle-mail');
const pilot=require('./lifecycle-autopilot');
const operationalCase=require('./fo-operational-case');
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const text=(s,max=160)=>typeof s==='string'&&s.length>0&&s.length<=max;
const clone=x=>JSON.parse(JSON.stringify(x));
function applyAction(c,action,{actor,autoPolicy=false,autopilot=autoPolicy}={}){
 if(!text(actor)||!action||!text(action.type))throw Error('INVALID_LIFECYCLE_ACTION');
 const a=action.type;
 if(c.operational&&!['NOTE','TAKE_OVER','ACK_NOTICE'].includes(a))throw Error(c.stage===0?'FO_OPERATIONAL_ACTION_GATE_REQUIRED':'BO_OPERATIONAL_CLAIM_GATE_REQUIRED');
 if(a==='ACK_NOTICE'){mail.acknowledge(c,actor);return c;}
 if(c.stage===4)throw Error('LIFECYCLE_CASE_CLOSED');
 if(a==='ACCEPT_CHANGE'||a==='KEEP_CURRENT'){mail.resolveChange(c,a==='ACCEPT_CHANGE',actor);return c;}
 if(c.pendingChange&&['VALIDATE','SUBMIT','RUN_NEXT','AP_ACK'].includes(a))throw Error('LIFECYCLE_CHANGE_DECISION_REQUIRED');
 if(c.origin==='EMAIL'&&c.failure&&c.stage===0&&a==='RETRY_STEP'){mail.rerun(c);return c;}
 if(a==='EMAIL_CORRECT'){if(c.origin!=='EMAIL'||!text(action.text,4000))throw Error('INVALID_FIELD_EDIT');mail.correct(c,action.text,actor);c.reviewed=false;return c;}
 if(c.requiresExtraction&&!c.extraction&&['VALIDATE','SUBMIT','RUN_NEXT'].includes(a))throw Error('LIFECYCLE_EXTRACTION_REQUIRED');
 if(c.extraction?.reviewRequired&&['VALIDATE','SUBMIT','RUN_NEXT'].includes(a))throw Error('LIFECYCLE_EXTRACTION_REVIEW_REQUIRED');
 if(a==='VALIDATE'){if(c.paused||model.blockers(c).length)throw Error('LIFECYCLE_VALIDATION_BLOCKED');c.reviewed=true;model.event(c,'Human field validation','Applicable fields validated at revision '+c.version,actor);}
 else if(a==='SUBMIT'){if(c.stage===0)model.submitFo(c,{actor});else if(c.stage===1)model.submitBo(c,{actor});else model.submitRecovery(c,{actor});}
 else if(a==='REVIEW_FO_FIELD')model.reviewFoField(c,action.field,actor,action.reason);
 else if(a==='RUN_NEXT'){if(!autoPolicy)throw Error('LIFECYCLE_AUTO_POLICY_REQUIRED');model.advance(c,{actor:'DEMO-AUTO-001 / '+actor,automatic:true});}
 else if(['FAIL_STEP','RETRY_STEP','MANUAL_STEP','HAND_STEP'].includes(a))model.stepAction(c,a,{stepId:action.stepId,actor,reason:action.reason});
 else if(a==='CLOSE_EARLY')model.closeEarly(c,actor,action.reason,action.note);
 else if(a==='TAKE_OVER')model.takeOver(c,actor,action.reason);
 else if(a==='RETURN_TO_AI'){if(!autoPolicy&&!(autopilot&&c.autopilot))throw Error('LIFECYCLE_AUTO_POLICY_REQUIRED');model.returnToAI(c,actor);}
 else if(a.startsWith('AUTOPILOT')){if(!autopilot)throw Error('LIFECYCLE_AUTOPILOT_DISABLED');if(a==='AUTOPILOT_START')pilot.start(c,{actor,...(typeof action.stepMode==='boolean'?{stepMode:action.stepMode}:{})});else if(a==='AUTOPILOT_SET')pilot.configure(c,{vendorScenario:action.vendorScenario,failAt:action.failAt,...(typeof action.stepMode==='boolean'?{stepMode:action.stepMode}:{})},actor);else if(a==='AUTOPILOT_STOP')pilot.stop(c,actor);else if(a==='AUTOPILOT_HANDOVER')pilot.handover(c,actor);else if(a==='AUTOPILOT_BY_HAND')pilot.byHand(c,{stepId:action.stepId,actor,reason:action.reason,email:action.email,values:action.values&&typeof action.values==='object'&&!Array.isArray(action.values)?action.values:undefined,handBack:action.handBack===true});else if(a==='AUTOPILOT'){if(!text(action.step,40))throw Error('INVALID_LIFECYCLE_ACTION');pilot.step(c,{expected:action.step,simulateAgents:action.simulate===true});}else throw Error('INVALID_LIFECYCLE_ACTION');}
 else if(a==='REJECT')model.rejectProposal(c,actor,action.reason);
 else if(a==='RESOLVE')model.resumeProposal(c,actor,action.reason);
 else if(a==='NOTE'){if(!text(action.reason,2000))throw Error('INVALID_NOTE');model.event(c,'Internal note',action.reason,actor);}
 else if(a==='CLARIFY'){if(c.issue!=='clarification'||c.stage!==0)throw Error('LIFECYCLE_ACTION_NOT_APPLICABLE');model.clarify(c);}
 else if(a==='SOURCE_REPLY')model.reply(c);
 else if(a==='REPAIR'){if(!['repair','completeness'].includes(c.issue)||![0,1].includes(c.stage))throw Error('LIFECYCLE_ACTION_NOT_APPLICABLE');if(c.stage===0)model.repairFoLines(c);else c.repaired=true;model.event(c,'Source-to-target repair','Reference line counts, totals and payee checked.',actor);}
 else if(a==='DEDUPE'){if(c.issue!=='duplicate'||c.stage!==1)throw Error('LIFECYCLE_ACTION_NOT_APPLICABLE');c.duplicateResolved=true;model.event(c,'Duplicate line excluded','A120 / B80 grouped separately; repeated source line excluded.',actor);}
 else if(a==='CREDIT')model.receiveCredit(c);
 else if(a==='VENDOR_REPLY')model.vendorReply(c,action.scenario,actor);
 else if(a==='SIMULATE_REPLY'){const P=require('./lifecycle-autopilot'),w=P.simWaits(c).find(x=>x.kind===action.kind);if(!w||w.email)throw Error('LIFECYCLE_NOTHING_TO_REPLY');const plan={kind:w.kind,who:w.who,stepId:w.stepId,email:false,outcome:action.outcome||undefined};if(w.kind==='vendor'&&!model.VENDOR_REPLIES.includes(plan.outcome))throw Error('Unknown vendor reply');if(w.kind==='balance'&&!['BALANCE_CREDIT','BALANCE_REFUSED'].includes(plan.outcome))throw Error('INVALID_SIMULATED_REPLY');const m=action.mail||{},mailIn={from:text(m.from,254)?m.from:null,subject:String(m.subject||''),body:String(m.body||''),writtenBy:text(m.writtenBy,80)?m.writtenBy:'template'};const why=P.simCheck(plan,P.simFacts(c,plan),mailIn);if(why)throw Error('INVALID_SIMULATED_REPLY');P.simApply(c,plan,mailIn,actor);}
 else if(a==='MATCH_CREDIT')model.matchCredit(c,actor);
 else if(a==='BALANCE_CREDIT')model.balanceCredit(c,actor);
 else if(a==='BALANCE_REFUSED')model.refuseBalance(c,actor);
 else if(a==='DISPUTE_WRITE_OFF')model.writeOffDispute(c,actor,action.reason);
 else if(a==='ADJUST')model.approveAdjustment(c,actor,action.reason);
 else if(a==='DELIVERY')model.receiveDelivery(c,actor);
 else if(a==='AP_ACK')model.acknowledgeAP(c,actor);
 else if(a==='FOLLOW_UP')model.followUp(c,actor);
 else if(a==='INVESTIGATE')model.investigateDispute(c,actor);
 else if(a==='RESUBMIT')model.resubmitDispute(c,actor,action.reason);
 else if(a==='SUPPLEMENT_CREDIT')model.receiveCredit(c,{supplement:true});
 else if(a==='UNMATCHED_CREDIT')model.receiveCredit(c,{unmatched:true});
 else if(a==='RESOLVE_UNMATCHED')model.resolveUnmatched(c,actor);
 else if(a==='RECOVERY_ROUTE')model.selectRecovery(c,action.route,actor);
 else if(a==='SALES_NETTING')model.salesNettingVariant(c);
 else if(a==='AMENDMENT_VARIANT')model.amendmentVariant(c,action.variant,actor);
 else if(a==='AMENDMENT_REPLY')model.amendmentReply(c,actor);
 else if(a==='ERP_FAIL_ONCE')model.setErpFailure(c,actor);
 else if(a==='ERP_RETRY')model.retryErp(c,{actor});
 else if(a==='REASSIGN'){if(!['Aisha Shah','Rohan Patel','Morgan Lee'].includes(action.owner)||!text(action.reason,600))throw Error('INVALID_ASSIGNMENT');c.owner=action.owner;model.event(c,'Case reassigned',action.owner+': '+action.reason,actor);}
 else if(a==='EDIT'){if(c.stage!==0||!['approved','rate','reseller'].includes(action.field)||!['string','number'].includes(typeof action.value)||String(action.value).length>200)throw Error('INVALID_FIELD_EDIT');c.edits[action.field]=action.value;c.reviewed=false;model.event(c,'Field correction captured',action.field+': '+action.value,actor);}
 else if(a==='EXTRACTION_REVIEW'){if(!c.extraction||!text(action.reason,600)||action.reason.length<12)throw Error('INVALID_EXTRACTION_REVIEW');if(Object.values(c.extraction.fields).some(f=>['FAIL','MISSING'].includes(f.status)))throw Error('LIFECYCLE_SOURCE_CORRECTION_REQUIRED');for(const f of Object.values(c.extraction.fields)){if(f.status==='REVIEW'){f.status='VALID';f.humanReviewed=true;f.reviewReason=action.reason;}}c.extraction.reviewRequired=false;c.extraction.complete=true;if(c.issue==='clarification'&&c.extraction.fields.basis?.status==='VALID')c.clarified=true;model.event(c,'Extraction reviewed',action.reason,actor);}
 else throw Error('INVALID_LIFECYCLE_ACTION');
 return c;
}
class LifecycleStore{
 constructor(ledger,{env=process.env,extractor=extraction.extractWithFallback,reader=mailReader.read,operationalPrepare=null,operationalAdapter=null,operationalConfig=null,operationalBoReview=null}={}){this.operationalBoReview=operationalBoReview;this.operationalPrepare=operationalPrepare;this.operationalAdapter=operationalAdapter;this.operationalConfig=operationalConfig;this.reader=reader;this.ledger=ledger;this.pool=ledger.pool;this.workspace=ledger.workspace;this.env=env;this.extractor=extractor;}
 async list(){const r=await this.pool.query("SELECT state->'lifecycle' AS lifecycle FROM vd_task_snapshots WHERE workspace_id=$1 AND state ? 'lifecycle' ORDER BY case_id LIMIT 200",[this.workspace]);return {cases:r.rows.map(x=>model.upgradeFo(x.lifecycle)),persistence:'POSTGRES',workspace:this.workspace};}
 async get(caseId){const r=await this.pool.query("SELECT state->'lifecycle' AS lifecycle FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2",[this.workspace,caseId]);return model.upgradeFo(r.rows[0]?.lifecycle)||null;}
 async nextCaseId(fixtureId){const r=await this.pool.query("SELECT case_id,state ? 'lifecycle' AS live,state ? 'lifecycleArchive' AS archived FROM vd_task_snapshots WHERE workspace_id=$1 AND (case_id=$2 OR case_id LIKE $3)",[this.workspace,fixtureId,fixtureId+'-R%']);if(!r.rows.some(x=>x.case_id===fixtureId&&x.archived))return fixtureId;const live=r.rows.find(x=>x.live);return live?live.case_id:fixtureId+'-R'+(r.rows.length+1);}
 /** Starts the next demo run. Nothing is deleted: each case moves to its archive. */
 async reset(actor){
  if(operationalCase.enabled(this.env)){
   // Existing supervisor permission is enforced at the API. Source is server-configured,
   // target is server-generated; no client-controlled workspace or activation.
   const source=this.env.VD_FO_REFERENCE_WORKSPACE;
   if(this.env.VD_FO_REFERENCE_RESET_ENABLED!=='true'||!text(source,100)||source===this.workspace||!text(actor))throw Error('OPERATIONAL_REFERENCE_RESET_NOT_CONFIGURED');
   const target='fo-reset-'+crypto.randomUUID();
   return this.ledger._tx(async db=>{
    const {rows}=await db.query('SELECT vd_ops.clone_demo_reference($1,$2) AS receipt',[source,target]);
    if(rows.length!==1||rows[0].receipt?.target!==target||rows[0].receipt.activation!==false)throw Error('OPERATIONAL_REFERENCE_RESET_RECEIPT_MISSING');
    return {mode:'OPERATIONAL_REFERENCE_PREPARED',archived:0,currentWorkspacePreserved:true,requiresWorkspaceActivation:true,reference:rows[0].receipt};
   });
  }
  const run='RUN-'+new Date().toISOString();return this.ledger._tx(async db=>{
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:CLAIM_REGISTRY:'+this.workspace]);
  const r=await db.query("SELECT case_id,state FROM vd_task_snapshots WHERE workspace_id=$1 AND state ? 'lifecycle' FOR UPDATE",[this.workspace]);
  for(const row of r.rows){const {lifecycle,...state}=clone(row.state);state.lifecycleArchive=[...(state.lifecycleArchive||[]),{run,lifecycle}];
   await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,row.case_id,JSON.stringify(state)]);
   await db.query("UPDATE vd_cases SET status='OPEN',updated_at=now() WHERE workspace_id=$1 AND case_id=$2",[this.workspace,row.case_id]);
   await this.ledger._event(db,row.case_id,'LIFECYCLE_ARCHIVED',actor,row.case_id+':LIFECYCLE:ARCHIVE:'+run,{run,simulation:true});}
  return {run,archived:r.rows.length};
 });}
 async archives(){const r=await this.pool.query("SELECT state->'lifecycleArchive' AS archive FROM vd_task_snapshots WHERE workspace_id=$1 AND state ? 'lifecycleArchive' ORDER BY case_id LIMIT 500",[this.workspace]),runs={};for(const row of r.rows)for(const x of row.archive)(runs[x.run]??=[]).push(x.lifecycle);return {runs:Object.keys(runs).sort().reverse().slice(0,10).map(run=>({run,at:run.slice(4),cases:runs[run]}))};}
 async create({fixtureId,caseId=fixtureId},actor){const ref=model.makeCases().find(c=>c.id===fixtureId);if(!ref||!/^VD-[A-Za-z0-9-]{3,80}$/.test(caseId))throw Error('INVALID_LIFECYCLE_FIXTURE');if(caseId===fixtureId)caseId=await this.nextCaseId(fixtureId);return this.ledger._tx(async db=>{
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:LIFECYCLE:'+this.workspace+':'+caseId]);
  const existing=await db.query('SELECT status,vendor FROM vd_cases WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);
  if(existing.rows[0]?.status==='CLOSED')throw Error('LIFECYCLE_CASE_CLOSED');
  const snap=await db.query('SELECT state,version FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);
  if(snap.rows[0]?.state?.lifecycle){if(snap.rows[0].state.lifecycle.fixtureId!==fixtureId)throw Error('CONFLICTING_LIFECYCLE_FIXTURE');return {...snap.rows[0].state.lifecycle,idempotent:true};}
  const old=snap.rows[0]?.state;if(existing.rows.length&&old?.execution?.runtime)throw Error('LIFECYCLE_EXISTING_ACTIVE_EXECUTION');
  if(existing.rows.length&&old?.lifecycle)throw Error('LIFECYCLE_EXISTING_ACTIVE_EXECUTION');
  if(!existing.rows.length)await db.query("INSERT INTO vd_cases(workspace_id,case_id,vendor,vendor_key,first_subject) VALUES($1,$2,$3,$4,$5)",[this.workspace,caseId,ref.vendor,ref.vendor.toLowerCase(),ref.name]);
  ref.id=caseId;if(caseId!==fixtureId){ref.debit='DN-'+caseId;ref.credit='CN-'+caseId;ref.stage=0;ref.queue='Front Office';ref.outputIssued=false;ref.frontOffice.loadReceipt=null;ref.history=[];model.event(ref,'Prepared case created','New case starts at intake; later-stage template output is not inherited.',actor);}ref.fixtureId=fixtureId;ref.version=0;ref.execution='SIMULATED';ref.persistence='POSTGRES';
  if(existing.rows.length){ref.outputIssued=false;ref.creditReceived=false;ref.adjusted=false;ref.delivery=false;ref.posted=false;ref.cleared=false;delete ref.debitNotes;delete ref.recovery;ref.frontOffice.loadReceipt=null;ref.stage=0;ref.queue='Front Office';ref.reviewed=false;ref.requiresExtraction=true;ref.frontOffice.fieldReviews={};ref.frontOffice.humanTask=null;delete ref.control;delete ref.handoffReason;ref.frontOffice.preparedForReview=false;ref.clarificationPending=false;ref.pendingClarification=null;if(intake.simple(this.env))ref.frontOffice={...model.fo(ref),intakeMode:'PM_GTM_MAIL',approvalEvidence:{kind:'PDF_ATTACHMENT',present:false,documents:[]}};ref.history=[];model.event(ref,'Indexed Gmail case attached','Original case identity and prior intake evidence retained; actual typed extraction is required.',actor);const source=await db.query("SELECT message_id,subject,body FROM vd_messages WHERE workspace_id=$1 AND case_id=$2 AND source IN ('GMAIL','DEMO_INBOX') ORDER BY message_seq LIMIT 1",[this.workspace,caseId]);if(!source.rows.length)throw Error('LIFECYCLE_GMAIL_SOURCE_REQUIRED');ref.sourceEmail={messageId:source.rows[0].message_id,subject:source.rows[0].subject,body:source.rows[0].body,sender:'Pending source verification'};}
  value.record(ref,{key:caseId+':CREATE',action:'CREATE',origin:'SYSTEM',stageBefore:ref.stage,status:model.status(ref),fromCreation:true});
  const {lifecycleArchive,...intakeState}=old||{};const newState={tasks:[],lifecycle:ref,...(lifecycleArchive?{lifecycleArchive}:{}),...(old?{priorLifecycleIntake:intakeState}:{})};if(snap.rows.length)await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(newState)]);else await db.query('INSERT INTO vd_task_snapshots(workspace_id,case_id,state,version) VALUES($1,$2,$3::jsonb,0)',[this.workspace,caseId,JSON.stringify(newState)]);
  await this.ledger._event(db,caseId,'LIFECYCLE_CREATED',actor,caseId+':LIFECYCLE:CREATE',{fixtureId,simulation:true});return ref;
 });}
 async reviewBoAgent({caseId,expectedVersion,candidateId=null},actor,{automated=false}={}){
  if(!operationalCase.enabled(this.env)||this.env.VD_BO_AGENT_REVIEW_ENABLED!=='true'||automated)throw Error('BO_AGENT_REVIEW_DISABLED');
  const agent=require('./bo-agent-review'),current=await this.get(caseId),o=current?.operational;
  if(!o||current.version!==expectedVersion||current.stage<1||current.stage>3)throw Error('STALE_OR_INELIGIBLE_BO_AGENT_REVIEW');
  const replay=!!candidateId,candidates=o.boAgentCandidates||[];
  const candidate=replay?candidates.find(x=>x.id===candidateId):agent.freeze(current);
  if(!candidate)throw Error('BO_AGENT_FROZEN_INPUT_NOT_FOUND');
  const readConfig=this.operationalConfig||require('../../api/model-admin').readPg,config=await readConfig(this.env);
  let result;
  try{result=await (this.operationalBoReview||agent.run)(candidate,config,{env:this.env},replay);}
  catch(e){result={candidateId:candidate.id,task:candidate.task,inputHash:candidate.inputHash,configRevision:config.revision,promptVersion:config.agents?.[candidate.task]?.promptVersion||null,error:/^[A-Z0-9_]{1,100}$/.test(e.message||'')?e.message:'BO_AGENT_REVIEW_FAILED',attempts:e.attempts||[],mode:replay?'ISOLATED_REPLAY':'EVIDENCE_REVIEW',canAdvance:false,canSend:false,canPost:false};}
  return this.ledger._tx(async db=>{
   const q=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);const state=q.rows[0]?.state,c=state?.lifecycle,x=c?.operational;
   if(!x||c.version!==expectedVersion||!replay&&agent.freeze(c).inputHash!==candidate.inputHash)throw Error('BO_AGENT_INPUT_CHANGED_DURING_REVIEW');
   const at=new Date().toISOString(),receipt={...result,at,actor};
   if(!replay){
    const stored=x.boAgentCandidates||[];
    if(!stored.some(a=>a.id===candidate.id))x.boAgentCandidates=[...stored,{...candidate,original:receipt}].slice(-20);
   }
   x.boAgentResults=[...(x.boAgentResults||[]),receipt].slice(-40);c.version++;
   model.event(c,replay?'Isolated BO evidence replay':'BO evidence model review',receipt.error||'Typed evidence review recorded; no transaction authority.',actor,{execution:'BO_MODEL_REVIEW',operationalTask:{task:candidate.task,status:receipt.error?'FAILED':replay?'ISOLATED_REPLAY':'REVIEWED',at,configRevision:config.revision,promptVersion:receipt.promptVersion,details:receipt}});
   await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
   await this.ledger._event(db,caseId,'LIFECYCLE_BO_AGENT_REVIEW',actor,caseId+':BO:AGENT:'+c.version,{candidateId:candidate.id,mode:receipt.mode,runId:receipt.execution?.runId||null,error:receipt.error||null,simulation:true});
   return c;
  });
 }
 async replayOperational({caseId,expectedVersion,candidateId},actor){
  const boCurrent=await this.get(caseId);if(boCurrent?.operational&&boCurrent.stage>=1)return this.reviewBoAgent({caseId,expectedVersion,candidateId},actor);
  if(!operationalCase.enabled(this.env)||!text(caseId)||!Number.isSafeInteger(expectedVersion)||!/^[a-f0-9]{64}$/.test(candidateId||""))throw Error("INVALID_FO_REPLAY_REQUEST");
  const current=await this.get(caseId),o=current?.operational;
  if(!o||current.version!==expectedVersion||current.stage!==0||o.execution)throw Error("STALE_OR_INELIGIBLE_FO_REPLAY");
  const matches=(o.replayCandidates||[]).filter(x=>x.id===candidateId);
  if(matches.length!==1)throw Error("FO_REPLAY_CANDIDATE_NOT_FOUND");
  const readConfig=this.operationalConfig||require("../../api/model-admin").readPg;
  const config=await readConfig(this.env);
  const task=matches[0].task;if(!["fo_extraction","fo_communication"].includes(task))throw Error("FO_REPLAY_TASK_UNSUPPORTED");
  let result;
  try{const runner=task==="fo_communication"?require("./fo-communication").replayClarification:require("./fo-typed-extraction").replayFragment;result=await runner(matches[0],config,{env:this.env});}
  catch(e){result={candidateId,inputHash:matches[0].inputHash,mode:"ISOLATED_REPLAY",canAdvance:false,configRevision:config.revision,task,promptVersion:config.agents?.[task]?.promptVersion||null,error:/^[A-Z0-9_]{1,100}$/.test(e.message||"")?e.message:"FO_REPLAY_FAILED",attempts:e.attempts||[]};}
  return this.ledger._tx(async db=>{
   await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["VD:LIFECYCLE:"+this.workspace+":"+caseId]);
   const snap=await db.query("SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[this.workspace,caseId]);
   const state=snap.rows[0]?.state,c=state?.lifecycle;
   if(!c?.operational||c.version!==expectedVersion||c.operational.execution||c.stage!==0)throw Error("STALE_OR_INELIGIBLE_FO_REPLAY");
   const receipt={...result,at:new Date().toISOString(),actor};
   c.operational.replayResults=[...(c.operational.replayResults||[]),receipt].slice(-20);
   c.version++;
   model.event(c,"Isolated "+task+" replay",receipt.error||"Candidate prompt replay recorded; live case unchanged",actor,{execution:"FO_ISOLATED_REPLAY",operationalTask:{task,status:receipt.error?"REPLAY_FAILED":"REPLAY_COMPLETE",at:receipt.at,configRevision:receipt.configRevision,promptVersion:receipt.promptVersion,details:{candidateId,inputHash:receipt.inputHash,comparison:receipt.comparison,error:receipt.error,attempts:receipt.attempts,canAdvance:false}}});
   await db.query("UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2",[this.workspace,caseId,JSON.stringify(state)]);
   await this.ledger._event(db,caseId,"LIFECYCLE_OPERATIONAL_REPLAY",actor,caseId+":FO:REPLAY:"+c.version,{candidateId,configRevision:config.revision,status:receipt.error?"FAILED":"COMPLETE",canAdvance:false});
   return c;
  });
 }
 async actOperational({caseId,expectedVersion,key,action},actor,{automated=false}={}){
  if(!operationalCase.enabled(this.env))throw Error('LIFECYCLE_OPERATIONAL_INTAKE_DISABLED');
  const adapter=this.operationalAdapter||require('./fo-operational-actions'),roles=require('./fo-agent-contracts'),readConfig=this.operationalConfig||require('../../api/model-admin').readPg;
  const runKey=caseId+':FO:ACTION:'+key;
  const prepared=await this.ledger._tx(async db=>{
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:LIFECYCLE:'+this.workspace+':'+caseId]);
   const snap=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);
   const state=snap.rows[0]?.state,c=state?.lifecycle,o=c?.operational;
   if(!o)throw Error('LIFECYCLE_OPERATIONAL_CASE_REQUIRED');
   if(o.execution?.eventKey===runKey&&action.type==='SUBMIT')return {case:c,verify:!o.verification};
   if(action.type==='OPERATIONAL_RETRY_LOAD'&&o.loadRetries?.some(x=>x.eventKey===runKey)){
    const prior=o.loadRetries.find(x=>x.eventKey===runKey);
    if(prior.actor!==actor||prior.reason!==action.reason?.trim())throw Error('CONFLICTING_LOAD_RETRY');
    return {case:c,verify:!o.verification};
   }
   if(c.stage!==0||c.version!==expectedVersion)throw Error('STALE_LIFECYCLE_VERSION');
   if(c.paused)throw Error('LIFECYCLE_OPERATIONAL_HUMAN_HOLD');
   if(action.type==='RUN_NEXT'&&(c.mode!=='Touchless'||c.control==='HUMAN'||this.env.VD_LIFECYCLE_AUTO_POLICY!=='DEMO-AUTO-001'))throw Error('LIFECYCLE_AUTO_POLICY_REQUIRED');
   const config=await readConfig(this.env,db);
   if(action.type==='OPERATIONAL_VERIFY'){
    if(!o.execution?.actionId||o.verification)throw Error('LIFECYCLE_OPERATIONAL_VERIFICATION_NOT_PENDING');
    return {case:c,verify:true};
   }
   if(action.type==='OPERATIONAL_RETRY_LOAD'){
    if(automated||!o.execution?.actionId||!['LOAD_PENDING','VERIFICATION_FAILED'].includes(o.status)||o.verification?.observed?.retryEligible!==true||!text(action.reason,600)||action.reason.trim().length<8)throw Error('LIFECYCLE_LOAD_RETRY_REVIEW_REQUIRED');
    const slot=roles.resolve(config,'fo_action');roles.resolve(config,'fo_verification');
    const prior=o.verification;
    const receipt=await adapter.retryLoad(db,{workspace:this.workspace,caseId,actionId:o.execution.actionId,key,actor,reason:action.reason.trim(),mode:this.env.VD_FO_OPERATIONAL_MODE});
    o.loadRetries=[...(o.loadRetries||[]),{...receipt,eventKey:runKey,actor,reason:action.reason.trim(),priorVerification:prior}];o.verification=null;o.status='AWAITING_VERIFICATION';o.code=null;c.version++;
    model.event(c,'Reviewed simulated load completion',action.reason.trim(),actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'fo_action',status:'RETRY_COMMITTED',at:new Date().toISOString(),configRevision:slot.revision,promptVersion:slot.promptVersion,details:receipt}});
    value.record(c,{key:runKey,action:action.type,origin:'HUMAN',stageBefore:0,status:model.status(c)});
    await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
    await this.ledger._event(db,caseId,'LIFECYCLE_OPERATIONAL_LOAD_RETRY',actor,runKey,{actionId:o.execution.actionId,attempt:receipt.attempt,version:c.version,simulation:true});
    return {case:c,verify:true};
   }
   if(o.execution)throw Error('LIFECYCLE_OPERATIONAL_ALREADY_EXECUTED');
   if(config.revision!==o.configRevision)throw Error('LIFECYCLE_OPERATIONAL_CONFIG_CHANGED_REPREPARE');
   if(!o.input||!o.asOf||!o.reference?.requestRef)throw Error('LIFECYCLE_OPERATIONAL_PREPARATION_REQUIRED');
   const a={workspace:this.workspace,caseId,...o.reference,key:caseId+':'+o.sourceMessageId+':'+o.reference.expectedRequestRevision,actor,asOf:o.asOf,mode:this.env.VD_FO_OPERATIONAL_MODE,input:o.input,executionAt:new Date().toISOString()};
   if(action.type==='OPERATIONAL_ACK_WARNING'){
    if(automated||!text(action.reason,600)||action.reason.trim().length<8||!o.validation?.checks?.some(x=>x.id==='HIGH_DISCOUNT'&&x.result==='WARNING')||o.validation.checks.some(x=>!['PASS','NA','WARNING'].includes(x.result)))throw Error('LIFECYCLE_OPERATIONAL_WARNING_REVIEW_REQUIRED');
    const slot=roles.resolve(config,'fo_validation');
    a.input={...a.input,warningAcknowledged:true};
    const result=await adapter.prepare(db,a);o.input=a.input;o.validation=result.validation;o.status=result.validation.ready?'READY_FOR_EXISTING_EXECUTION_GATE':'HELD';o.code=result.validation.ready?null:'FO_COMMERCIAL_REVIEW_REQUIRED';c.version++;
    model.event(c,'Operational warning reviewed',action.reason,actor,{execution:'HUMAN_REVIEW',operationalTask:{task:'fo_validation',status:result.validation.ready?'PASS':'REVIEW',at:new Date().toISOString(),configRevision:slot.revision,promptVersion:slot.promptVersion,details:{checks:result.validation.checks}}});
    await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
    await this.ledger._event(db,caseId,'LIFECYCLE_OPERATIONAL_WARNING_REVIEWED',actor,runKey,{reason:action.reason,version:c.version,ready:result.validation.ready});return {case:c,verify:false};
   }
   if(o.status!=='READY_FOR_EXISTING_EXECUTION_GATE'||c.clarificationPending||c.pendingClarification)throw Error('LIFECYCLE_OPERATIONAL_VALIDATION_REQUIRED');
   const slot=roles.resolve(config,'fo_action');roles.resolve(config,'fo_verification');
   const out=await adapter.apply(db,a);
   if(out.state==='VALIDATION_BLOCKED'){o.validation=out.validation;o.status='HELD';o.code='FO_COMMERCIAL_REVIEW_REQUIRED';}
   else{o.execution={actionId:out.actionId,eventKey:runKey,result:out,configRevision:slot.revision,promptVersion:slot.promptVersion};o.status='AWAITING_VERIFICATION';o.code=null;model.event(c,'Operational transaction committed for verification',out.actionId,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'fo_action',status:'COMPLETED',at:new Date().toISOString(),configRevision:slot.revision,promptVersion:slot.promptVersion,details:{actionId:out.actionId,route:out.route,steps:out.steps}}});}
   c.version++;value.record(c,{key:runKey,action:action.type,origin:automated?'AUTOMATION':'HUMAN',stageBefore:0,status:model.status(c)});
   await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
   await this.ledger._event(db,caseId,'LIFECYCLE_OPERATIONAL_ACTION',actor,runKey,{actionId:out.actionId||null,version:c.version,status:o.status,simulation:true});
   return {case:c,verify:!!o.execution};
  });
  if(!prepared.verify)return prepared.case;
  // Independent transaction after the operational write has committed.
  return this.ledger._tx(async db=>{
   const snap=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);
   const state=snap.rows[0]?.state,c=state?.lifecycle,o=c?.operational;
   if(!o?.execution?.actionId||o.execution.actionId!==prepared.case.operational.execution.actionId)throw Error('LIFECYCLE_OPERATIONAL_VERIFICATION_CONFLICT');
   if(o.verification)return c;
   const config=await readConfig(this.env,db),slot=roles.resolve(config,'fo_verification');
   const receipt=await adapter.verify(db,{workspace:this.workspace,actionId:o.execution.actionId,actor:'Verification control / '+actor});
   o.verification=receipt;o.status=receipt.canHandoff?'VERIFIED':receipt.verificationStatus==='PENDING'?'LOAD_PENDING':'VERIFICATION_FAILED';o.code=receipt.canHandoff?null:receipt.verificationStatus==='PENDING'?'FO_LOAD_PENDING':'FO_VERIFICATION_FAILED';
   const verificationId=receipt.verificationId||receipt.actionId+'-VERIFY';
   model.event(c,'Independent operational verification '+receipt.verificationStatus,receipt.actionId,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'fo_verification',status:receipt.verificationStatus,at:new Date().toISOString(),configRevision:slot.revision,promptVersion:slot.promptVersion,details:receipt}});
   if(receipt.canHandoff){
    const out=o.execution.result;c.frontOffice.version=out.commercialRevision;c.frontOffice.loadReceipt={id:receipt.actionId,agreement:c.program,version:out.commercialRevision,lineCount:out.lineCount,quantity:out.quantity,authorizedValue:out.fundingMinor/100,currency:out.currency,status:receipt.observed.terminalState,mode:'FICTIONAL_OPERATIONAL_DATABASE',lines:c.frontOffice.preparedLines,verificationId};
    c.snapshots=c.snapshots||{};c.snapshots[0]=Object.fromEntries(Object.entries(clone(c)).filter(([k])=>!['history','snapshots','viewStage'].includes(k)));
    c.stage=1;c.queue='Back Office';c.reviewed=false;c.control='HUMAN';c.handoffReason='Commercial context verified; independent eligible sales evidence required before claim preparation.';
    model.event(c,'Work routed','Front Office → Back Office; no sale or claim generated by commercial approval.',actor,{execution:'VERIFIED_HANDOFF'});
   }
   c.version++;value.record(c,{key:caseId+':FO:VERIFY:'+verificationId,action:'OPERATIONAL_VERIFY',origin:'SYSTEM',stageBefore:0,status:model.status(c)});
   await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
   await this.ledger._event(db,caseId,'LIFECYCLE_OPERATIONAL_VERIFIED',actor,caseId+':FO:VERIFY:'+verificationId,{actionId:receipt.actionId,verificationId,status:receipt.verificationStatus,stage:c.stage,simulation:true});
   return c;
  });
 }
 async simulateCommercialActivity({caseId,expectedVersion,key,action},actor,{automated=false}={}){
  if(!operationalCase.enabled(this.env)||this.env.VD_BO_COMMERCIAL_ACTIVITY_ENABLED!=='true')throw Error('COMMERCIAL_ACTIVITY_DISABLED');
  if(automated||Object.keys(action).length!==1)throw Error('COMMERCIAL_ACTIVITY_EXPLICIT_OPERATOR_REQUIRED');
  const adapter=require('./bo-commercial-activity');
  const lock=db=>db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:LIFECYCLE:'+this.workspace+':'+caseId]);
  const read=async db=>{const snap=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);const state=snap.rows[0]?.state,c=state?.lifecycle;if(!c?.operational)throw Error('LIFECYCLE_OPERATIONAL_CASE_REQUIRED');return {state,c,o:c.operational};};
  const prepared=await this.ledger._tx(async db=>{
   await lock(db);const {state,c,o}=await read(db);
   if(c.stage!==1||o.verification?.verificationStatus!=='PASS'||!o.execution?.actionId||c.paused||c.pendingChange)throw Error('COMMERCIAL_ACTIVITY_REQUIRES_VERIFIED_FO');
   if(o.commercialActivity)return c;
   if(c.version!==expectedVersion)throw Error('STALE_LIFECYCLE_VERSION');
   const receipt=await adapter.create(db,{workspace:this.workspace,caseId,actionId:o.execution.actionId,mode:this.env.VD_FO_OPERATIONAL_MODE,key,actor});
   o.commercialActivity={receipt,verification:null};c.version++;c.reviewed=false;
   c.handoffReason='Fictional commercial activity committed; independent evidence verification pending.';
   model.event(c,'Commercial activity simulated',receipt.invoiceId,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_commercial_activity',status:'COMMITTED_AWAITING_READBACK',at:receipt.createdAt,details:receipt}});
   await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
   await this.ledger._event(db,caseId,'LIFECYCLE_COMMERCIAL_ACTIVITY',actor,caseId+':BO:ACTIVITY:'+receipt.id,{receiptId:receipt.id,foActionId:receipt.foActionId,recipeDigest:receipt.recipeDigest,version:c.version,simulation:true});
   return c;
  });
  if(prepared.operational.commercialActivity.verification)return prepared;
  return this.ledger._tx(async db=>{
   await lock(db);const {state,c,o}=await read(db);const entry=o.commercialActivity;
   if(c.stage!==1||!entry?.receipt)throw Error('COMMERCIAL_ACTIVITY_RECEIPT_MISSING');
   if(entry.verification)return c;
   const result=await adapter.verify(db,{workspace:this.workspace,receipt:entry.receipt});entry.verification=result;c.version++;
   c.handoffReason=result.status==='EVIDENCE_READY_FOR_BO'?'Commercial evidence verified; BO claim validation required.':result.status==='WAIT_SYSTEM_CLAIM'?'Commercial evidence verified; await independent system-generated claim.':result.status==='WAIT_REPORTING'?'Commercial evidence verified; await reporting confirmation.':'Commercial activity evidence mismatch; supervisor review required.';
   model.event(c,'Independent commercial evidence read-back',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_commercial_activity_verify',status:result.status,at:result.at,details:result}});
   await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
   await this.ledger._event(db,caseId,'LIFECYCLE_COMMERCIAL_ACTIVITY_VERIFIED',actor,caseId+':BO:ACTIVITY:VERIFY:'+entry.receipt.id,{verificationId:result.id,status:result.status,version:c.version,simulation:true});
   return c;
  });
 }
 async actBoClaim({caseId,expectedVersion,key,action},actor,{automated=false}={}){
  if(!operationalCase.enabled(this.env)||this.env.VD_BO_COMMERCIAL_ACTIVITY_ENABLED!=='true'||this.env.VD_BO_CLAIM_ENABLED!=='true')throw Error('BO_CLAIM_ENGINE_DISABLED');
  if(automated||Object.keys(action).length!==1)throw Error('BO_CLAIM_EXPLICIT_OPERATOR_REQUIRED');
  const adapter=require('./bo-claim-admission');
  const lock=async db=>{
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:CLAIM_REGISTRY:'+this.workspace]);
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:LIFECYCLE:'+this.workspace+':'+caseId]);
  };
  const read=async db=>{const r=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);const state=r.rows[0]?.state,c=state?.lifecycle,o=c?.operational;if(!o?.commercialActivity?.verification?.verified||!o.execution?.actionId)throw Error('BO_COMMERCIAL_EVIDENCE_REQUIRED');return {state,c,o};};
  const save=async(db,state,c)=>db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
  const first=await this.ledger._tx(async db=>{
   await lock(db);const {state,c,o}=await read(db);
   if(action.type==='SUBMIT'&&o.boClaim?.receipt)return c;
   if(c.stage!==1||c.paused||c.pendingChange||c.version!==expectedVersion)throw Error('STALE_OR_HELD_BO_CASE');
   const args={workspace:this.workspace,caseId,actionId:o.execution.actionId,mode:this.env.VD_FO_OPERATIONAL_MODE,receipt:o.commercialActivity.receipt,actor};
   if(action.type==='BO_VALIDATE_CLAIM'){
    if(o.boClaim)throw Error('BO_CLAIM_ALREADY_EXECUTED');
    let result;try{result=await adapter.prepareConnected(db,args);}catch(e){if(!/^BO_|^ACTIVITY_|^DEMO_|^TEST_WORKSPACE_REQUIRED|^INVALID_OPERATION_MODE/.test(e.message))throw e;result={status:'HELD',code:e.message,canCreateClaim:false};}
    o.boAdmission=result;c.version++;c.reviewed=false;
    c.handoffReason=result.status==='READY_FOR_BO_SUBMIT'?'Eligible claim independently prepared; authorized finance review and Submit required.':result.status==='EXISTING_SYSTEM_CLAIM_VERIFIED'?'Existing system claim verified; no duplicate claim creation permitted.':result.code||result.status;
    model.event(c,'Back Office independent claim admission',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_claim_admission',status:result.status,at:new Date().toISOString(),details:result}});
    if(result.status==='EXISTING_SYSTEM_CLAIM_VERIFIED'){
     c.snapshots=c.snapshots||{};c.snapshots[1]=Object.fromEntries(Object.entries(clone(c)).filter(([k])=>!['history','snapshots','viewStage'].includes(k)));
     c.stage=2;c.queue='Collection';c.control='HUMAN';c.reviewed=false;
     model.event(c,'Handoff to Collection','Verified existing system claim; retrieve independent payment evidence.',actor);
    }
    await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_ADMISSION',actor,caseId+':BO:ADMISSION:'+key,{status:result.status,digest:result.digest||null,version:c.version,simulation:true});
    return c;
   }
   const receipt=await adapter.createClaim(db,args,o.boAdmission);
   o.boClaim={receipt,verification:null};c.version++;c.reviewed=false;c.handoffReason='Fictional BO claim committed; independent read-back required.';
   model.event(c,'BO claim committed',receipt.reference,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_claim_action',status:receipt.status,at:receipt.at,details:receipt}});
   await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_CLAIM',actor,caseId+':BO:CLAIM:'+receipt.claimId,{claimId:receipt.claimId,digest:receipt.preparationDigest,version:c.version,simulation:true});return c;
  });
  if(action.type!=='SUBMIT'||first.operational.boClaim?.verification)return first;
  return this.ledger._tx(async db=>{
   await lock(db);const {state,c,o}=await read(db);
   if(!o.boClaim?.receipt)throw Error('BO_CLAIM_RECEIPT_MISSING');
   if(o.boClaim.verification)return c;
   let v;try{v=await adapter.verifyClaim(db,{workspace:this.workspace,caseId,receipt:o.boClaim.receipt});}catch(e){if(!/^BO_/.test(e.message))throw e;v={status:'FAIL',verified:false,code:e.message,claimId:o.boClaim.receipt.claimId,canPost:false,at:new Date().toISOString()};}
   o.boClaim.verification=v;c.version++;
   c.handoffReason=v.verified?'BO claim verified; collection and payment reconciliation required.':'BO claim read-back failed; supervisor review required.';
   model.event(c,'Independent BO claim read-back',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_claim_verify',status:v.status,at:v.at,details:v}});
   if(v.verified){
    c.snapshots=c.snapshots||{};c.snapshots[1]=Object.fromEntries(Object.entries(clone(c)).filter(([k])=>!['history','snapshots','viewStage'].includes(k)));
    c.stage=2;c.queue='Collection';c.control='HUMAN';c.reviewed=false;
    model.event(c,'Handoff to Collection','Verified BO claim; independent vendor payment evidence required.',actor);
   }
   await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_CLAIM_VERIFIED',actor,caseId+':BO:CLAIM:VERIFY:'+v.claimId,{claimId:v.claimId,status:v.status,version:c.version,simulation:true});return c;
  });
 }
 async admitBoSource({kind,sourceId,expectedVersion=null},actor){
  if(!operationalCase.enabled(this.env)||this.env.VD_BO_DIRECT_ENTRY_ENABLED!=='true'||!text(actor))throw Error('BO_DIRECT_ENTRY_DISABLED');
  if(!['CLAIM','CREDIT'].includes(kind)||!text(sourceId,160))throw Error('BO_DIRECT_SOURCE_INVALID');
  const adapter=require('./bo-direct-entry'),caseId=adapter.caseKey(this.workspace,kind,sourceId);
  return this.ledger._tx(async db=>{
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:CLAIM_REGISTRY:'+this.workspace]);
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:LIFECYCLE:'+this.workspace+':'+caseId]);
   const q=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);const old=q.rows[0]?.state,c0=old?.lifecycle;
   if(c0&&(expectedVersion===null||c0.stage!==1))return c0;
   if(c0&&c0.version!==expectedVersion)throw Error('STALE_LIFECYCLE_VERSION');
   if(!c0&&expectedVersion!==null)throw Error('BO_DIRECT_CASE_MISSING');
   const a=await adapter.resolve(db,{workspace:this.workspace,kind,sourceId,mode:this.env.VD_FO_OPERATIONAL_MODE,caseId});
   if(kind==='CLAIM'&&a.code==='BO_DIRECT_CLAIM_NOT_FOUND')throw Error(a.code);
   if(a.code==='BO_DIRECT_CLAIM_OWNED'&&kind==='CLAIM')throw Error(a.code);
   const h=a.claim?.claim,k=a.credit?.credit,vendor=a.vendorName||a.claim?.vendorId||k?.vendor_id||'Registered BO source';
   const c=c0||operationalCase.makeCase({caseId,messageId:'REGISTERED-'+caseId,source:{sender:'Registered fictional database',subject:'Independent BO source',body:''},prepared:{status:'BO_DIRECT_ENTRY',reference:{}},actor});
   c.origin='REGISTERED_BO_SOURCE';c.scenario='BO_DIRECT';c.name='Independent '+kind.toLowerCase()+' admission';c.sourceEmail=null;c.messages=[];c.attachments=[];c.requiresExtraction=false;c.vendor=vendor;c.vendorCode=a.claim?.vendorId||a.specialClaim?.vendorId||k?.vendor_id||'UNRESOLVED';c.currency=h?.currency||a.specialClaim?.currency||k?.currency||'';c.program=h?.programme_id||a.specialClaim?.claim.programme_id||'Pending claim';c.control='HUMAN';c.stage=h?2:1;c.queue=h?'Collection':'Back Office';c.handoffReason=a.code||a.status;c.version=(c0?.version??-1)+1;
   c.operational.directEntry={kind,sourceId,policyRevision:a.policyRevision??null,reportingRequired:a.reportingRequired??null};c.operational.boAdmission=a;
   if(!c0)await db.query('INSERT INTO vd_cases(workspace_id,case_id,vendor,vendor_key,first_subject) VALUES($1,$2,$3,$4,$5)',[this.workspace,caseId,c.vendor,c.vendorCode,c.name]);
   if(h){const owned=await db.query('UPDATE vd_ops.bo_claim SET case_id=$3 WHERE workspace_id=$1 AND claim_id=$2 AND (case_id IS NULL OR case_id=$3) RETURNING claim_id',[this.workspace,h.claim_id,caseId]);if(owned.rows.length!==1)throw Error('BO_DIRECT_CLAIM_OWNED');}
   model.event(c,'Independent BO admission',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_direct_entry',status:a.status,at:new Date().toISOString(),details:a}});
   const state={...(old||{tasks:[]}),lifecycle:c};
   if(c0)await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
   else await db.query('INSERT INTO vd_task_snapshots(workspace_id,case_id,state,version) VALUES($1,$2,$3::jsonb,0)',[this.workspace,caseId,JSON.stringify(state)]);
   await this.ledger._event(db,caseId,'LIFECYCLE_BO_DIRECT_ADMISSION',actor,caseId+':BO:DIRECT:'+c.version,{status:a.status,kind,sourceId,simulation:true});return c;
  });
 }
 async actBoMatch({caseId,expectedVersion,key,action},actor,{automated=false}={}){
  if(!operationalCase.enabled(this.env)||this.env.VD_BO_CLAIM_ENABLED!=='true'||this.env.VD_BO_PAYMENT_MATCH_ENABLED!=='true')throw Error('BO_PAYMENT_MATCH_DISABLED');
  if(automated||Object.keys(action).length!==1)throw Error('BO_MATCH_EXPLICIT_OPERATOR_REQUIRED');
  const adapter=require('./bo-payment-matching'),fo=require('./fo-operational-actions');
  const lock=async db=>{await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:CLAIM_REGISTRY:'+this.workspace]);await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:LIFECYCLE:'+this.workspace+':'+caseId]);};
  const read=async db=>{
   const r=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);const state=r.rows[0]?.state,c=state?.lifecycle,o=c?.operational;
   if(!o||c.stage!==2||c.paused||c.pendingChange)throw Error('BO_MATCH_CASE_NOT_READY');
   const connected=o.boClaim?.verification?.verified?{claimId:o.boClaim.receipt.claimId,reportingRequired:o.boClaim.receipt.reportingRequired}:['EXISTING_SYSTEM_CLAIM_VERIFIED','EXISTING_REGISTERED_CLAIM_VERIFIED'].includes(o.boAdmission?.status)?{claimId:o.boAdmission.claim.claim.claim_id,reportingRequired:o.directEntry?.reportingRequired??o.commercialActivity?.receipt.reportingRequired}:null;
   if(!connected)throw Error('BO_VERIFIED_CLAIM_REQUIRED');
   const p=o.directEntry?await db.query("SELECT p.config,p.status FROM vd_ops.bo_claim c JOIN vd_ops.programme_policy p USING(workspace_id,programme_id) WHERE c.workspace_id=$1 AND c.claim_id=$2 AND p.revision=$3 AND p.status='APPROVED_DEMO'",[this.workspace,connected.claimId,o.directEntry.policyRevision]):await db.query("SELECT p.config,p.status FROM vd_ops.bo_claim c JOIN vd_ops.operational_request r ON (r.workspace_id,r.request_id)=(c.workspace_id,$3) JOIN vd_ops.programme_policy p ON (p.workspace_id,p.programme_id,p.revision)=(r.workspace_id,r.programme_id,r.policy_revision) WHERE c.workspace_id=$1 AND c.claim_id=$2 AND c.programme_id=r.programme_id",[this.workspace,connected.claimId,o.commercialActivity.receipt.requestId]);
   if(p.rows.length!==1||p.rows[0].status!=='APPROVED_DEMO'||p.rows[0].config.bo_payment_policy?.enabled!==true)throw Error('BO_PAYMENT_POLICY_NOT_REGISTERED');
   fo.permitMode(p.rows[0].config,this.env.VD_FO_OPERATIONAL_MODE);
   return {state,c,o,args:{workspace:this.workspace,caseId,actor,...connected,routePolicy:p.rows[0].config.bo_special_claim_policy||null}};
  };
  const save=async(db,state,c)=>db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
  const first=await this.ledger._tx(async db=>{
   await lock(db);const {state,c,o,args}=await read(db);
   if(action.type==='BO_MATCH_SUBMIT'&&o.boMatch?.receipt)return c;
   if(c.version!==expectedVersion)throw Error('STALE_LIFECYCLE_VERSION');
   if(action.type==='BO_MATCH_PREPARE'){
    if(o.boMatch)throw Error('BO_MATCH_ALREADY_EXECUTED');
    const plan=await adapter.prepare(db,args);o.boPayment=plan;c.version++;c.handoffReason=plan.status;
    model.event(c,'Independent payment reconciliation',plan.status,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_payment_matching',status:plan.status,at:new Date().toISOString(),details:plan}});
    await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_MATCH_PREPARED',actor,caseId+':BO:MATCH:PREPARE:'+key,{status:plan.status,digest:plan.digest||null,version:c.version,simulation:true});return c;
   }
   const receipt=await adapter.commit(db,args,o.boPayment);o.boMatch={receipt,verification:null};c.version++;
   c.handoffReason='Simulated matching committed; independent verification pending.';
   model.event(c,'Reviewed fictional fund matching',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_match_action',status:receipt.status,at:receipt.at,details:receipt}});
   await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_MATCH_COMMITTED',actor,caseId+':BO:MATCH:'+receipt.id,{receiptId:receipt.id,version:c.version,simulation:true});return c;
  });
  if(action.type!=='BO_MATCH_SUBMIT'||first.operational.boMatch?.verification)return first;
  return this.ledger._tx(async db=>{
   await lock(db);const {state,c,o,args}=await read(db);if(o.boMatch.verification)return c;
   const v=await adapter.verify(db,{...args,receipt:o.boMatch.receipt});o.boMatch.verification=v;c.version++;
   c.handoffReason=v.residualMinor>0?'Simulated payment matched; residual requires separate recovery eligibility review.':'Simulated payment matched; AP posting remains separately controlled.';
   model.event(c,'Independent simulated matching read-back',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_match_verify',status:v.status,at:v.at,details:v}});
   await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_MATCH_VERIFIED',actor,caseId+':BO:MATCH:VERIFY:'+v.id,{receiptId:v.id,status:v.status,version:c.version,simulation:true});return c;
  });
 }
 async actBoSettlement({caseId,expectedVersion,key,action},actor,{automated=false}={}){
  if(!operationalCase.enabled(this.env)||this.env.VD_BO_PAYMENT_MATCH_ENABLED!=='true'||this.env.VD_BO_SETTLEMENT_ENABLED!=='true')throw Error('BO_SETTLEMENT_DISABLED');
  if(automated||Object.keys(action).length!==1)throw Error('BO_SETTLEMENT_EXPLICIT_REVIEW_REQUIRED');
  const adapter=require('./bo-settlement'),fo=require('./fo-operational-actions');
  const lock=async db=>{await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:CLAIM_REGISTRY:'+this.workspace]);await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:LIFECYCLE:'+this.workspace+':'+caseId]);};
  const read=async db=>{
   const r=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);const state=r.rows[0]?.state,c=state?.lifecycle,o=c?.operational;
   if(!o||![2,3,4].includes(c.stage)||c.paused||c.pendingChange||!o.boMatch?.verification?.verified)throw Error('BO_SETTLEMENT_CASE_NOT_READY');
   const claimId=o.boMatch.receipt.claimId,reportingRequired=o.boMatch.receipt.reportingRequired;
   const p=o.directEntry?await db.query("SELECT p.config,p.status FROM vd_ops.bo_claim c JOIN vd_ops.programme_policy p USING(workspace_id,programme_id) WHERE c.workspace_id=$1 AND c.claim_id=$2 AND p.revision=$3 AND p.status='APPROVED_DEMO'",[this.workspace,claimId,o.directEntry.policyRevision]):await db.query("SELECT p.config,p.status FROM vd_ops.bo_claim c JOIN vd_ops.operational_request r ON (r.workspace_id,r.request_id)=(c.workspace_id,$3) JOIN vd_ops.programme_policy p ON (p.workspace_id,p.programme_id,p.revision)=(r.workspace_id,r.programme_id,r.policy_revision) WHERE c.workspace_id=$1 AND c.claim_id=$2 AND c.programme_id=r.programme_id",[this.workspace,claimId,o.commercialActivity.receipt.requestId]);
   if(p.rows.length!==1||p.rows[0].status!=='APPROVED_DEMO'||p.rows[0].config.bo_settlement_policy?.enabled!==true)throw Error('BO_SETTLEMENT_POLICY_NOT_REGISTERED');
   fo.permitMode(p.rows[0].config,this.env.VD_FO_OPERATIONAL_MODE);
   return {state,c,o,args:{workspace:this.workspace,caseId,actor,claimId,reportingRequired,match:o.boMatch,policy:p.rows[0].config.bo_settlement_policy,routePolicy:p.rows[0].config.bo_special_claim_policy||null}};
  };
  const save=async(db,state,c)=>db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
  const first=await this.ledger._tx(async db=>{
   await lock(db);const {state,c,o,args}=await read(db);
   if(action.type==='BO_SETTLEMENT_SUBMIT'&&o.boSettlement?.receipt)return c;
   if(action.type==='BO_CLOSE_SIMULATED'&&o.boSettlement?.closure)return c;
   if(c.version!==expectedVersion)throw Error('STALE_LIFECYCLE_VERSION');
   if(action.type==='BO_CLOSE_SIMULATED'){
    if(c.stage!==3)throw Error('BO_AP_VERIFICATION_REQUIRED');
    const z=await adapter.close(db,args,o.boSettlement?.receipt,o.boSettlement?.verification);
    o.boSettlement.closure=z;c.snapshots=c.snapshots||{};c.snapshots[3]=Object.fromEntries(Object.entries(clone(c)).filter(([k])=>!['history','snapshots','viewStage'].includes(k)));
    c.stage=4;c.queue='Closed';c.version++;c.handoffReason='Fictional settlement closed after independent simulated AP read-back.';c.posted=true;
    model.event(c,'Verified simulated closure',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_close',status:z.status,at:z.at,details:z}});
    await db.query("UPDATE vd_cases SET status='CLOSED',updated_at=now() WHERE workspace_id=$1 AND case_id=$2",[this.workspace,caseId]);await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_CLOSED',actor,caseId+':BO:CLOSE:'+z.apReceipt,{claimId:z.claimId,status:z.status,version:c.version,simulation:true});return c;
   }
   if(c.stage===4)throw Error('BO_SETTLEMENT_CASE_CLOSED');
   if(action.type==='BO_SETTLEMENT_PREPARE'){
    if(o.boSettlement)throw Error('BO_SETTLEMENT_ALREADY_EXECUTED');
    const plan=await adapter.prepare(db,args);o.boSettlementPlan=plan;c.version++;c.handoffReason=plan.status;
    if(plan.status==='READY_FOR_SIMULATED_AP'&&c.stage===2){c.snapshots=c.snapshots||{};c.snapshots[2]=Object.fromEntries(Object.entries(clone(c)).filter(([k])=>!['history','snapshots','viewStage'].includes(k)));c.stage=3;c.queue='AP Posting';}
    if(['READY_FOR_DISPUTE_REVIEW','READY_FOR_RTV_INVOICE_REQUEST'].includes(plan.status))c.queue='Disputes';
    model.event(c,'Independent settlement eligibility',plan.status,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_settlement_prepare',status:plan.status,at:new Date().toISOString(),details:plan}});
    await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_SETTLEMENT_PREPARED',actor,caseId+':BO:SETTLEMENT:PREPARE:'+key,{status:plan.status,digest:plan.digest||null,version:c.version,simulation:true});return c;
   }
   const receipt=await adapter.commit(db,args,o.boSettlementPlan);o.boSettlement={receipt,verification:null};c.version++;c.handoffReason='Fictional settlement action committed; separate verification required.';
   model.event(c,'Reviewed fictional settlement action',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_settlement_action',status:receipt.status,at:receipt.at,details:receipt}});
   await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_SETTLEMENT_COMMITTED',actor,caseId+':BO:SETTLEMENT:'+receipt.id,{receiptId:receipt.id,version:c.version,simulation:true});return c;
  });
  if(action.type!=='BO_SETTLEMENT_SUBMIT'||first.operational.boSettlement?.verification)return first;
  return this.ledger._tx(async db=>{
   await lock(db);const {state,c,o,args}=await read(db);if(o.boSettlement.verification)return c;
   const v=await adapter.verify(db,args,o.boSettlement.receipt);o.boSettlement.verification=v;c.version++;
   if(v.status==='VERIFIED_SIMULATED_AP'){c.queue='Reconciliation';c.posted=true;c.handoffReason='Simulated AP acknowledgement verified; separate closure review required.';}
   else{c.queue='Disputes';c.handoffReason=v.status==='VERIFIED_RTV_INVOICE_REQUEST_DRAFT'?'Verified RTV invoice request draft; await independent issued invoice evidence.':'Verified dispute draft only; await independently recorded vendor response. No external send.';}
   model.event(c,'Independent settlement read-back',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_settlement_verify',status:v.status,at:v.at,details:v}});
   await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_SETTLEMENT_VERIFIED',actor,caseId+':BO:SETTLEMENT:VERIFY:'+v.id,{receiptId:v.id,status:v.status,version:c.version,simulation:true});return c;
  });
 }
 async actBoRecovery({caseId,expectedVersion,key,action},actor,{automated=false}={}){
  if(!operationalCase.enabled(this.env)||this.env.VD_BO_SETTLEMENT_ENABLED!=='true'||this.env.VD_BO_RECOVERY_RESPONSE_ENABLED!=='true')throw Error('BO_RECOVERY_RESPONSE_DISABLED');
  if(automated||Object.keys(action).length!==1)throw Error('BO_RECOVERY_EXPLICIT_REVIEW_REQUIRED');
  const adapter=require('./bo-recovery-response'),fo=require('./fo-operational-actions');
  const lock=async db=>{await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:CLAIM_REGISTRY:'+this.workspace]);await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:LIFECYCLE:'+this.workspace+':'+caseId]);};
  const read=async db=>{
   const r=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);const state=r.rows[0]?.state,c=state?.lifecycle,o=c?.operational;
   if(action.type==='BO_RECOVERY_MATCH_SUBMIT'&&o?.boRecoveryFunds?.verification)return {state,c,o,args:null};
   if(!o||c.stage!==2||c.queue!=='Disputes'||c.paused||c.pendingChange||!o.boSettlement?.verification?.verified)throw Error('BO_RECOVERY_CASE_NOT_READY');
   const claimId=o.boSettlement.receipt.claimId,reportingRequired=o.boMatch.receipt.reportingRequired;
   const p=o.directEntry?await db.query("SELECT p.config,p.status FROM vd_ops.bo_claim c JOIN vd_ops.programme_policy p USING(workspace_id,programme_id) WHERE c.workspace_id=$1 AND c.claim_id=$2 AND p.revision=$3 AND p.status='APPROVED_DEMO'",[this.workspace,claimId,o.directEntry.policyRevision]):await db.query("SELECT p.config,p.status FROM vd_ops.bo_claim c JOIN vd_ops.operational_request r ON (r.workspace_id,r.request_id)=(c.workspace_id,$3) JOIN vd_ops.programme_policy p ON (p.workspace_id,p.programme_id,p.revision)=(r.workspace_id,r.programme_id,r.policy_revision) WHERE c.workspace_id=$1 AND c.claim_id=$2 AND c.programme_id=r.programme_id",[this.workspace,claimId,o.commercialActivity.receipt.requestId]);
   if(p.rows.length!==1||p.rows[0].status!=='APPROVED_DEMO'||p.rows[0].config.bo_settlement_policy?.enabled!==true)throw Error('BO_RECOVERY_POLICY_NOT_REGISTERED');
   fo.permitMode(p.rows[0].config,this.env.VD_FO_OPERATIONAL_MODE);
   return {state,c,o,args:{workspace:this.workspace,caseId,actor,claimId,reportingRequired,match:o.boMatch,recovery:o.boSettlement,recoveryResponse:o.boRecoveryResponse,policy:p.rows[0].config.bo_settlement_policy,routePolicy:p.rows[0].config.bo_special_claim_policy||null}};
  };
  const save=async(db,state,c)=>db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
  const first=await this.ledger._tx(async db=>{
   await lock(db);const {state,c,o,args}=await read(db);
   if(action.type==='BO_RECOVERY_ACK'&&o.boRecoveryResponse?.receipt)return c;
   if(action.type==='BO_RECOVERY_MATCH_SUBMIT'&&o.boRecoveryFunds?.receipt)return c;
   if(c.version!==expectedVersion)throw Error('STALE_LIFECYCLE_VERSION');
   if(action.type==='BO_RECOVERY_FUNDS'){
    if(o.boRecoveryFunds?.receipt)throw Error('BO_RECOVERY_MATCH_ALREADY_EXECUTED');
    const plan=await adapter.prepareFunds(db,args);o.boRecoveryFundsPlan=plan;c.version++;c.handoffReason=plan.status;
    model.event(c,'Independent recovery funds reconciliation',plan.status,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_recovery_funds',status:plan.status,at:new Date().toISOString(),details:plan}});
    await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_RECOVERY_FUNDS_PREPARED',actor,caseId+':BO:RECOVERY:FUNDS:'+key,{status:plan.status,version:c.version,simulation:true});return c;
   }
   if(action.type==='BO_RECOVERY_MATCH_SUBMIT'){
    const receipt=await adapter.commitFunds(db,args,o.boRecoveryFundsPlan);o.boRecoveryFunds={receipt,verification:null};c.version++;c.handoffReason='Supplementary matching committed; independent read-back required.';
    model.event(c,'Reviewed recovery fund matching',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_recovery_match',status:receipt.status,at:receipt.at,details:receipt}});
    await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_RECOVERY_FUNDS_COMMITTED',actor,caseId+':BO:RECOVERY:FUNDS:'+receipt.id,{receiptId:receipt.id,version:c.version,simulation:true});return c;
   }
   if(action.type==='BO_RECOVERY_REFRESH'){
    if(o.boRecoveryResponse?.receipt)throw Error('BO_RECOVERY_RESPONSE_ALREADY_APPLIED');
    const plan=await adapter.prepare(db,args);o.boRecoveryPlan=plan;c.version++;c.handoffReason=plan.status;
    model.event(c,'Independent recovery response evidence',plan.status,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_recovery_response',status:plan.status,at:new Date().toISOString(),details:plan}});
    await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_RECOVERY_PREPARED',actor,caseId+':BO:RECOVERY:PREPARE:'+key,{status:plan.status,version:c.version,simulation:true});return c;
   }
   const receipt=await adapter.commit(db,args,o.boRecoveryPlan);o.boRecoveryResponse={receipt,verification:null};c.version++;c.handoffReason='Recovery response committed; independent verification pending.';
   model.event(c,'Reviewed recovery response acknowledgement',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_recovery_ack',status:receipt.status,at:receipt.at,details:receipt}});
   await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_RECOVERY_COMMITTED',actor,caseId+':BO:RECOVERY:'+receipt.id,{receiptId:receipt.id,version:c.version,simulation:true});return c;
  });
  if(action.type==='BO_RECOVERY_MATCH_SUBMIT'){
   if(first.operational.boRecoveryFunds?.verification)return first;
   return this.ledger._tx(async db=>{
    await lock(db);const {state,c,o,args}=await read(db);if(o.boRecoveryFunds.verification)return c;
    const v=await adapter.verifyFunds(db,args,o.boRecoveryFunds.receipt);o.boRecoveryFunds.verification=v;
    o.boMatchHistory=[...(o.boMatchHistory||[]),o.boMatch];o.boSettlementHistory=[...(o.boSettlementHistory||[]),o.boSettlement];
    o.boMatch=v.aggregate;delete o.boSettlement;delete o.boSettlementPlan;c.queue='Collection';c.stage=2;c.version++;c.handoffReason='Recovered funds independently matched; validate final settlement.';
    model.event(c,'Independent recovery matching read-back',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_recovery_match_verify',status:v.status,at:v.at,details:v}});
    await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_RECOVERY_FUNDS_VERIFIED',actor,caseId+':BO:RECOVERY:FUNDS:VERIFY:'+v.id,{receiptId:v.id,status:v.status,version:c.version,simulation:true});return c;
   });
  }
  if(action.type!=='BO_RECOVERY_ACK'||first.operational.boRecoveryResponse?.verification)return first;
  return this.ledger._tx(async db=>{
   await lock(db);const {state,c,o,args}=await read(db);if(o.boRecoveryResponse.verification)return c;
   const v=await adapter.verify(db,args,o.boRecoveryResponse.receipt);o.boRecoveryResponse.verification=v;c.version++;c.handoffReason=v.status==='VERIFIED_ISSUED_INVOICE_RECLAIM_CLOSED'?'Issued invoice independently verified; reclaim closed, financial claim still awaits funds.':'Vendor acceptance independently verified; actual received funds still required.';
   model.event(c,'Independent recovery response read-back',c.handoffReason,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_recovery_verify',status:v.status,at:v.at,details:v}});
   await save(db,state,c);await this.ledger._event(db,caseId,'LIFECYCLE_BO_RECOVERY_VERIFIED',actor,caseId+':BO:RECOVERY:VERIFY:'+v.id,{receiptId:v.id,status:v.status,version:c.version,simulation:true});return c;
  });
 }
 async simulateVendorResponse({caseId,expectedVersion,key,action},actor,{automated=false}={}){
  // Fictional vendor side only. Records vendor evidence; never allocates, approves, resolves or closes.
  if(!operationalCase.enabled(this.env)||this.env.VD_BO_CLAIM_ENABLED!=='true'||this.env.VD_BO_VENDOR_RESPONSE_ENABLED!=='true')throw Error('VENDOR_RESPONSE_SIMULATOR_DISABLED');
  const adapter=require('./bo-vendor-response'),fo=require('./fo-operational-actions');
  if(automated||Object.keys(action).some(k=>!['type','scenario','seed'].includes(k))||!adapter.SCENARIOS.includes(action.scenario)||action.seed!==undefined&&!text(action.seed,120))throw Error('VENDOR_RESPONSE_EXPLICIT_OPERATOR_REQUIRED');
  const lock=async db=>{await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:CLAIM_REGISTRY:'+this.workspace]);await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:LIFECYCLE:'+this.workspace+':'+caseId]);};
  const save=async(db,state)=>db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
  return this.ledger._tx(async db=>{
   await lock(db);
   const r=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);const state=r.rows[0]?.state,c=state?.lifecycle,o=c?.operational;
   if(!o)throw Error('LIFECYCLE_OPERATIONAL_CASE_REQUIRED');
   const done=(o.vendorResponses||[]).find(x=>x.key===key);
   if(done){if(done.scenario!==action.scenario)throw Error('VENDOR_RESPONSE_KEY_REUSED');return c;}
   if(c.version!==expectedVersion)throw Error('STALE_LIFECYCLE_VERSION');
   if(c.stage!==2||c.paused||c.pendingChange)throw Error('VENDOR_RESPONSE_CASE_NOT_IN_COLLECTION');
   const recovery=adapter.RECOVERY.includes(action.scenario);
   if(recovery&&(c.queue!=='Disputes'||!o.boSettlement?.verification?.verified))throw Error('VENDOR_RESPONSE_RECOVERY_REQUIRES_VERIFIED_DISPUTE');
   const final=action.scenario==='FINAL_REMITTANCE';
   if(final&&(c.queue!=='Collection'||!o.boMatch?.verification?.verified||!(o.boMatch.verification.residualMinor>0)||o.boSettlement))throw Error('VENDOR_RESPONSE_FINAL_REMITTANCE_REQUIRES_MATCHED_RESIDUAL');
   if(!recovery&&!final&&o.boMatch)throw Error('VENDOR_RESPONSE_AFTER_MATCH_NOT_ALLOWED');
   const connected=o.boClaim?.verification?.verified?{claimId:o.boClaim.receipt.claimId,reportingRequired:o.boClaim.receipt.reportingRequired}:['EXISTING_SYSTEM_CLAIM_VERIFIED','EXISTING_REGISTERED_CLAIM_VERIFIED'].includes(o.boAdmission?.status)?{claimId:o.boAdmission.claim.claim.claim_id,reportingRequired:o.directEntry?.reportingRequired??o.commercialActivity?.receipt.reportingRequired}:null;
   if(!connected)throw Error('BO_VERIFIED_CLAIM_REQUIRED');
   const p=o.directEntry?await db.query("SELECT p.config,p.status FROM vd_ops.bo_claim c JOIN vd_ops.programme_policy p USING(workspace_id,programme_id) WHERE c.workspace_id=$1 AND c.claim_id=$2 AND p.revision=$3 AND p.status='APPROVED_DEMO'",[this.workspace,connected.claimId,o.directEntry.policyRevision]):await db.query("SELECT p.config,p.status FROM vd_ops.bo_claim c JOIN vd_ops.operational_request r ON (r.workspace_id,r.request_id)=(c.workspace_id,$3) JOIN vd_ops.programme_policy p ON (p.workspace_id,p.programme_id,p.revision)=(r.workspace_id,r.programme_id,r.policy_revision) WHERE c.workspace_id=$1 AND c.claim_id=$2 AND c.programme_id=r.programme_id",[this.workspace,connected.claimId,o.commercialActivity.receipt.requestId]);
   if(p.rows.length!==1||p.rows[0].status!=='APPROVED_DEMO'||p.rows[0].config.bo_payment_policy?.enabled!==true)throw Error('BO_PAYMENT_POLICY_NOT_REGISTERED');
   fo.permitMode(p.rows[0].config,this.env.VD_FO_OPERATIONAL_MODE);
   let completion=null;
   if(final){
    // Read the reviewed settlement scope the vendor statement must match; nothing is committed here.
    const sp=p.rows[0].config.bo_settlement_policy;if(sp?.enabled!==true)throw Error('BO_SETTLEMENT_POLICY_NOT_REGISTERED');
    const s=await require('./bo-settlement').prepare(db,{workspace:this.workspace,caseId,actor,claimId:o.boMatch.receipt.claimId,reportingRequired:o.boMatch.receipt.reportingRequired,match:o.boMatch,policy:sp,routePolicy:p.rows[0].config.bo_special_claim_policy||null});
    if(s.status!=='WAIT_PAYMENT_COMPLETION_CONFIRMATION')throw Error('VENDOR_RESPONSE_FINAL_REMITTANCE_NOT_AWAITED');
    completion={scopeDigest:s.scopeDigest,residualMinor:s.residualMinor};
   }
   const receipt=await adapter.simulate(db,{workspace:this.workspace,...connected,routePolicy:p.rows[0].config.bo_special_claim_policy||null,scenario:action.scenario,seed:action.seed,key:caseId+':'+key,actor,completion});
   if(receipt.replay)throw Error('VENDOR_RESPONSE_ALREADY_RECORDED');
   const verification=await adapter.verify(db,{workspace:this.workspace,receipt});
   if(!verification.verified)throw Error('VENDOR_RESPONSE_READBACK_FAILED');
   o.vendorResponses=[...(o.vendorResponses||[]),{key,scenario:receipt.scenario,kind:receipt.kind,receipt,verification}];c.version++;
   const label={NORMAL:'Fictional vendor response recorded',FOLLOW_UP:'Fictional delayed vendor response released',RECOVERY_RESPONSE:'Fictional vendor answer to the dispute recorded',EXCEPTION_INPUT:'Fictional vendor exception input recorded'}[receipt.kind];
   c.handoffReason=label+' ('+receipt.scenario+'); reviewed matching, acknowledgement and closure remain separate actions.';
   model.event(c,label,receipt.scenario,actor,{execution:'FICTIONAL_OPERATIONAL_DATABASE',operationalTask:{task:'bo_vendor_response',status:verification.status,at:verification.at,details:receipt}});
   await save(db,state);
   await this.ledger._event(db,caseId,'LIFECYCLE_VENDOR_RESPONSE_SIMULATED',actor,caseId+':BO:VENDOR_RESPONSE:'+receipt.id,{receiptId:receipt.id,scenario:receipt.scenario,kind:receipt.kind,responseMinor:receipt.responseMinor??null,version:c.version,simulation:true});
   return c;
  });
 }
 /** Plays the reply of the person or company the case waits on. The rules choose what they say; the AI may word it,
  * and its wording is used only if it carries every reference and amount the rules will record. Otherwise a template is used. */
 async simulateReply(caseId,kind,actor){
  const P=require('./lifecycle-autopilot'),c=await this.get(String(caseId||''));if(!c)throw Error('LIFECYCLE_CASE_NOT_FOUND');
  const waits=P.simWaits(c);if(!waits.length)throw Error('LIFECYCLE_NOTHING_TO_REPLY');
  const plan=P.simPlan(c,waits.some(w=>w.kind===kind)?kind:waits[0].kind),facts=P.simFacts(c,plan);
  let mail=null,writtenBy='Template (rules)',aiNote=null;
  if(this.env.AI_ENABLED==='true'){
   try{const out=await extraction.callModel({prompt:P.SIM_PROMPT,body:P.simPromptBody(c,plan,facts)},{env:this.env});const cand={subject:String(out.raw?.subject||'').slice(0,200),body:String(out.raw?.body||'').slice(0,2500)};aiNote=P.simCheck(plan,facts,cand);if(!aiNote){mail=cand;writtenBy='AI agent · '+out.model;}}
   catch(e){aiNote=String(e.message||'AI call failed').slice(0,120);}
  }else aiNote='AI is switched off';
  const fallback=P.simTemplate(c,plan,facts);if(!mail)mail=fallback;else mail.from=fallback.from;mail.writtenBy=writtenBy;
  if(plan.kind==='clarification'&&plan.email){
   const from=/^[^\s@<>"]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}$/.test(String(c.sourceEmail?.senderAddress||c.sourceEmail?.sender||''))?String(c.sourceEmail.senderAddress||c.sourceEmail.sender):'pm-gtm@example.test';
   const received=await require('./lifecycle-demo-inbox').receive(this.ledger,{from,subject:mail.subject,body:mail.body,replyTo:c.id,run:c.autopilot?.stepMode?'step':'auto'},this.env);
   return {mail:{...mail,from},plan:{kind:plan.kind,outcome:plan.outcome||null,unanswered:plan.unanswered||[]},aiNote,received:{status:received.lifecycle?.status||null},case:await this.get(c.id)};
  }
  const result=await this.act({caseId:c.id,expectedVersion:c.version,key:'sim-'+crypto.randomUUID(),action:{type:'SIMULATE_REPLY',kind:plan.kind,outcome:plan.outcome,mail}},actor);
  return {mail,plan:{kind:plan.kind,outcome:plan.outcome||null},aiNote,case:result};
 }
 /** Back Office step 5: after the debit is issued, the debit note goes out once through the connected Gmail.
  *  Demo and library cases go to the demo mailbox standing in for the vendor; a real Gmail-intake case goes back
  *  to its authorized sender. If Gmail is off or the send fails, the simulated send stands and the case says so. */
 async act(args,actor,opts={}){
  const c=await this._act(args,actor,opts);
  const issueActs=['AUTOPILOT','AUTOPILOT_BY_HAND','SUBMIT','RUN_NEXT','HAND_STEP','MANUAL_STEP'];
  const justIssued=c&&!c.idempotent&&c.outputIssued&&!c.debitNoteDelivery&&issueActs.includes(args?.action?.type)&&(c.history||[]).slice(-12).some(h=>/^Debit issued/.test(h.title||'')&&Date.now()-Date.parse(h.at||0)<120000);
  if(!justIssued)return c;
  try{return (await this.sendDebitNote(c.id,actor))||c;}catch{return c;}
 }
 async sendDebitNote(caseId,actor,{gmail=this.gmail||require('./gmail-oauth')}={}){
  const c=await this.get(caseId);if(!c||c.debitNoteDelivery||!c.outputIssued)return c;
  const m=c.debitNoteEmail||model.debitNoteEmail(c),mailbox=String(this.env.GMAIL_ALLOWED_MAILBOX||'').toLowerCase();
  const demo=require('./lifecycle-demo-inbox').isDemoMessage(c.sourceEmail?.messageId);
  const sender=String(c.sourceEmail?.senderAddress||c.sourceEmail?.sender||'').match(/[^\s<>"]+@[^\s<>"]+/)?.[0]||'';
  const realIntake=!demo&&c.origin==='EMAIL'&&sender&&intake.authorized(sender,c,this.env);
  const recipient=realIntake?sender:mailbox;
  const subject=String(m.subject||('Vendor debit note '+c.debit)).replace(/[\r\n]+/g,' ').slice(0,280);
  const body=('[Demo] This debit note was sent to '+recipient+' standing in for '+c.vendor+'.\n\n'+String(m.body||'')).slice(0,11000);
  const approvalId='dn-'+hash([c.id,(c.debitNotes||[]).map(d=>d.id),'debit-note']).slice(0,48);
  let delivery;
  const fallback=why=>({channel:'SIMULATED',recipient:m.to||recipient||'demo vendor address',subject,gmailMessageId:null,note:why,at:new Date().toISOString()});
  if(this.env.GMAIL_OUTBOUND_ENABLED!=='true'||!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(mailbox))delivery=fallback('Gmail sending is not switched on, so the send was simulated.');
  else{
   try{
    const prior=await this.pool.query('SELECT status,gmail_message_id FROM vd_gmail_outbox WHERE workspace_id=$1 AND approval_id=$2',[this.workspace,approvalId]);let status=prior.rows[0]?.status;
    if(status==='SENT')delivery={channel:'GMAIL',recipient,subject,gmailMessageId:prior.rows[0].gmail_message_id,note:'Sent through Gmail earlier; not sent again.',at:new Date().toISOString()};
    else if(['FAILED','SENDING'].includes(status))delivery=fallback('An earlier Gmail send has an unknown outcome, so it was not sent again. Simulated send recorded.');
    else{
     if(!status){await gmail.prepareReply({mailbox,recipient,subject,body,caseId:c.id,approvalId},this.env);status='PENDING_APPROVAL';}
     if(status==='PENDING_APPROVAL'){await gmail.approveReply({approvalId,reviewer:'Back Office debit approval',rationale:'Debit approved at Back Office step 4; demo send of the debit note'},this.env);}
     const r=await gmail.sendApproved({approvalId,approvalRationale:'Debit approved at Back Office step 4',approver:String(actor||'Email agent').slice(0,100),expectedMailbox:mailbox},this.env);
     delivery={channel:'GMAIL',recipient,subject,gmailMessageId:r.gmailMessageId,note:'Sent through the connected Gmail'+(realIntake?' as a reply to the requester.':' to the demo mailbox standing in for the vendor.'),at:new Date().toISOString()};
    }
   }catch(e){delivery=fallback('Gmail send did not go through ('+String(e.message||'error').slice(0,60)+'), so the send was simulated.');}
  }
  return this.ledger._tx(async db=>{
   const r=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,c.id]);const state=r.rows[0]?.state;
   if(!state?.lifecycle||state.lifecycle.debitNoteDelivery)return state?.lifecycle||c;
   const l=state.lifecycle;l.debitNoteDelivery=delivery;l.version++;
   model.event(l,delivery.channel==='GMAIL'?'Debit note emailed to vendor · Gmail':'Debit note emailed to vendor · simulated',delivery.note+' To '+delivery.recipient+' · '+delivery.subject+(delivery.gmailMessageId?' · Gmail message id '+delivery.gmailMessageId:''),actor||'Email agent',{execution:delivery.channel==='GMAIL'?'GMAIL_PROVIDER_CONFIRMED':'SIMULATED',debitNoteDelivery:delivery});
   await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,c.id,JSON.stringify(state)]);
   return l;
  });
 }
 async _act({caseId,expectedVersion,key,action},actor,{automated=false}={}){if(!text(caseId)||!text(key,100)||!Number.isSafeInteger(expectedVersion)||!action||JSON.stringify(action).length>6000)throw Error('INVALID_LIFECYCLE_REQUEST');
  if(['BO_RECOVERY_REFRESH','BO_RECOVERY_ACK','BO_RECOVERY_FUNDS','BO_RECOVERY_MATCH_SUBMIT'].includes(action.type))return this.actBoRecovery({caseId,expectedVersion,key,action},actor,{automated});
  if(['BO_SETTLEMENT_PREPARE','BO_SETTLEMENT_SUBMIT','BO_CLOSE_SIMULATED'].includes(action.type))return this.actBoSettlement({caseId,expectedVersion,key,action},actor,{automated});
  if(action.type==='SIMULATE_COMMERCIAL_ACTIVITY')return this.simulateCommercialActivity({caseId,expectedVersion,key,action},actor,{automated});
  if(action.type==='SIMULATE_VENDOR_RESPONSE')return this.simulateVendorResponse({caseId,expectedVersion,key,action},actor,{automated});
  if(['BO_MATCH_PREPARE','BO_MATCH_SUBMIT'].includes(action.type))return this.actBoMatch({caseId,expectedVersion,key,action},actor,{automated});
  if(action.type==='BO_VALIDATE_CLAIM')return this.actBoClaim({caseId,expectedVersion,key,action},actor,{automated});
  if(action.type==='SUBMIT'){const current=await this.get(caseId);if(current?.operational&&((current.stage===1&&current.operational.boAdmission?.status==='READY_FOR_BO_SUBMIT')||([1,2].includes(current.stage)&&current.operational.boClaim)))return this.actBoClaim({caseId,expectedVersion,key,action},actor,{automated});}
  if(['SUBMIT','RUN_NEXT','OPERATIONAL_ACK_WARNING','OPERATIONAL_VERIFY','OPERATIONAL_RETRY_LOAD'].includes(action.type)){const current=await this.get(caseId);if(current?.operational&&(current.stage===0||current.operational.execution?.eventKey===caseId+':FO:ACTION:'+key&&action.type==='SUBMIT'||action.type==='OPERATIONAL_RETRY_LOAD'&&current.operational.loadRetries?.some(x=>x.eventKey===caseId+':FO:ACTION:'+key)))return this.actOperational({caseId,expectedVersion,key,action},actor,{automated});}
  return this.ledger._tx(async db=>{
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:CLAIM_REGISTRY:'+this.workspace]);
 const r=await db.query('SELECT state,version FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);if(!r.rows[0]?.state?.lifecycle)throw Error('LIFECYCLE_CASE_NOT_FOUND');
  const eventKey=caseId+':LC:'+key,fingerprint=hash(action),prior=await db.query('SELECT payload FROM vd_events WHERE workspace_id=$1 AND event_key=$2',[this.workspace,eventKey]);
  if(prior.rows.length){if(prior.rows[0].payload.fingerprint!==fingerprint)throw Error('CONFLICTING_LIFECYCLE_KEY');return {...r.rows[0].state.lifecycle,idempotent:true};}
  const state=clone(r.rows[0].state),c=model.upgradeFo(state.lifecycle);if(c.version!==expectedVersion)throw Error('STALE_LIFECYCLE_VERSION');
  const version=c.version,stageBefore=c.stage;const pilotCredit=action.type==='AUTOPILOT'&&['response','vendor-credit','vendor-supplement'].includes(action.step);if(pilotCredit||(['CREDIT','SUPPLEMENT_CREDIT','UNMATCHED_CREDIT','VENDOR_REPLY'].includes(action.type)||action.type==='SIMULATE_REPLY'&&['vendor','supplement','balance'].includes(action.kind))){const creditId=action.type==='UNMATCHED_CREDIT'?'CN-UNMATCHED-'+c.id:action.type==='SUPPLEMENT_CREDIT'||action.step==='vendor-supplement'?c.credit+'-SUP':c.credit;const otherCredits=await db.query("SELECT state->'lifecycle' AS lifecycle FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id<>$2 AND state ? 'lifecycle'",[this.workspace,c.id]);if(otherCredits.rows.some(x=>x.lifecycle?.vendorCode===c.vendorCode&&x.lifecycle?.recovery?.credits?.some(cr=>cr.id===creditId)))throw Error('BUSINESS_DUPLICATE_CREDIT');}if(c.stage===1&&(['SUBMIT','RUN_NEXT'].includes(action.type)||action.type==='AUTOPILOT'&&action.step==='issue'||action.type==='AUTOPILOT_BY_HAND'&&action.stepId==='issue')){const claims=await db.query("SELECT case_id,state->'lifecycle' AS lifecycle FROM vd_task_snapshots WHERE workspace_id=$1 AND state ? 'lifecycle'",[this.workspace]);let receipt;try{receipt=model.checkClaimRegistry(c,claims.rows.map(x=>x.lifecycle));}catch(e){throw Error('LIFECYCLE_ACTION_BLOCKED:'+e.message);}model.event(c,'Cross-case claim admission checked','Business keys and remaining program entitlement checked under workspace lock.',actor,{registry:receipt});}try{applyAction(c,action,{actor,autoPolicy:this.env.VD_LIFECYCLE_AUTO_POLICY==='DEMO-AUTO-001',autopilot:this.env.VD_LIFECYCLE_AUTO_POLICY==='DEMO-AUTO-001'||this.env.VD_LIFECYCLE_AUTONOMY==='true'});}catch(e){throw Error('LIFECYCLE_ACTION_BLOCKED:'+e.message);}c.version=version+1;
  value.record(c,{key:eventKey,action:action.type,origin:action.type==='AUTOPILOT'?'AUTOMATION':action.type==='RUN_NEXT'?(automated?'AUTOMATION':'POLICY_TRANSITION'):'HUMAN',stageBefore,status:model.status(c)});
  await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
  await db.query("UPDATE vd_cases SET status=$3,updated_at=now() WHERE workspace_id=$1 AND case_id=$2",[this.workspace,caseId,c.stage===4?'CLOSED':'OPEN']);
  await this.ledger._event(db,caseId,'LIFECYCLE_'+action.type,actor,eventKey,{fingerprint,version:c.version,stage:c.stage,simulation:true});return c;
 });}
 /** A program email with no prepared fixture: read it, then open or update the case. */
 async intakeOperational({caseId,messageId,retry=false,fieldReview=null},actor){
  if(!operationalCase.enabled(this.env)||!/^VD-[A-Za-z0-9-]{3,80}$/.test(caseId||'')||!text(messageId,200))throw Error('LIFECYCLE_OPERATIONAL_INTAKE_DISABLED');
  const q=await this.pool.query("SELECT m.body,m.subject,e.payload->>'senderAddress' AS sender,c.status AS case_status FROM vd_messages m JOIN vd_cases c ON c.workspace_id=m.workspace_id AND c.case_id=m.case_id JOIN vd_events e ON e.workspace_id=m.workspace_id AND e.case_id=m.case_id AND e.type='EMAIL_INDEXED' AND e.payload->>'messageId'=m.message_id WHERE m.workspace_id=$1 AND m.source='GMAIL' AND m.message_id=$2 AND m.case_id=$3",[this.workspace,messageId,caseId]);
  if(q.rows.length!==1)throw Error('LIFECYCLE_SOURCE_NOT_FOUND');const source=q.rows[0];
  if(!intake.authorized(source.sender,{},this.env))throw Error('LIFECYCLE_SOURCE_NOT_AUTHORIZED');
  if(!['OPEN','INTAKE_HOLD'].includes(source.case_status))throw Error('LIFECYCLE_OPERATIONAL_CORRELATION_REVIEW_REQUIRED');
  const known=await this.get(caseId);
  if(known&&!known.operational)throw Error('LIFECYCLE_EXISTING_ACTIVE_EXECUTION');
  if(known?.messages?.some(m=>m.messageId===messageId)&&!retry)return {...known,idempotent:true};
  if(known&&(known.stage!==0||known.operational.execution||known.operational.status==='READY_FOR_EXISTING_EXECUTION_GATE'&&known.operational.sourceMessageId!==messageId))throw Error('LIFECYCLE_OPERATIONAL_CHANGE_REVIEW_REQUIRED');
  let reviewedExtraction=null;
  if(fieldReview){
   if(!known?.operational||known.version!==fieldReview.expectedVersion||known.stage!==0||known.operational.execution||known.operational.status!=='HELD'||known.operational.sourceMessageId!==messageId||!['email','document'].includes(fieldReview.sourceKind))throw Error('STALE_OR_INELIGIBLE_FO_FIELD_REVIEW');
   const o=known.operational,confirmed=require('./fo-human-review').confirmFact(o[fieldReview.sourceKind],fieldReview.field,actor,fieldReview.reason);
   reviewedExtraction={email:o.email,document:o.document,configRevision:o.configRevision,sourceKind:fieldReview.sourceKind,review:confirmed.review,[fieldReview.sourceKind]:confirmed.extracted};
  }
  const prepare=this.operationalPrepare||require('./fo-preparation-bridge').prepareIndexedMessage;
  const processingAt=new Date().toISOString();
  const prepared=await prepare(this.pool,{workspace:this.workspace,caseId,messageId,asOf:processingAt.slice(0,10),processingAt,mode:this.env.VD_FO_OPERATIONAL_MODE},{env:this.env,...(reviewedExtraction?{reviewedExtraction}:{})});
  if(reviewedExtraction&&!prepared.trace?.some(t=>t.status==='HUMAN_CONFIRMED'))throw Error(prepared.code||'FO_REVIEW_RECHECK_FAILED');
  const files=await this.pool.query("SELECT source_message_id,attachment_id,filename,mime_type,size_bytes FROM vd_gmail_attachments WHERE workspace_id=$1 AND case_id=$2 AND source_message_id=$3 ORDER BY created_at",[this.workspace,caseId,messageId]);
  return this.ledger._tx(async db=>{
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:LIFECYCLE:'+this.workspace+':'+caseId]);
   const currentCase=await db.query('SELECT status FROM vd_cases WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);
   if(currentCase.rows.length!==1||!['OPEN','INTAKE_HOLD'].includes(currentCase.rows[0].status))throw Error('LIFECYCLE_OPERATIONAL_CORRELATION_REVIEW_REQUIRED');
   const snap=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);
   const old=snap.rows[0]?.state,current=old?.lifecycle||null;
   if((current?.version??null)!==(known?.version??null))throw Error('STALE_LIFECYCLE_VERSION');
   if(current&&!current.operational||!current&&old?.execution?.runtime)throw Error('LIFECYCLE_EXISTING_ACTIVE_EXECUTION');
   const c=operationalCase.makeCase({caseId,messageId,source,documents:files.rows.filter(f=>f.mime_type==='application/pdf'),prepared,previous:current,actor});
   if(current)c.version++;else value.record(c,{key:caseId+':CREATE',action:'CREATE',origin:'SYSTEM',stageBefore:0,status:model.status(c),fromCreation:true});
   const state={...(old||{tasks:[]}),lifecycle:c};
   if(!current&&old?.execution){state.priorLifecycleIntake={execution:old.execution,tasks:old.tasks||[]};delete state.execution;}
   await db.query("UPDATE vd_cases SET status='OPEN',updated_at=now() WHERE workspace_id=$1 AND case_id=$2",[this.workspace,caseId]);
   if(snap.rows.length)await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
   else await db.query('INSERT INTO vd_task_snapshots(workspace_id,case_id,state,version) VALUES($1,$2,$3::jsonb,0)',[this.workspace,caseId,JSON.stringify(state)]);
   await this.ledger._event(db,caseId,'LIFECYCLE_OPERATIONAL_PREPARED',actor,caseId+':FO:PREPARE:'+messageId+':'+c.version,{messageId,status:prepared.status,code:prepared.code,configRevision:prepared.configRevision??null,taskReceipts:(prepared.trace||[]).map(t=>({task:t.task,status:t.status,at:t.at})),simulation:true});
   return c;
  });
 }
 async confirmOperationalField({caseId,expectedVersion,sourceKind,field,reason},actor){
  if(!operationalCase.enabled(this.env)||!Number.isSafeInteger(expectedVersion)||!['email','document'].includes(sourceKind)||!text(field,160)||!text(reason,600)||reason.trim().length<8)throw Error('INVALID_FO_FIELD_REVIEW');
  const c=await this.get(caseId);
  if(!c?.operational||c.version!==expectedVersion||c.stage!==0||c.operational.execution)throw Error('STALE_OR_INELIGIBLE_FO_FIELD_REVIEW');
  return this.intakeOperational({caseId,messageId:c.operational.sourceMessageId,retry:true,fieldReview:{expectedVersion,sourceKind,field,reason}},actor);
 }
 async intakeEmail({caseId,messageId},actor){if(!/^VD-[A-Za-z0-9-]{3,80}$/.test(caseId||'')||!text(messageId,200))throw Error('INVALID_LIFECYCLE_REQUEST');
  const r=await this.pool.query("SELECT m.body,m.subject,e.payload->>'senderAddress' AS sender FROM vd_messages m LEFT JOIN vd_events e ON e.workspace_id=m.workspace_id AND e.case_id=m.case_id AND e.type='EMAIL_INDEXED' AND e.payload->>'messageId'=m.message_id WHERE m.workspace_id=$1 AND m.source IN ('GMAIL','DEMO_INBOX') AND m.message_id=$2 AND m.case_id=$3 LIMIT 1",[this.workspace,messageId,caseId]);
  const source=r.rows[0];if(!source)throw Error('LIFECYCLE_SOURCE_NOT_FOUND');
  const known=await this.get(caseId);if(known?.messages?.some(m=>m.messageId===messageId)){if(!intake.authorized(source.sender,known,this.env))throw Error('LIFECYCLE_SOURCE_NOT_AUTHORIZED');return {...known,idempotent:true};}
  // The sender is checked before any model call; the call itself stays outside the transaction.
  if(!intake.authorized(source.sender,known||{},this.env)&&intake.simple(this.env))throw Error('LIFECYCLE_SOURCE_NOT_AUTHORIZED');
  const {parsed,extraction:run}=await this.reader({subject:source.subject,body:source.body},{env:this.env});
  const files=await this.pool.query("SELECT source_message_id,attachment_id,filename,mime_type,size_bytes FROM vd_gmail_attachments WHERE workspace_id=$1 AND case_id=$2 AND source_message_id=$3 ORDER BY created_at",[this.workspace,caseId,messageId]);
  return this.ledger._tx(async db=>{
   await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['VD:LIFECYCLE:'+this.workspace+':'+caseId]);
   const snap=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);
   const old=snap.rows[0]?.state,current=old?.lifecycle?clone(old.lifecycle):null;
   if(current&&current.origin!=='EMAIL')throw Error('CONFLICTING_LIFECYCLE_FIXTURE');
   if(!current&&old?.execution?.runtime)throw Error('LIFECYCLE_EXISTING_ACTIVE_EXECUTION');
   const list=current?[current]:[],email={caseId,messageId,threadId:caseId,from:source.sender,subject:source.subject,body:source.body,parsed,extraction:run,attachments:files.rows,simulate:false,pdfOptional:intake.pdfOptional(this.env)};
   const {case:c,result}=mail.receive(list,email);
   if(!intake.authorized(source.sender,c,this.env))throw Error('LIFECYCLE_SOURCE_NOT_AUTHORIZED');
   if(result==='duplicate')return {...c,idempotent:true};
   if(current)c.version++;else{c.persistence='POSTGRES';c.execution='SIMULATED';value.record(c,{key:caseId+':CREATE',action:'CREATE',origin:'SYSTEM',stageBefore:0,status:model.status(c),fromCreation:true});}
   const state={...(old||{tasks:[]}),lifecycle:c};
   if(snap.rows.length)await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);
   else await db.query('INSERT INTO vd_task_snapshots(workspace_id,case_id,state,version) VALUES($1,$2,$3::jsonb,0)',[this.workspace,caseId,JSON.stringify(state)]);
   await this.ledger._event(db,caseId,'LIFECYCLE_EMAIL_INTAKE',actor,caseId+':LIFECYCLE:MAIL:'+messageId,{messageId,result,failedStep:c.failure?.stepId||null,simulation:true});return c;
  });
 }
 async extractSource({caseId,messageId},actor){const c=await this.get(caseId);if(c?.operational)return this.intakeOperational({caseId,messageId,retry:true},actor);if(!c)throw Error('LIFECYCLE_CASE_NOT_FOUND');if(c.stage!==0)throw Error('LIFECYCLE_EXTRACTION_STAGE_REQUIRED');
  const r=await this.pool.query("SELECT m.body,m.subject,e.payload->>'senderAddress' AS sender FROM vd_messages m LEFT JOIN vd_events e ON e.workspace_id=m.workspace_id AND e.case_id=m.case_id AND e.type='EMAIL_INDEXED' AND e.payload->>'messageId'=m.message_id WHERE m.workspace_id=$1 AND m.source IN ('GMAIL','DEMO_INBOX') AND m.message_id=$2 AND m.case_id=$3 LIMIT 1",[this.workspace,messageId,caseId]);
  const source=r.rows[0];if(!source)throw Error('LIFECYCLE_SOURCE_NOT_FOUND');
  if(!intake.authorized(source.sender,c,this.env))throw Error('LIFECYCLE_SOURCE_NOT_AUTHORIZED');
  let pdfs=[];if(intake.simple(this.env)){const ev=await this.pool.query("SELECT source_message_id,attachment_id,filename,mime_type,size_bytes FROM vd_gmail_attachments WHERE workspace_id=$1 AND case_id=$2 ORDER BY created_at",[this.workspace,caseId]);pdfs=ev.rows.filter(a=>a.mime_type==='application/pdf'&&/\.pdf$/i.test(a.filename)&&a.size_bytes>0);}
  const sourceHash=hash(intake.simple(this.env)?{body:source.body,pdfs}:source.body);if(c.sourceEmail?.messageId===messageId&&c.extractionSourceHash===sourceHash&&c.extraction?.schemaVersion==='lifecycle-fields-3')return {...c,idempotent:true};
  const originals=c.sourceEmail?.messages||(c.sourceEmail?.body?[{messageId:c.sourceEmail.messageId,body:c.sourceEmail.body,subject:c.sourceEmail.subject,sender:c.sourceEmail.sender}]:[]);const messages=[...originals.filter(m=>m.messageId!==messageId),{messageId,body:source.body,subject:source.subject,sender:source.sender}];let combined='',segments=[];for(const m of messages){if(combined)combined+='\n\n';const start=combined.length;combined+=m.body;segments.push({messageId:m.messageId,start,end:combined.length});}if(combined.length>24000)throw Error('LIFECYCLE_SOURCE_HISTORY_TOO_LARGE');
  const result=await this.extractor({body:combined,reference:c},{env:this.env});for(const f of Object.values(result.fields)){if(!f.source)continue;const seg=segments.find(s=>f.source.start>=s.start&&f.source.end<=s.end);if(!seg)throw Error('INVALID_EXTRACTION_MESSAGE_CITATION');f.source.messageId=seg.messageId;f.source.messageStart=f.source.start-seg.start;f.source.messageEnd=f.source.end-seg.start;}
  // Provider request stays outside the DB transaction; compare version again before committing.
  return this.ledger._tx(async db=>{const r=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);const state=r.rows[0]?.state;if(!state?.lifecycle||state.lifecycle.version!==c.version)throw Error('STALE_LIFECYCLE_VERSION');model.upgradeFo(state.lifecycle);state.lifecycle.frontOffice.fieldReviews={};state.lifecycle.extraction=result;if(state.lifecycle.issue==='clarification')state.lifecycle.clarified=result.fields.basis?.status==='VALID';state.lifecycle.extractionSourceHash=sourceHash;state.lifecycle.sourceEmail={messageId,subject:source.subject,body:combined,sender:source.sender,messages};state.lifecycle.clarificationPending=result.reviewRequired;if(intake.simple(this.env)){state.lifecycle.frontOffice={...model.fo(state.lifecycle),intakeMode:'PM_GTM_MAIL',approvalEvidence:{kind:!pdfs.length&&intake.pdfOptional(this.env)?'NOT_REQUIRED':'PDF_ATTACHMENT',present:pdfs.length>0,waived:!pdfs.length&&intake.pdfOptional(this.env),documents:pdfs,name:pdfs[0]?.filename||null,source:!pdfs.length&&intake.pdfOptional(this.env)?'Not required for this demo: details are taken from the email body':'PM/GTM mail attachment metadata'}};}state.lifecycle.pendingClarification=intake.clarification(state.lifecycle,result);state.lifecycle.clarificationPending=!!state.lifecycle.pendingClarification;if(!state.lifecycle.pendingClarification&&result.reviewRequired){state.lifecycle.control='HUMAN';state.lifecycle.frontOffice.humanTask={id:'FO-REVIEW-'+caseId,state:'WAIT_HUMAN',fields:Object.entries(result.fields).filter(([k,f])=>f.status==='REVIEW').map(([k])=>k)};state.lifecycle.handoffReason='Low-confidence extracted values require a source comparison before loading.';}state.lifecycle.version++;state.lifecycle.reviewed=false;value.record(state.lifecycle,{key:caseId+':EXTRACT:'+state.lifecycle.version,action:'EXTRACT',origin:'SYSTEM',stageBefore:0,status:model.status(state.lifecycle)});const byRules=result.execution?.mode==='RULES_FALLBACK';model.event(state.lifecycle,byRules?'Email read by rules':'Typed email extraction completed',byRules?'The AI reader could not give a valid reading ('+String(result.execution.fallbackReason).replaceAll('_',' ').toLowerCase()+'), so the email was read by rules. The same exact-citation and reference checks ran.':'Actual model output validated with exact source citations; reference mismatches remain blocked.',actor,{execution:byRules?'RULES_FALLBACK':'LIVE_MODEL',provider:result.execution});await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);await this.ledger._event(db,caseId,'LIFECYCLE_EXTRACTION',actor,caseId+':EXTRACT:'+state.lifecycle.version,{messageId,execution:result.execution,reviewRequired:result.reviewRequired});return state.lifecycle;});
 }

 async sendClarification(caseId,actor,{gmail=require('./gmail-oauth')}={}){
  if(this.env.VD_LIFECYCLE_AUTO_EMAIL!=="true"||this.env.GMAIL_OUTBOUND_ENABLED!=="true")throw Error('LIFECYCLE_AUTO_EMAIL_NOT_ENABLED');
  const c=await this.get(caseId),p=c?.pendingClarification;if(c?.operational&&(!operationalCase.enabled(this.env)||this.env.VD_FO_OPERATIONAL_MODE!=='DEMO'))throw Error('LIFECYCLE_OPERATIONAL_OUTBOUND_DISABLED');if(p?.status==='SENT')return {...c,idempotent:true,clarificationSentNow:false};if(!p||c.stage!==0)throw Error('LIFECYCLE_CLARIFICATION_NOT_PENDING');
  // A case opened from the demo inbox has a made-up sender: never email it.
  if(require('./lifecycle-demo-inbox').isDemoMessage(c.sourceEmail?.messageId))throw Error('LIFECYCLE_DEMO_INBOX_NO_OUTBOUND');
  if(!intake.authorized(p.recipient,c,this.env))throw Error('LIFECYCLE_SOURCE_NOT_AUTHORIZED');
  const approvalId='lc-'+hash([caseId,c.sourceEmail.messageId,p.body]).slice(0,48),mailbox=this.env.GMAIL_ALLOWED_MAILBOX;
  const prior=await this.pool.query('SELECT status,gmail_message_id FROM vd_gmail_outbox WHERE workspace_id=$1 AND approval_id=$2',[this.workspace,approvalId]);let status=prior.rows[0]?.status;
  if(['FAILED','SENDING'].includes(status))throw Error('LIFECYCLE_SEND_OUTCOME_UNCERTAIN_NO_RETRY');
  if(!status){await gmail.prepareReply({mailbox,recipient:p.recipient,subject:p.subject,body:p.body,caseId,approvalId},this.env);status='PENDING_APPROVAL';}
  if(status==='PENDING_APPROVAL'){await gmail.approveReply({approvalId,reviewer:'Configured clarification policy',rationale:'Scoped test contact; nonfinancial missing-information request only'},this.env);status='APPROVED';}
  let receipt=status==='SENT'?{status:'SENT',gmailMessageId:prior.rows[0].gmail_message_id}:await gmail.sendApproved({approvalId,approvalRationale:'Configured nonfinancial clarification policy',approver:actor,expectedMailbox:mailbox},this.env);
  await this.ledger._tx(async db=>{const r=await db.query('SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE',[this.workspace,caseId]);const state=r.rows[0]?.state;if(!state?.lifecycle||state.lifecycle.pendingClarification?.body!==p.body)return;state.lifecycle.pendingClarification={...state.lifecycle.pendingClarification,status:receipt.status,gmailMessageId:receipt.gmailMessageId,approvalId};state.lifecycle.clarificationPending=receipt.status==='SENT';state.lifecycle.version++;value.record(state.lifecycle,{key:caseId+':CLARIFICATION:'+approvalId,action:'CLARIFICATION_SENT',origin:'SYSTEM',stageBefore:0,status:model.status(state.lifecycle)});model.event(state.lifecycle,'Clarification sent','Provider-confirmed Gmail message '+receipt.gmailMessageId,actor,{execution:'GMAIL_PROVIDER_CONFIRMED'});await db.query('UPDATE vd_task_snapshots SET state=$3::jsonb,version=version+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2',[this.workspace,caseId,JSON.stringify(state)]);});return {...await this.get(caseId),clarificationSentNow:status!=='SENT'};
 }

}
module.exports={LifecycleStore,applyAction};
