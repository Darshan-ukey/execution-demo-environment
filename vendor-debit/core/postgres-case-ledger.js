"use strict";
/** Transactional PostgreSQL implementation of the unified Vendor Debit case ledger.
 * Requires an isolated database with db/001_unified_case_ledger.sql applied. */
const crypto=require("node:crypto");
const {postingPacket,approvalReason}=require("./posting-review");
const {message,decide}=require("./communication-index");
const taskRuntime=require("./agent-task-runtime");
const commonProcessing=require("./channel-neutral-case-processing");
const LIMIT_CANDIDATES=100; // safety bound on an ambiguous match query; never a total-email limit
class PostgresCaseLedger{
 constructor(pool,{workspaceId="demo"}={}){
  if(!pool||typeof pool.connect!=="function")throw Error("POSTGRES_POOL_REQUIRED");
  if(!/^[A-Za-z0-9_-]{2,40}$/.test(workspaceId))throw Error("INVALID_WORKSPACE_ID");
  this.pool=pool;this.workspace=workspaceId;
 }
 async _tx(fn){
  const c=await this.pool.connect();
  try{await c.query("BEGIN");const result=await fn(c);await c.query("COMMIT");return result;}
  catch(e){try{await c.query("ROLLBACK");}catch{}throw e;}
  finally{c.release();}
 }
 async _event(c,caseId,type,actor,eventKey,payload){
  await c.query("INSERT INTO vd_events(workspace_id,case_id,type,actor,event_key,payload) VALUES($1,$2,$3,$4,$5,$6::jsonb) ON CONFLICT(workspace_id,event_key) DO NOTHING",
   [this.workspace,caseId,type,actor,eventKey,JSON.stringify(payload)]);
 }
 async ingestMessage(raw){
  const m=message(raw),workspace=this.workspace,messageKey=m.source+":"+m.id;
  return this._tx(async c=>{
   // Ordered locks serialize delivery idempotency and vendor reference matching.
   await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["VD:MSG:"+workspace+":"+messageKey]);
   await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["VD:VENDOR:"+workspace+":"+m.vendorKey]);
   const prior=await c.query("SELECT case_id,content_hash FROM vd_messages WHERE workspace_id=$1 AND source=$2 AND message_id=$3",[workspace,m.source,m.id]);
   if(prior.rows.length){
    if(prior.rows[0].content_hash!==m.hash)return {caseId:prior.rows[0].case_id,messageId:m.id,source:m.source,decision:"CONTENT_CONFLICT_REVIEW",status:"CONTENT_CONFLICT_REVIEW",reason:"SAME_PROVIDER_ID_DIFFERENT_CONTENT",persistence:"POSTGRES",unchanged:true};
    return {caseId:prior.rows[0].case_id,messageId:m.id,source:m.source,decision:"DUPLICATE_DELIVERY",persistence:"POSTGRES"};
   }
   const pairs=JSON.stringify(Object.entries(m.refs).map(([type,value])=>({type,value})));
   const found=await c.query(`SELECT c.case_id,c.vendor,c.vendor_key,c.first_subject,c.status
      FROM vd_cases c WHERE c.workspace_id=$1 AND c.vendor_key=$2
       AND (EXISTS(SELECT 1 FROM vd_case_refs r
            JOIN jsonb_to_recordset($3::jsonb) AS f(type text,value text)
             ON f.type=r.ref_type AND f.value=r.ref_value
            WHERE r.workspace_id=c.workspace_id AND r.case_id=c.case_id)
          OR ($4::text IS NOT NULL AND EXISTS(
             SELECT 1 FROM vd_messages x WHERE x.workspace_id=c.workspace_id
              AND x.case_id=c.case_id AND x.thread_id=$4)))
      ORDER BY c.case_id LIMIT 101`,[workspace,m.vendorKey,pairs,m.threadId]);
   const candidates=found.rows.map(r=>({id:r.case_id,vendor:r.vendor,vendorKey:r.vendor_key,subject:r.first_subject||"",refSets:new Map(),threadIds:new Set()}));
   const ids=candidates.map(x=>x.id);
   if(ids.length){
    const rr=await c.query("SELECT case_id,ref_type,ref_value FROM vd_case_refs WHERE workspace_id=$1 AND case_id=ANY($2::text[])",[workspace,ids]);
    const tt=await c.query("SELECT DISTINCT case_id,thread_id FROM vd_messages WHERE workspace_id=$1 AND case_id=ANY($2::text[]) AND thread_id IS NOT NULL",[workspace,ids]);
    const map=new Map(candidates.map(g=>[g.id,g]));
    for(const r of rr.rows){const g=map.get(r.case_id);if(!g.refSets.has(r.ref_type))g.refSets.set(r.ref_type,new Set());g.refSets.get(r.ref_type).add(r.ref_value);}
    for(const t of tt.rows)map.get(t.case_id).threadIds.add(t.thread_id);
   }
   let recommendation=found.rows.length>LIMIT_CANDIDATES
    ?{decision:"HUMAN_REVIEW",candidate:null,score:0,reasons:["TOO_MANY_CANDIDATES"],relatedCases:ids}
    :decide(m,candidates);
   // A new message must not silently reactivate or mutate a closed case.
   if(recommendation.candidate&&found.rows.find(x=>x.case_id===recommendation.candidate.id)?.status==="CLOSED"){
    recommendation={decision:"HUMAN_REVIEW",candidate:null,score:recommendation.score,
     reasons:[...(recommendation.reasons||[]),"CLOSED_CASE_FOLLOW_UP_REVIEW"],
     relatedCases:[recommendation.candidate.id]};
   }
   const caseId=recommendation.candidate?.id||"VD-"+crypto.randomUUID();
   // The demo inbox takes the same intake hold as Gmail; it is stored under its own source.
   const gmailIntake=m.source==="GMAIL"||m.source==="DEMO_INBOX";
   if(!recommendation.candidate){
    await c.query("INSERT INTO vd_cases(workspace_id,case_id,vendor,vendor_key,status,first_subject) VALUES($1,$2,$3,$4,$5,$6)",
     [workspace,caseId,m.vendor,m.vendorKey,recommendation.decision==="HUMAN_REVIEW"?"HITL_CORRELATION":gmailIntake?"INTAKE_HOLD":"OPEN",m.subject]);
    await this._event(c,caseId,"CASE_CREATED","CORRELATION_ENGINE",caseId+":CREATE",{decision:recommendation.decision,vendorSource:raw.vendorSource||"UNSPECIFIED",senderAddress:raw.senderAddress||null});
   }
   await c.query(`INSERT INTO vd_messages(workspace_id,source,message_id,case_id,content_hash,vendor_key,subject,body,summary,refs,thread_id,sent_at)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12)`,
    [workspace,m.source,m.id,caseId,m.hash,m.vendorKey,m.subject,m.body,m.summary,JSON.stringify(m.refs),m.threadId,m.sentAt]);
   for(const [type,value] of Object.entries(m.refs)){
    await c.query("INSERT INTO vd_case_refs(workspace_id,case_id,vendor_key,ref_type,ref_value) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
     [workspace,caseId,m.vendorKey,type,value]);
   }
   const upd=await c.query("UPDATE vd_cases SET message_count=message_count+1,updated_at=now() WHERE workspace_id=$1 AND case_id=$2 RETURNING message_count,status",[workspace,caseId]);
   if(gmailIntake&&raw.attachments!==undefined){
    if(!Array.isArray(raw.attachments)||raw.attachments.length>3)throw Error("INVALID_ATTACHMENT_METADATA");
    for(const a of raw.attachments){
     if(!a||typeof a!=="object"||!/^[-_a-zA-Z0-9]{1,250}$/.test(a.id||"")||typeof a.name!=="string"||a.name.length>160||typeof a.mime!=="string"||a.mime.length>100||!Number.isSafeInteger(a.size)||a.size<0||a.size>1000000||!(/^[a-f0-9]{64}$/.test(a.hash||"")||a.hash===null)||!["HASHED","UNSUPPORTED","TOO_LARGE"].includes(a.status))throw Error("INVALID_ATTACHMENT_METADATA");
     await c.query("INSERT INTO vd_gmail_attachments(workspace_id,case_id,source_message_id,attachment_id,filename,mime_type,size_bytes,sha256,inspection_status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(workspace_id,source_message_id,attachment_id) DO NOTHING",[workspace,caseId,m.id,a.id,a.name,a.mime,a.size,a.hash,a.status]);
     await this._event(c,caseId,"ATTACHMENT_REGISTERED","GMAIL_INTAKE",workspace+":"+m.id+":ATTACH:"+a.id,{filename:a.name,mimeType:a.mime,sizeBytes:a.size,sha256:a.hash,status:a.status,verifiedEvidence:false});
    }
   }
   await this._event(c,caseId,"EMAIL_INDEXED","CORRELATION_ENGINE",workspace+":"+messageKey+":INDEXED",{messageId:m.id,source:m.source,decision:recommendation.decision,referenceTypes:Object.keys(m.refs),reasons:recommendation.reasons,vendorSource:raw.vendorSource||"UNSPECIFIED",senderAddress:raw.senderAddress||null});
   if(recommendation.decision==="HUMAN_REVIEW"||(gmailIntake&&!recommendation.candidate)){
    const intakeHold=gmailIntake&&recommendation.decision!=="HUMAN_REVIEW";
    const id=caseId+(intakeHold?":INTAKE":":CORRELATION");
    let task=taskRuntime.create(caseId);
    if(intakeHold){
     const intakeId=caseId+":CLASSIFY",evidenceId=caseId+":EVIDENCE";
     const text=(m.subject+" "+m.body).toUpperCase();
     const candidate=/IMEI|SERIAL/.test(text)?"IMEI_DISPUTE":/SHORT|MISSING QUANTITY/.test(text)?"SHORTAGE":/PRICE|PRICING/.test(text)?"PRICE_VARIANCE":/RETURN|RMA/.test(text)?"RETURN":"UNKNOWN";
     task=taskRuntime.dispatch(task,{type:"PROPOSE",key:intakeId+":PROPOSE",taskId:intakeId,agentId:"intake",actor:"ORCHESTRATOR",inputRefs:[m.id],handoffTo:"evidence"});
     task=taskRuntime.dispatch(task,{type:"COMPLETE",key:intakeId+":COMPLETE",taskId:intakeId,agentId:"intake",actor:"intake",output:{candidateClaimType:candidate,source:"UNTRUSTED_GMAIL",decisionAuthority:"NONE",verifiedTradeEvidence:false,modelUsed:false}});
     await this._event(c,caseId,"INTAKE_CLASSIFICATION_PROPOSED","DETERMINISTIC_INTAKE",intakeId+":PROJECTION",{candidateClaimType:candidate,sourceMessageId:m.id,verifiedTradeEvidence:false,modelUsed:false});
     task=taskRuntime.dispatch(task,{type:"PROPOSE",key:evidenceId+":PROPOSE",taskId:evidenceId,agentId:"evidence",actor:"ORCHESTRATOR",inputRefs:[m.id],handoffTo:"HUMAN"});
     task=taskRuntime.dispatch(task,{type:"ESCALATE",key:evidenceId+":ESCALATE",taskId:evidenceId,actor:"evidence",reason:"NO_VERIFIED_TRADE_DOCUMENTS"});
    }else{
     task=taskRuntime.dispatch(task,{type:"PROPOSE",key:id+":PROPOSE",taskId:id,agentId:"case_management",actor:"ORCHESTRATOR",inputRefs:[m.id],handoffTo:"HUMAN"});
     task=taskRuntime.dispatch(task,{type:"ESCALATE",key:id+":ESCALATE",taskId:id,actor:"case_management",reason:"AMBIGUOUS_CASE_CORRELATION"});
    }
    // Mail is an intake adapter: the SAME common case-processing state is
    // registered automatically. No LLM or trade-document verification is claimed.
    task.execution=commonProcessing.register({channel:"EMAIL",sourceId:m.id,caseId,
     candidate:{vendor:m.vendor,claimType:intakeHold?
      task.tasks.find(t=>t.agentId==="intake")?.output?.candidateClaimType||"UNKNOWN":"UNKNOWN"},
     verifiedSourceRefs:[]});
    await c.query("INSERT INTO vd_task_snapshots(workspace_id,case_id,state,version) VALUES($1,$2,$3::jsonb,$4)",[workspace,caseId,JSON.stringify(task),task.version]);
    await this._event(c,caseId,intakeHold?"INTAKE_EVIDENCE_REQUIRED":"HITL_CORRELATION_OPENED","CASE_MANAGEMENT",id+":OPEN",{taskId:intakeHold?caseId+":EVIDENCE":id,reason:intakeHold?"UNVERIFIED_TRADE_EVIDENCE":"AMBIGUOUS_CASE_CORRELATION",relatedCases:recommendation.relatedCases||[]});
   }
   return {caseId,messageId:m.id,source:m.source,decision:recommendation.decision,score:recommendation.score,reasons:recommendation.reasons,caseStatus:upd.rows[0].status,messageCount:Number(upd.rows[0].message_count),persistence:"POSTGRES"};
  });
 }
 // Human-only demo disposition journal. No approval, vendor acceptance or financial posting is implied.
 // Human-only, scope-checked disposition. Completes an outstanding nonfinancial
 // intake/evidence hold only for a terminal, explicitly reviewed disposition.
 async reviewGmailCase(caseId,{actor,rationale,decision}={}){
  if(!/^VD-[A-Za-z0-9-]{5,80}$/.test(String(caseId||"")))throw Error("INVALID_CASE_ID");
  if(!["CONTINUE_REVIEW","REQUEST_EVIDENCE","NO_CLAIM_REQUIRED","TEST_SCENARIO_COMPLETE"].includes(decision))throw Error("INVALID_REVIEW_DECISION");
  if(typeof rationale!=="string"||rationale.trim().length<12||rationale.length>600)throw Error("REVIEW_RATIONALE_REQUIRED");
  if(typeof actor!=="string"||actor.length<5||actor.length>254)throw Error("REVIEWER_REQUIRED");
  return this._tx(async db=>{
   const rows=await db.query("SELECT status FROM vd_cases WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[this.workspace,caseId]);
   if(!rows.rows.length)throw Error("CASE_NOT_FOUND");
   if(rows.rows[0].status==="CLOSED")throw Error("CASE_ALREADY_CLOSED");
   const gmail=await db.query("SELECT 1 FROM vd_messages WHERE workspace_id=$1 AND case_id=$2 AND source='GMAIL' LIMIT 1",[this.workspace,caseId]);
   if(!gmail.rows.length)throw Error("NOT_GMAIL_CASE");
   const reviewKey=this.workspace+":"+caseId+":HUMAN_REVIEW:"+crypto.randomUUID();
   const terminal=["NO_CLAIM_REQUIRED","TEST_SCENARIO_COMPLETE"].includes(decision);
   const current=await db.query("SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[this.workspace,caseId]);
   let state=current.rows[0]?.state||null;
   if(state?.lifecycle)throw Error("LIFECYCLE_ROUTE_REQUIRED");
   let executionUpdated=false;
   // The historical mailbox review controls are an adapter to the same
   // source-neutral execution: a terminal no-claim decision cannot leave a
   // hidden, still-active common workflow behind.
   if(state?.execution&&(terminal||decision==="REQUEST_EVIDENCE")){
    state.execution=commonProcessing.applyHuman(state.execution,{
     type:terminal?"NO_CLAIM_REQUIRED":"REQUEST_EVIDENCE",
     key:reviewKey+":COMMON",expectedVersion:state.execution.version,actor,role:"processor",
     rationale:rationale.trim()});
    executionUpdated=true;
   }
   const advanced=[];
   if(terminal&&state){
    for(const t of state.tasks||[]){
     if(t.state!=="WAIT_HUMAN")continue;
     const prefix=reviewKey+":TASK:"+t.id;
     state=taskRuntime.dispatch(state,{type:"REVIEW_APPROVE",key:prefix+":REVIEW",taskId:t.id,actor:"HUMAN",rationale:rationale.trim()});
     state=taskRuntime.dispatch(state,{type:"RESUME",key:prefix+":RESUME",taskId:t.id,actor:"ORCHESTRATOR"});
     state=taskRuntime.dispatch(state,{type:"COMPLETE",key:prefix+":COMPLETE",taskId:t.id,actor:"HUMAN",output:{humanDisposition:decision,financialEffect:false,verifiedVendorAcceptance:false,tradeEvidenceStillUnverified:true}});
     advanced.push(t.id);
     await this._event(db,caseId,"HUMAN_TASK_RESOLVED",actor,prefix+":JOURNAL",{taskId:t.id,disposition:decision,financialEffect:false});
    }
   }
   if(state&&(executionUpdated||advanced.length))await db.query("UPDATE vd_task_snapshots SET state=$3::jsonb,version=$4,updated_at=now() WHERE workspace_id=$1 AND case_id=$2",
    [this.workspace,caseId,JSON.stringify(state),state.version]);
   await this._event(db,caseId,"HUMAN_CASE_REVIEWED",actor,reviewKey,
    {decision,rationale:rationale.trim(),resolvedTaskIds:advanced,terminal,financialEffect:false,verifiedVendorAcceptance:false});
   await db.query("UPDATE vd_cases SET updated_at=now() WHERE workspace_id=$1 AND case_id=$2",[this.workspace,caseId]);
   return {caseId,decision,reviewed:true,terminal,resolvedTaskIds:advanced,closed:false};
  });
 }
 async closeGmailCase(caseId,{actor,rationale}={}){
  if(!/^VD-[A-Za-z0-9-]{5,80}$/.test(String(caseId||"")))throw Error("INVALID_CASE_ID");
  if(typeof rationale!=="string"||rationale.trim().length<12||rationale.length>600)throw Error("CLOSURE_RATIONALE_REQUIRED");
  if(typeof actor!=="string"||actor.length<5||actor.length>254)throw Error("REVIEWER_REQUIRED");
  return this._tx(async db=>{
   const rows=await db.query("SELECT status FROM vd_cases WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[this.workspace,caseId]);
   if(!rows.rows.length)throw Error("CASE_NOT_FOUND");
   if(rows.rows[0].status==="CLOSED")return {caseId,status:"CLOSED",idempotent:true};
   const gmail=await db.query("SELECT 1 FROM vd_messages WHERE workspace_id=$1 AND case_id=$2 AND source='GMAIL' LIMIT 1",[this.workspace,caseId]);
   if(!gmail.rows.length)throw Error("NOT_GMAIL_CASE");
   const review=await db.query("SELECT payload FROM vd_events WHERE workspace_id=$1 AND case_id=$2 AND type='HUMAN_CASE_REVIEWED' ORDER BY event_id DESC LIMIT 1",[this.workspace,caseId]);
   if(!review.rows.length||!["NO_CLAIM_REQUIRED","TEST_SCENARIO_COMPLETE"].includes(review.rows[0].payload?.decision))throw Error("CLOSURE_REQUIRES_TERMINAL_HUMAN_REVIEW");
   const current=await db.query("SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[this.workspace,caseId]);
   if(current.rows[0]?.state?.lifecycle)throw Error("LIFECYCLE_ROUTE_REQUIRED");
   if(current.rows[0]?.state?.execution&&current.rows[0].state.execution.stage!=="CLOSED")
    throw Error("CLOSURE_REQUIRES_COMPLETED_COMMON_EXECUTION");
   if((current.rows[0]?.state?.tasks||[]).some(t=>["WAIT_HUMAN","READY","RUNNING"].includes(t.state)))throw Error("CLOSURE_REQUIRES_COMPLETED_TASKS");
   await db.query("UPDATE vd_cases SET status='CLOSED',updated_at=now() WHERE workspace_id=$1 AND case_id=$2",[this.workspace,caseId]);
   await this._event(db,caseId,"CASE_CLOSED",actor,this.workspace+":"+caseId+":CLOSED",
    {rationale:rationale.trim(),disposition:review.rows[0].payload.decision,financialEffect:false,externalSettlement:false,apHandover:false});
   return {caseId,status:"CLOSED",closed:true};
  });
 }
 // A bounded AI suggestion is advisory only, never a workflow or financial action.
 // The mailbox scope is checked by the caller and checked again here.
 async recordGmailAgentProposal(caseId,{actor,agent,outcome,sourceMessageIds=[]}={}){
  if(!/^VD-[A-Za-z0-9-]{5,80}$/.test(String(caseId||"")))throw Error("INVALID_CASE_ID");
  if(!["intake","evidence","dispute","case_management","hitl_briefing"].includes(agent))throw Error("INVALID_AGENT");
  if(typeof actor!=="string"||actor.length<5||actor.length>254)throw Error("REVIEWER_REQUIRED");
  if(!outcome||!["AI_PROPOSAL","DETERMINISTIC_FALLBACK"].includes(outcome.mode))throw Error("INVALID_AGENT_RESULT");
  if(outcome.appliedActions?.length||outcome.requiresHumanReview===false)throw Error("AGENT_ACTION_NOT_ALLOWED");
  return this._tx(async db=>{
   const exists=await db.query("SELECT status FROM vd_cases WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[this.workspace,caseId]);
   if(!exists.rows.length)throw Error("CASE_NOT_FOUND");
   if(exists.rows[0].status==="CLOSED")throw Error("CASE_ALREADY_CLOSED");
   const gmail=await db.query("SELECT 1 FROM vd_messages WHERE workspace_id=$1 AND case_id=$2 AND source='GMAIL' LIMIT 1",[this.workspace,caseId]);
   if(!gmail.rows.length)throw Error("NOT_GMAIL_CASE");
   const eventKey=this.workspace+":"+caseId+":AGENT:"+crypto.randomUUID();
   const payload={agentId:agent,mode:outcome.mode,provider:outcome.provider||null,model:outcome.model||null,
    runId:outcome.runId||null,reason:outcome.reason||null,proposal:outcome.proposal||null,
    sourceMessageIds:sourceMessageIds.slice(0,10),requiresHumanReview:true,financialEffect:false,
    executedFinancialActions:0};
   await this._event(db,caseId,"AGENT_CASE_PROPOSAL",actor,eventKey,payload);
   await db.query("UPDATE vd_cases SET updated_at=now() WHERE workspace_id=$1 AND case_id=$2",[this.workspace,caseId]);
   return {caseId,agent,mode:outcome.mode,reason:outcome.reason||null,runId:outcome.runId||null,
    proposal:outcome.proposal,requiresHumanReview:true,financialEffect:false};
  });
 }

 // All intake channels register into the same persisted case/workstep snapshot.
 // No ERP, Gmail send, external vendor call or unreviewed financial posting occurs.
 async startCaseProcessing({channel,sourceId,caseId,batch=null,candidate=null,verifiedSourceRefs=[],actor="INTAKE_ADAPTER"}={}){
  const session=commonProcessing.register({channel,sourceId,caseId,batch,candidate,verifiedSourceRefs});
  if(typeof actor!=="string"||actor.length<3||actor.length>120)throw Error("INVALID_SOURCE_ACTOR");
  const normalizedVendor=String(batch?.vendor||candidate?.vendor||"Vendor not yet verified").slice(0,120);
  const status=["INTAKE_HOLD","EVIDENCE_HOLD","RULE_OR_POLICY_HOLD"].includes(session.stage)?"INTAKE_HOLD":"OPEN";
  return this._tx(async db=>{
   const existing=await db.query("SELECT vendor,status FROM vd_cases WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[this.workspace,caseId]);
   if(!existing.rows.length){
    if(channel==="EMAIL")throw Error("EMAIL_MUST_USE_MAIL_INTAKE");
    await db.query("INSERT INTO vd_cases(workspace_id,case_id,vendor,vendor_key,status,first_subject) VALUES($1,$2,$3,$4,$5,$6)",
     [this.workspace,caseId,normalizedVendor,normalizedVendor.toLowerCase(),status,"Registered via "+channel]);
    await this._event(db,caseId,"CASE_CREATED",actor,this.workspace+":"+caseId+":CREATE",
     {channel,sourceId,fromSyntheticFixture:false,financialEffect:false});
   }else if(channel==="EMAIL"){
    const scope=await db.query("SELECT 1 FROM vd_messages WHERE workspace_id=$1 AND case_id=$2 AND source='GMAIL' AND message_id=$3 LIMIT 1",
     [this.workspace,caseId,sourceId]);
    if(!scope.rows.length)throw Error("EMAIL_SOURCE_NOT_FOUND");
   }else if(existing.rows[0].status==="CLOSED")throw Error("CASE_ALREADY_CLOSED");
   const snap=await db.query("SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",
    [this.workspace,caseId]);
   let state=snap.rows[0]?.state||taskRuntime.create(caseId);
   if(state.execution){
    if(state.execution.origin.channel===channel&&state.execution.origin.sourceId===sourceId)
     return {...commonProcessing.project(state.execution),idempotent:true};
    throw Error("CASE_EXECUTION_ALREADY_REGISTERED");
   }
   if(!state.tasks.some(t=>t.agentId==="intake")){
    const id=caseId+":CLASSIFY";
    state=taskRuntime.dispatch(state,{type:"PROPOSE",key:id+":REGISTRATION",taskId:id,agentId:"intake",
     actor:"ORCHESTRATOR",inputRefs:(batch?.documents||[]).map(d=>d.ref),handoffTo:"CASE_EXECUTION"});
    state=taskRuntime.dispatch(state,{type:"COMPLETE",key:id+":COMPLETED",taskId:id,agentId:"intake",
     actor:"intake",output:{candidateClaimType:batch?.claimType||candidate?.claimType||"UNKNOWN",
      modelUsed:false,verifiedTradeEvidence:false,sourceChannel:channel}});
   }
   // An existing Gmail evidence hold is retained. Otherwise create a persisted
   // reviewable task for the current non-automatable stage.
   state=this._syncCommonHumanTask(state,session);
   state.execution=session;
   await db.query("INSERT INTO vd_task_snapshots(workspace_id,case_id,state,version) VALUES($1,$2,$3::jsonb,$4) "+
    "ON CONFLICT(workspace_id,case_id) DO UPDATE SET state=EXCLUDED.state,version=EXCLUDED.version,updated_at=now()",
    [this.workspace,caseId,JSON.stringify(state),state.version]);
   await db.query("UPDATE vd_cases SET status=$3,updated_at=now() WHERE workspace_id=$1 AND case_id=$2",
    [this.workspace,caseId,status]);
   await this._event(db,caseId,"COMMON_PROCESSING_STARTED",actor,
    this.workspace+":"+caseId+":COMMON:"+channel+":"+sourceId,
    {channel,sourceId,stage:session.stage,blocker:session.blocker,postingGate:session.stage==="POSTING_HUMAN_REQUIRED",
     verifiedRefs:session.evidenceRefs,modelUsed:false,executedFinancialActions:0});
   return {...commonProcessing.project(session),idempotent:false};
  });
 }
 _syncCommonHumanTask(state,session){
  const required=["INTAKE_HOLD","EVIDENCE_HOLD","RULE_OR_POLICY_HOLD","POSTING_HUMAN_REQUIRED"].includes(session.stage);
  if(!required)return state;
  const isPosting=session.stage==="POSTING_HUMAN_REQUIRED";
  const active=state.tasks.find(t=>t.state==="WAIT_HUMAN");
  if(active){
   if(!isPosting||active.id.includes(":POSTING:"))return state;
   // The evidence hold will be resolved by the human decision caller before
   // this method is invoked; do not silently replace an unresolved task.
   return state;
  }
  const id=session.caseId+(isPosting?":POSTING:":":HUMAN:")+session.version;
  const agentId=isPosting?"debit_preparation":"evidence";
  state=taskRuntime.dispatch(state,{type:"PROPOSE",key:id+":PROPOSE",taskId:id,agentId,actor:"ORCHESTRATOR",
   inputRefs:session.evidenceRefs,handoffTo:isPosting?"FINANCIAL_PROCESSOR":"HUMAN_PROCESSOR"});
  state=taskRuntime.dispatch(state,{type:"ESCALATE",key:id+":ESCALATE",taskId:id,actor:agentId,
   reason:session.blocker||"HUMAN_DECISION_REQUIRED"});
  return state;
 }
 async advanceCaseProcessing(caseId,{type,key,expectedVersion,actor,role,rationale,...rest}={}){
  if(!/^[A-Za-z0-9_-]{3,48}$/.test(String(caseId||"")))throw Error("INVALID_CASE_ID");
  const input={type,key,expectedVersion,actor,role,rationale,...rest};
  return this._tx(async db=>{
   const row=await db.query("SELECT status FROM vd_cases WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",
    [this.workspace,caseId]);
   if(!row.rows.length)throw Error("CASE_NOT_FOUND");
   const snap=await db.query("SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",
    [this.workspace,caseId]);
   if(snap.rows[0]?.state?.lifecycle)throw Error("LIFECYCLE_ROUTE_REQUIRED");
   if(!snap.rows.length||!snap.rows[0].state?.execution)throw Error("COMMON_EXECUTION_NOT_STARTED");
   let state=snap.rows[0].state;
   const previous=state.execution;
   const next=commonProcessing.applyHuman(previous,input);
   if(next.version===previous.version)return {...commonProcessing.project(next),idempotent:true};
   // The prior human hold is resolved only when a decision actually advances
   // the common engine. REQUEST_EVIDENCE/ESCALATE do not pretend completion.
   if(next.stage!==previous.stage&&!["REQUEST_EVIDENCE","ESCALATE"].includes(type)){
    for(const task of state.tasks.filter(t=>t.state==="WAIT_HUMAN")){
     const prefix=caseId+":COMMON:"+key+":TASK:"+task.id;
     state=taskRuntime.dispatch(state,{type:"REVIEW_APPROVE",key:prefix+":REVIEW",taskId:task.id,
      actor:"HUMAN",rationale:String(rationale||"").trim()});
     state=taskRuntime.dispatch(state,{type:"RESUME",key:prefix+":RESUME",taskId:task.id,actor:"ORCHESTRATOR"});
     state=taskRuntime.dispatch(state,{type:"COMPLETE",key:prefix+":COMPLETE",taskId:task.id,actor:"HUMAN",
      output:{disposition:type,verifiedTradeEvidence:type==="VERIFY_EVIDENCE"||type==="CORRECT_EVIDENCE",
       financialEffect:type==="AUTHORIZE_MOCK_POSTING",mockOnly:true}});
    }
   }
   state=this._syncCommonHumanTask(state,next);
   state.execution=next;
   const status=next.stage==="CLOSED"?"CLOSED":["INTAKE_HOLD","EVIDENCE_HOLD","RULE_OR_POLICY_HOLD"].includes(next.stage)?"INTAKE_HOLD":"OPEN";
   await db.query("UPDATE vd_task_snapshots SET state=$3::jsonb,version=$4,updated_at=now() WHERE workspace_id=$1 AND case_id=$2",
    [this.workspace,caseId,JSON.stringify(state),state.version]);
   await db.query("UPDATE vd_cases SET status=$3,updated_at=now() WHERE workspace_id=$1 AND case_id=$2",
    [this.workspace,caseId,status]);
   await this._event(db,caseId,"COMMON_HUMAN_WORKSTEP",actor,this.workspace+":"+caseId+":COMMON:"+key,
    {type,role,rationale,from:previous.stage,to:next.stage,version:next.version,
     postingAuthorization:next.runtime?.postingAuthorization||null,financialEffect:false,
     mockOnly:type==="AUTHORIZE_MOCK_POSTING"});
   return {...commonProcessing.project(next),idempotent:false};
  });
 }
 async executeTask(caseId,event){
  return this._tx(async c=>{
   const workspace=this.workspace;
   const v=await c.query("SELECT case_id FROM vd_cases WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[workspace,caseId]);
   if(!v.rows.length)throw Error("UNKNOWN_CASE");
   const q=await c.query("SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[workspace,caseId]);
   const prior=q.rows.length?q.rows[0].state:taskRuntime.create(caseId);
   const next=taskRuntime.dispatch(prior,event);
   if(next!==prior){
    await c.query(`INSERT INTO vd_task_snapshots(workspace_id,case_id,state,version,updated_at) VALUES($1,$2,$3::jsonb,$4,now())
      ON CONFLICT(workspace_id,case_id) DO UPDATE SET state=EXCLUDED.state,version=EXCLUDED.version,updated_at=now()`,[workspace,caseId,JSON.stringify(next),next.version]);
    await this._event(c,caseId,"TASK_"+event.type,event.actor,workspace+":"+caseId+":TASK:"+event.key,{taskId:event.taskId,reason:event.reason||null,rationale:event.rationale||null});
   }
   return {...taskRuntime.inspection(next),idempotent:next===prior,persistence:"POSTGRES"};
  });
 }
 async getCase(caseId,{cursor=0,limit=50}={}){
  if(!Number.isSafeInteger(cursor)||cursor<0||!Number.isSafeInteger(limit)||limit<1||limit>200)throw Error("INVALID_PAGE");
  const w=this.workspace;
  const base=await this.pool.query("SELECT c.case_id,c.vendor,COALESCE(r.snapshot->>'status',c.status) AS status,c.status AS ledger_status,c.message_count,c.created_at,c.updated_at FROM vd_cases c LEFT JOIN vd_demo_replays r USING(workspace_id,case_id) WHERE c.workspace_id=$1 AND c.case_id=$2",[w,caseId]);
  if(!base.rows.length)return null;
  const messages=await this.pool.query("SELECT message_seq,source,message_id,subject,body,summary,refs,thread_id,sent_at,indexed_at FROM vd_messages WHERE workspace_id=$1 AND case_id=$2 AND message_seq>$3 ORDER BY message_seq LIMIT $4",[w,caseId,cursor,limit]);
  const events=await this.pool.query("SELECT event_id,type,actor,payload,created_at FROM vd_events WHERE workspace_id=$1 AND case_id=$2 ORDER BY event_id DESC LIMIT $3",[w,caseId,limit]);
  const tasks=await this.pool.query("SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2",[w,caseId]);
  const last=messages.rows.at(-1);
  return {...base.rows[0],messages:messages.rows,events:events.rows,tasks:tasks.rows[0]?.state?.tasks||[],execution:tasks.rows[0]?.state?.execution?commonProcessing.project(tasks.rows[0].state.execution):null,nextCursor:messages.rows.length===limit?Number(last.message_seq):null,persistence:"POSTGRES"};
 }

 async persistSyntheticReplay({key,actions=[],expectedRevision=0}={}){
  if(typeof key!=="string"||key==="CUSTOM"||!Array.isArray(actions)||actions.length>24||
     !Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error("INVALID_REPLAY_REQUEST");
  const demo=require("../../api/workbench").result(key,actions);
  if(!demo.synthetic||!demo.nonPersistent||typeof demo.id!=="string"||
     !/^[A-Za-z0-9_-]{2,200}$/.test(demo.id))throw Error("INVALID_REPLAY_PROJECTION");
  const w=this.workspace,caseId=demo.id,actor="SYNTHETIC_DEMO_OPERATOR";
  return this._tx(async client=>{
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["VD:DEMO:"+w+":"+caseId]);
    const prior=await client.query("SELECT scenario_key,actions,replay_revision,event_count FROM vd_demo_replays WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[w,caseId]);
    const prev=prior.rows[0];
    if(prev&&prev.scenario_key!==key)throw Error("REPLAY_SCENARIO_CONFLICT");
    const priorActions=prev?.actions||[];
    if(!Array.isArray(priorActions)||JSON.stringify(actions.slice(0,priorActions.length))!==JSON.stringify(priorActions))throw Error("REPLAY_HISTORY_CONFLICT");
    if(prev&&JSON.stringify(actions)===JSON.stringify(priorActions))return {caseId,replayRevision:Number(prev.replay_revision),eventCount:Number(prev.event_count),idempotent:true,persistence:"POSTGRES_SYNTHETIC"};
    if(expectedRevision!==Number(prev?.replay_revision||0))throw Error("STALE_REPLAY_REVISION");
    const events=demo.events||[],start=Number(prev?.event_count||0);
    if(events.length<start||events.length>500)throw Error("INVALID_REPLAY_EVENT_SEQUENCE");
    if(!prev)await client.query("INSERT INTO vd_cases(workspace_id,case_id,vendor,vendor_key,status,first_subject) VALUES($1,$2,$3,$4,'OPEN',$5) ON CONFLICT(workspace_id,case_id) DO NOTHING",[w,caseId,String(demo.vendor).slice(0,120),String(demo.vendor).toUpperCase().replace(/[^A-Z0-9]/g,""),"Synthetic "+key]);
    for(let i=start;i<events.length;i++){
      const e=events[i],eventKey="DEMO:"+caseId+":"+(i+1);
      await client.query("INSERT INTO vd_events(workspace_id,case_id,type,actor,event_key,payload) VALUES($1,$2,$3,$4,$5,$6::jsonb) ON CONFLICT(workspace_id,event_key) DO NOTHING",[w,caseId,String(e.type||"UNKNOWN").slice(0,80),actor,eventKey,JSON.stringify({source:"DETERMINISTIC_SYNTHETIC_REPLAY",before:e.before||null,after:e.after||null,reason:e.reason||null,evidenceRefs:e.evidenceRefs||[],ruleId:demo.ruleId||null,revision:e.revision||null,mock:true})]);
    }
    const nextRevision=Number(prev?.replay_revision||0)+1;
    await client.query(`INSERT INTO vd_demo_replays(workspace_id,case_id,scenario_key,actions,replay_revision,event_count,snapshot,updated_at)
      VALUES($1,$2,$3,$4::jsonb,$5,$6,$7::jsonb,now())
      ON CONFLICT(workspace_id,case_id) DO UPDATE SET actions=EXCLUDED.actions,replay_revision=EXCLUDED.replay_revision,event_count=EXCLUDED.event_count,snapshot=EXCLUDED.snapshot,updated_at=now()`,[w,caseId,key,JSON.stringify(actions),nextRevision,events.length,JSON.stringify({status:demo.status,owner:demo.owner,queue:demo.queue,states:demo.states,money:demo.money,apPacket:demo.apPacket,settlement:"EXTERNAL_UNCONFIRMED",synthetic:true})]);
    return {caseId,replayRevision:nextRevision,eventCount:events.length,eventsAppended:events.length-start,idempotent:false,persistence:"POSTGRES_SYNTHETIC",externalFinancialWrites:false};
  });
 }

 async getSyntheticReplay(caseId){
  if(typeof caseId!=="string"||!/^[A-Za-z0-9_-]{2,200}$/.test(caseId))throw Error("INVALID_CASE_ID");
  const q=await this.pool.query("SELECT scenario_key,actions,replay_revision,event_count,snapshot,updated_at FROM vd_demo_replays WHERE workspace_id=$1 AND case_id=$2",[this.workspace,caseId]);
  if(!q.rows.length)return null;
  const r=q.rows[0];
  return {caseId,key:r.scenario_key,actions:r.actions,replayRevision:Number(r.replay_revision),eventCount:Number(r.event_count),status:r.snapshot?.status||null,owner:r.snapshot?.owner||null,updatedAt:r.updated_at,synthetic:true,persistence:"POSTGRES"};
 }
 async listSyntheticReplays({limit=50}={}){
  if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error("INVALID_PAGE");
  const q=await this.pool.query("SELECT case_id,scenario_key,replay_revision,event_count,snapshot,updated_at FROM vd_demo_replays WHERE workspace_id=$1 ORDER BY updated_at DESC,case_id LIMIT $2",[this.workspace,limit]);
  return {items:q.rows.map(r=>({caseId:r.case_id,key:r.scenario_key,replayRevision:Number(r.replay_revision),eventCount:Number(r.event_count),status:r.snapshot?.status||null,owner:r.snapshot?.owner||null,updatedAt:r.updated_at,synthetic:true})),source:"LIVE_POSTGRES_SYNTHETIC_REPLAY",nextCursor:null};
 }
 async caseTwin(caseId,{cursor=0,limit=100}={}){
  if(typeof caseId!=="string"||!caseId||caseId.length>250||!Number.isSafeInteger(cursor)||cursor<0||!Number.isSafeInteger(limit)||limit<1||limit>200)throw Error("INVALID_TWIN_PAGE");
  const w=this.workspace;
  const [base,events,tasks,attachments,outputs,replay]=await Promise.all([
   this.pool.query("SELECT c.case_id,c.vendor,COALESCE(r.snapshot->>'status',c.status) AS status,c.status AS ledger_status,c.message_count,c.created_at,c.updated_at FROM vd_cases c LEFT JOIN vd_demo_replays r USING(workspace_id,case_id) WHERE c.workspace_id=$1 AND c.case_id=$2",[w,caseId]),
   this.pool.query("SELECT event_id,type,actor,event_key,payload,created_at FROM vd_events WHERE workspace_id=$1 AND case_id=$2 AND event_id>$3 ORDER BY event_id LIMIT $4",[w,caseId,cursor,limit]),
   this.pool.query("SELECT state,version,updated_at FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2",[w,caseId]),
   this.pool.query("SELECT source_message_id,attachment_id,filename,mime_type,size_bytes,sha256,inspection_status FROM vd_gmail_attachments WHERE workspace_id=$1 AND case_id=$2 ORDER BY source_message_id,attachment_id LIMIT 100",[w,caseId]),
   this.pool.query("SELECT approval_id,subject,status,approved_at,created_at,gmail_message_id FROM vd_gmail_outbox WHERE workspace_id=$1 AND case_id=$2 ORDER BY created_at DESC LIMIT 100",[w,caseId]),
   this.pool.query("SELECT replay_revision,snapshot,updated_at FROM vd_demo_replays WHERE workspace_id=$1 AND case_id=$2",[w,caseId])
  ]);
  if(!base.rows.length)return null;
  const entries=events.rows.map(row=>({
    eventId:Number(row.event_id),type:row.type,actor:row.actor,at:row.created_at,
    eventKey:row.event_key,evidence:row.payload?.inputRefs||row.payload?.evidenceRefs||[],
    recordedPayload:row.payload,source:"ACTUAL_PERSISTED_EVENT"
  }));
  return {case:base.rows[0],events:entries,taskSnapshot:tasks.rows[0]?.state||null,
    taskVersion:tasks.rows[0]?.version||0,attachments:attachments.rows,outbound:outputs.rows,
    syntheticFinancialSnapshot:replay.rows[0]?.snapshot?{version:Number(replay.rows[0].replay_revision),money:replay.rows[0].snapshot.money||null,status:replay.rows[0].snapshot.status||null,postingStatus:"NOT_POSTED",settlement:"EXTERNAL_UNCONFIRMED",provenance:"SYNTHETIC_DETERMINISTIC_REPLAY"}:null,
    nextCursor:entries.length===limit?entries.at(-1).eventId:null,
    financialPositionProjected:false,fullProcessTwin:false,
    source:"LIVE_POSTGRES_CASE_EVENT_JOURNAL"};
 }


 /** Governed, source-attributed correction signal for agent-quality assessment. */
 async recordAgentFeedback({caseId,agentId,category,reason,reviewer="Authorized Demo Operator",eventKey}={}){
  if(!/^[A-Za-z0-9_-]{2,200}$/.test(String(caseId||"")))throw Error("INVALID_FEEDBACK_CASE");
  if(!/^[a-z][a-z0-9_]{2,65}$/.test(String(agentId||"")))throw Error("INVALID_FEEDBACK_AGENT");
  if(!["MODEL_ERROR","SOURCE_EVIDENCE","RULE_AMBIGUITY","DISCRETIONARY_EDIT"].includes(category))throw Error("INVALID_FEEDBACK_CATEGORY");
  if(typeof reason!=="string"||reason.trim().length<12||reason.length>800)throw Error("INVALID_FEEDBACK_REASON");
  if(!/^[A-Za-z0-9_-]{12,100}$/.test(String(eventKey||"")))throw Error("INVALID_FEEDBACK_EVENT_KEY");
  return this._tx(async db=>{
   const exists=await db.query("SELECT 1 FROM vd_cases WHERE workspace_id=$1 AND case_id=$2",[this.workspace,caseId]);
   if(!exists.rowCount)throw Error("UNKNOWN_CASE");
   const key="FEEDBACK:"+eventKey;
   const found=await db.query("SELECT payload FROM vd_events WHERE workspace_id=$1 AND event_key=$2",[this.workspace,key]);
   if(found.rowCount)return {caseId,eventKey,recorded:true,idempotent:true,category};
   await db.query("INSERT INTO vd_events(workspace_id,case_id,type,actor,event_key,payload) VALUES($1,$2,'AGENT_FEEDBACK_RECORDED',$3,$4,$5::jsonb)",[this.workspace,caseId,reviewer,key,JSON.stringify({agentId,category,reason:reason.trim(),financialEffect:false})]);
   return {caseId,eventKey,recorded:true,idempotent:false,category};
  });
 }
 async agentFeedbackSummary(){
  const q=await this.pool.query("SELECT payload->>'agentId' AS agent_id,payload->>'category' AS category,count(*)::int AS count FROM vd_events WHERE workspace_id=$1 AND type='AGENT_FEEDBACK_RECORDED' GROUP BY 1,2 ORDER BY 1,2",[this.workspace]);
  return {source:"PERSISTED_HUMAN_FEEDBACK_EVENTS",items:q.rows,observationsOnly:true,qualityScoreCalculated:false};
 }
 /** Serial, durable, revision-bound human authorization; never connects to an ERP. */
 async mockPostingStatus(caseId){
  if(!/^[A-Za-z0-9_-]{2,200}$/.test(String(caseId||"")))throw Error("INVALID_CASE_ID");
  const w=this.workspace;
  const q=await this.pool.query("SELECT replay_revision,snapshot FROM vd_demo_replays WHERE workspace_id=$1 AND case_id=$2",[w,caseId]);
  if(!q.rows.length)return {caseId,status:"NOT_PERSISTED",mock:true,externalPosting:false};
  const revision=Number(q.rows[0].replay_revision);
  let packet;try{packet=postingPacket(caseId,revision,q.rows[0].snapshot);}catch{return {caseId,replayRevision:revision,status:"NOT_ELIGIBLE",mock:true,externalPosting:false};}
  const authKey="MOCK_AUTH:"+caseId+":"+revision,postKey="MOCK_COMMIT:"+caseId+":"+revision;
  const events=await this.pool.query("SELECT type,event_key,actor,payload,created_at FROM vd_events WHERE workspace_id=$1 AND case_id=$2 AND event_key=ANY($3::text[]) ORDER BY event_id",[w,caseId,[authKey,postKey]]);
  const authorized=events.rows.find(e=>e.event_key===authKey&&e.payload?.packetDigest===packet.digest);
  const confirmed=events.rows.find(e=>e.event_key===postKey&&e.payload?.packetDigest===packet.digest);
  return {caseId,replayRevision:revision,packet,status:confirmed?"MOCK_POSTED":authorized?"AUTHORIZED":"AWAITING_HUMAN",authorization:authorized?{actor:authorized.actor,at:authorized.created_at,rationale:authorized.payload.reason}:null,mock:true,externalPosting:false};
 }
 async authorizeMockPosting({caseId,expectedRevision,reason,reviewer}={}){
  if(typeof reviewer!=="string"||!/^[\w .@-]{4,90}$/.test(reviewer))throw Error("POSTING_REVIEWER_INVALID");
  const rationale=approvalReason(reason),w=this.workspace;
  return this._tx(async db=>{
   await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["VD:POSTING:"+w+":"+caseId]);
   const q=await db.query("SELECT replay_revision,snapshot FROM vd_demo_replays WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[w,caseId]);
   if(!q.rows.length)throw Error("POSTING_CASE_NOT_PERSISTED");
   const current=Number(q.rows[0].replay_revision);
   if(current!==expectedRevision)throw Error("STALE_POSTING_REVISION");
   const packet=postingPacket(caseId,current,q.rows[0].snapshot);
   const key="MOCK_AUTH:"+caseId+":"+current,postKey="MOCK_COMMIT:"+caseId+":"+current;
   const posted=await db.query("SELECT 1 FROM vd_events WHERE workspace_id=$1 AND case_id=$2 AND event_key=$3",[w,caseId,postKey]);
   if(posted.rowCount)throw Error("POSTING_ALREADY_CONFIRMED");
   const payload={packetDigest:packet.digest,packet,reason:rationale,mock:true,externalFinancialWrite:false,reviewedBy:reviewer};
   const existing=await db.query("SELECT payload,actor FROM vd_events WHERE workspace_id=$1 AND case_id=$2 AND event_key=$3",[w,caseId,key]);
   if(existing.rowCount){
    if(existing.rows[0].payload?.packetDigest!==packet.digest)throw Error("POSTING_AUTHORIZATION_CONFLICT");
    return {caseId,replayRevision:current,status:"AUTHORIZED",idempotent:true,reviewedBy:existing.rows[0].actor,packet};
   }
   await db.query("INSERT INTO vd_events(workspace_id,case_id,type,actor,event_key,payload) VALUES($1,$2,'MOCK_POSTING_AUTHORIZED',$3,$4,$5::jsonb)",[w,caseId,reviewer,key,JSON.stringify(payload)]);
   return {caseId,replayRevision:current,status:"AUTHORIZED",idempotent:false,reviewedBy:reviewer,packet};
  });
 }
 async commitMockPosting({caseId,expectedRevision,actor="Synthetic Authorized Operator"}={}){
  const w=this.workspace;
  return this._tx(async db=>{
   await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["VD:POSTING:"+w+":"+caseId]);
   const q=await db.query("SELECT replay_revision,snapshot FROM vd_demo_replays WHERE workspace_id=$1 AND case_id=$2 FOR UPDATE",[w,caseId]);
   if(!q.rows.length)throw Error("POSTING_CASE_NOT_PERSISTED");
   const current=Number(q.rows[0].replay_revision);
   if(current!==expectedRevision)throw Error("STALE_POSTING_REVISION");
   const packet=postingPacket(caseId,current,q.rows[0].snapshot);
   const authKey="MOCK_AUTH:"+caseId+":"+current,postKey="MOCK_COMMIT:"+caseId+":"+current;
   const events=await db.query("SELECT event_key,actor,payload FROM vd_events WHERE workspace_id=$1 AND case_id=$2 AND event_key=ANY($3::text[])",[w,caseId,[authKey,postKey]]);
   const auth=events.rows.find(e=>e.event_key===authKey&&e.payload?.packetDigest===packet.digest);
   if(!auth)throw Error("HUMAN_POSTING_AUTHORIZATION_REQUIRED");
   const prior=events.rows.find(e=>e.event_key===postKey);
   if(prior){
    if(prior.payload?.packetDigest!==packet.digest)throw Error("POSTING_PAYLOAD_CONFLICT");
    return {caseId,replayRevision:current,status:"MOCK_POSTED",idempotent:true,externalPosting:false,packet};
   }
   await db.query("INSERT INTO vd_events(workspace_id,case_id,type,actor,event_key,payload) VALUES($1,$2,'MOCK_POSTING_CONFIRMED',$3,$4,$5::jsonb)",[w,caseId,actor,postKey,JSON.stringify({packetDigest:packet.digest,packet,authorizationKey:authKey,approvedBy:auth.actor,mock:true,externalFinancialWrite:false})]);
   return {caseId,replayRevision:current,status:"MOCK_POSTED",idempotent:false,externalPosting:false,packet};
  });
 }
 async listOutputs(caseId){
  if(typeof caseId!=="string"||!/^[A-Za-z0-9_-]{2,48}$/.test(caseId))throw Error("INVALID_CASE_ID");
  const w=this.workspace;
  const [demo,gmail]=await Promise.all([
   this.pool.query("SELECT replay_revision,snapshot,updated_at FROM vd_demo_replays WHERE workspace_id=$1 AND case_id=$2",[w,caseId]),
   this.pool.query("SELECT approval_id,mailbox,recipient,subject,body,status,approved_by,approved_at,created_at,gmail_message_id FROM vd_gmail_outbox WHERE workspace_id=$1 AND case_id=$2 ORDER BY created_at DESC LIMIT 100",[w,caseId])
  ]);
  const outputs=[];
  const r=demo.rows[0],p=r?.snapshot?.apPacket;
  if(p)outputs.push({id:caseId+":AP:v"+r.replay_revision,kind:"AP_HANDOVER",version:Number(r.replay_revision),status:"PREPARED_NOT_POSTED",createdAt:r.updated_at,creator:"DETERMINISTIC_SYNTHETIC_ENGINE",data:p,synthetic:true,financialPosting:false,settlement:"EXTERNAL_UNCONFIRMED"});
  for(const item of gmail.rows)outputs.push({id:item.approval_id,kind:"VENDOR_COMMUNICATION",version:1,status:item.status,createdAt:item.created_at,approvedBy:item.approved_by,approvedAt:item.approved_at,gmailMessageId:item.gmail_message_id,mailbox:item.mailbox,recipient:item.recipient,subject:item.subject,body:item.body,externalSendConfirmed:item.status==="SENT",financialPosting:false});
  return {caseId,outputs,source:"LIVE_POSTGRES_OUTPUT_REGISTRY",financialSettlementPerformed:false};
 }
 async dashboard(){
  const w=this.workspace;
  const [counts,messages,tasks]=await Promise.all([
   this.pool.query("SELECT COALESCE(r.snapshot->>'status',c.status) AS status,count(*)::int AS count FROM vd_cases c LEFT JOIN vd_demo_replays r USING(workspace_id,case_id) WHERE c.workspace_id=$1 GROUP BY 1 ORDER BY 1",[w]),
   this.pool.query("SELECT count(*)::int AS count FROM vd_messages WHERE workspace_id=$1",[w]),
   this.pool.query("SELECT count(*)::int AS count FROM vd_task_snapshots WHERE workspace_id=$1",[w])
  ]);
  const statuses=Object.fromEntries(counts.rows.map(r=>[r.status,Number(r.count)]));
  return {source:"LIVE_POSTGRES_CORRESPONDENCE_LEDGER",workspace:w,cases:Object.values(statuses).reduce((a,b)=>a+b,0),statuses,messages:Number(messages.rows[0]?.count||0),caseTaskSnapshots:Number(tasks.rows[0]?.count||0),financialPositionsProjected:false};
 }
 async exceptions({limit=50}={}){
  if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error("INVALID_PAGE");
  const q=await this.pool.query("SELECT c.case_id,c.vendor,COALESCE(r.snapshot->>'status',c.status) AS status,c.message_count,c.updated_at FROM vd_cases c LEFT JOIN vd_demo_replays r USING(workspace_id,case_id) WHERE c.workspace_id=$1 AND (c.status IN ('INTAKE_HOLD','HITL_CORRELATION') OR r.snapshot->>'status' IN ('ESCALATED_HITL','SOURCE_OR_RULE_HOLD','DISPUTE_INVESTIGATION','ESCALATION_REJECTED','AP_PARTIAL_HANDOVER_OPEN_BALANCE')) ORDER BY c.updated_at ASC,c.case_id LIMIT $2",[this.workspace,limit]);
  return {cases:q.rows,source:"LIVE_POSTGRES_CORRESPONDENCE_LEDGER",financialPositionsProjected:false};
 }
 async worklist({limit=50}={}){
  if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error("INVALID_PAGE");
  const q=await this.pool.query("SELECT t.case_id,t.state,t.updated_at FROM vd_task_snapshots t JOIN vd_cases c ON c.workspace_id=t.workspace_id AND c.case_id=t.case_id WHERE t.workspace_id=$1 AND c.status<>'CLOSED' ORDER BY t.updated_at DESC LIMIT $2",[this.workspace,limit]);
  const tasks=[];
  for(const row of q.rows)for(const task of row.state?.tasks||[]){
   if(task.state!=="COMPLETED")tasks.push({caseId:row.case_id,taskId:task.id,owner:task.owner,agentId:task.agentId,state:task.state,inputRefs:task.inputRefs,updatedAt:row.updated_at});
  }
  return {tasks,source:"LIVE_POSTGRES_TASK_SNAPSHOTS",actualUserRBAC:false};
 }
 async search(text,{limit=50}={}){
  const term=String(text||"").trim();
  if(term.length<2||term.length>100||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error("INVALID_SEARCH");
  const q=await this.pool.query(
   "SELECT c.case_id,c.vendor,COALESCE(sr.snapshot->>'status',c.status) AS status,c.message_count,c.updated_at FROM vd_cases c LEFT JOIN vd_demo_replays sr USING(workspace_id,case_id) WHERE c.workspace_id=$1 AND "+
   "(position(lower($2) in lower(c.case_id))>0 OR position(lower($2) in lower(c.vendor))>0 OR "+
   "EXISTS(SELECT 1 FROM vd_case_refs r WHERE r.workspace_id=c.workspace_id AND r.case_id=c.case_id AND position(lower($2) in lower(r.ref_value))>0) OR "+
   "EXISTS(SELECT 1 FROM vd_messages m WHERE m.workspace_id=c.workspace_id AND m.case_id=c.case_id AND (position(lower($2) in lower(m.subject))>0 OR position(lower($2) in lower(m.message_id))>0)) OR "+
   "EXISTS(SELECT 1 FROM vd_gmail_attachments a WHERE a.workspace_id=c.workspace_id AND a.case_id=c.case_id AND position(lower($2) in lower(a.filename))>0) OR "+
   "EXISTS(SELECT 1 FROM vd_task_snapshots t WHERE t.workspace_id=c.workspace_id AND t.case_id=c.case_id AND position(lower($2) in lower(t.state::text))>0)) "+

   "ORDER BY c.updated_at DESC,c.case_id LIMIT $3",[this.workspace,term,limit]);
  return {cases:q.rows,source:"LIVE_POSTGRES_CORRESPONDENCE_LEDGER"};
 }

 async listCases({cursor="",limit=50}={}){
  if(typeof cursor!=="string"||cursor.length>50||!Number.isSafeInteger(limit)||limit<1||limit>200)throw Error("INVALID_PAGE");
  const rows=await this.pool.query("SELECT c.case_id,c.vendor,COALESCE(r.snapshot->>'status',c.status) AS status,c.status AS ledger_status,c.message_count,c.updated_at FROM vd_cases c LEFT JOIN vd_demo_replays r USING(workspace_id,case_id) WHERE c.workspace_id=$1 AND c.case_id>$2 ORDER BY c.case_id LIMIT $3",[this.workspace,cursor,limit]);
  return {cases:rows.rows,nextCursor:rows.rows.length===limit?rows.rows.at(-1).case_id:null,persistence:"POSTGRES"};
 }
}
module.exports={PostgresCaseLedger};

