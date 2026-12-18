"use strict";
/** Authenticated demo API for shared PostgreSQL case/email/task ledger.
 * Fails closed until a dedicated DATABASE_URL and DEMO_OPERATOR_TOKEN exist. */
const crypto=require("node:crypto");
const {PostgresCaseLedger}=require("../vendor-debit/core/postgres-case-ledger");
const {tokenEquals}=require("../vendor-debit/core/posting-review");
const access=require("../vendor-debit/core/demo-role-access");
const session=require("../vendor-debit/core/gmail-session");
let pool;
function database(env=process.env){
 if(!env.DATABASE_URL)throw Error("DATABASE_NOT_CONFIGURED");
 if(!pool){const {Pool}=require("pg");pool=new Pool({connectionString:env.DATABASE_URL,max:3,connectionTimeoutMillis:5000,idleTimeoutMillis:10000});}
 return new PostgresCaseLedger(pool,{workspaceId:env.VD_WORKSPACE_ID||"demo"});
}
function authorized(req,secret){
 const candidate=req.headers?.["x-demo-operator-token"]||"";
 if(typeof candidate!=="string"||!secret||typeof secret!=="string")return false;
 const a=Buffer.from(candidate),b=Buffer.from(secret);
 return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
const LIFECYCLE_VIEWS=["lifecycle","lifecycle-status","lifecycle-pdf","lifecycle-archive"];
const LIFECYCLE_TYPES=["LIFECYCLE_CREATE","LIFECYCLE_BO_ADMIT","LIFECYCLE_ACTION","LIFECYCLE_EXTRACT","LIFECYCLE_CLARIFY_SEND","LIFECYCLE_AGENT_NEXT","LIFECYCLE_AUTOPILOT","LIFECYCLE_FO_REPLAY","LIFECYCLE_FO_CONFIRM","LIFECYCLE_RESET","LIFECYCLE_DEMO_EMAIL"];
/** Gmail sign-in opens the lifecycle work queue and nothing else in this API. An access code, if sent, must be right. */
function mailboxPrincipal(req,env){
 if(env.VD_ACCESS_MODE==="role_tokens"||req.headers?.["x-demo-operator-token"])return null;
 const lifecycle=req.method==="GET"?LIFECYCLE_VIEWS.includes(req.query?.view):req.method==="POST"&&LIFECYCLE_TYPES.includes(req.body?.type)&&session.sameOrigin(req,env);
 if(!lifecycle||!session.mailbox(req,env))return null;
 return {role:"mailbox_owner",actor:"Demo mailbox owner",mode:"gmail_session",namedIdentity:false};
}
function createHandler({env=process.env,storeFactory=database,schedulerSweep=require("../vendor-debit/core/lifecycle-auto-coordinator").sweep}={}){
 return async function handler(req,res){
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  if(!env.DATABASE_URL||!(env.VD_ACCESS_MODE==="role_tokens"||env.DEMO_OPERATOR_TOKEN))return res.status(503).json({error:"PERSISTENCE_NOT_CONFIGURED",persistence:"DISABLED"});
  if(req.method==="GET"&&(req.query?.health==="1"||req.url?.includes("health=1"))){
   const verify=req.query?.verify==="1"||/(?:[?&])verify=1(?:&|$)/.test(req.url||"");
   if(!verify)return res.status(200).json({available:true,persistence:"POSTGRES",verified:false,authenticated:false});
   try{
    const store=storeFactory(env);
    // Bounded read-only probe resolves application tables and grants without retrieving case data.
    await store.pool.query("SELECT 1 AS ok FROM public.vd_cases c CROSS JOIN public.vd_events e LIMIT 0");
    return res.status(200).json({available:true,persistence:"POSTGRES",verified:"LIVE_SCHEMA_QUERY",authenticated:false});
   }catch{
    return res.status(503).json({available:false,persistence:"POSTGRES",verified:false,error:"DATABASE_HEALTH_FAILED"});
   }
  }
  // Scheduler uses its own secret and cannot invoke human/finance operations.
  if(req.method==="GET"&&req.query?.view==="autonomy-sweep"){
   if(!env.CRON_SECRET||!tokenEquals(req.headers?.authorization,"Bearer "+env.CRON_SECRET))return res.status(401).json({error:"SCHEDULER_ACCESS_REQUIRED"});
   if(env.VD_LIFECYCLE_AUTONOMY!=="true"||env.AI_ENABLED!=="true")return res.status(200).json({status:"DISABLED"});
   try{
    const store=storeFactory(env);
    const service=new (require("../vendor-debit/core/lifecycle-store").LifecycleStore)(store,{env});
    const expectedWorkspace=req.headers?.["x-vd-expected-workspace"];
    if(expectedWorkspace&&expectedWorkspace!==service.workspace)return res.status(409).json({error:"SCHEDULER_WORKSPACE_MISMATCH"});
    // Time-derived rotation avoids always starting at the first case after a restart.
    const {cases}=await service.list();const ids=cases.map(c=>c.id).sort();
    const after=ids.length?ids[Math.floor(Date.now()/60000)%ids.length]:"";
    return res.status(200).json({status:'OK',workspace:service.workspace,...await schedulerSweep(service,{after,limit:1})});
   }catch{return res.status(503).json({error:"AUTONOMY_SWEEP_FAILED"});}
  }
  const principal=access.principal(req,env)||mailboxPrincipal(req,env);
  if(!principal)return res.status(401).json({error:"DEMO_ACCESS_REQUIRED"});
  const allowed=operation=>access.permitted(principal,operation);
  const denied=()=>res.status(403).json({error:"ROLE_PERMISSION_DENIED"});
  try{
   const store=storeFactory(env),body=req.body||{},q=req.query||{};
   if(req.method==="GET"){
    if(!allowed("read"))return denied();
    if(q.view==='lifecycle-pdf'){
     const found=await store.pool.query('SELECT source_message_id,attachment_id FROM vd_gmail_attachments WHERE workspace_id=$1 AND case_id=$2 AND attachment_id=$3 AND mime_type=$4',[store.workspace,String(q.caseId||''),String(q.attachmentId||''),'application/pdf']);if(!found.rows.length)return res.status(404).json({error:'LIFECYCLE_PDF_NOT_FOUND'});const a=found.rows[0];return res.status(200).json(await require('../vendor-debit/core/gmail-oauth').readPdf({mailbox:env.GMAIL_ALLOWED_MAILBOX,messageId:a.source_message_id,attachmentId:a.attachment_id},env));
    }
    if(q.view==="lifecycle-archive")return res.status(200).json(await new (require("../vendor-debit/core/lifecycle-store").LifecycleStore)(store,{env}).archives());
    if(q.view==="lifecycle"||q.view==="lifecycle-status"){
     const service=new (require("../vendor-debit/core/lifecycle-store").LifecycleStore)(store,{env});
     if(q.view==="lifecycle-status")return res.status(200).json({persistence:"POSTGRES",autoPolicy:env.VD_LIFECYCLE_AUTO_POLICY==="DEMO-AUTO-001",aiEnabled:env.AI_ENABLED==="true",autonomyEnabled:env.VD_LIFECYCLE_AUTONOMY==="true"&&env.AI_ENABLED==="true",schedulerCredentialConfigured:!!env.CRON_SECRET,providerConfigured:!!(env.OPENROUTER_API_KEY||env.GEMINI_API_KEY),financeConfigured:!!env.VD_FINANCE_REVIEWER_TOKEN,intakeMode:env.VD_LIFECYCLE_INTAKE_MODE||"LEGACY_SCOPED_CONTACTS",pmGtmSenderConfigured:!!require("../vendor-debit/core/lifecycle-intake").requester(env),gmailOAuthConfigured:!!(env.GOOGLE_OAUTH_CLIENT_ID&&env.GOOGLE_OAUTH_CLIENT_SECRET),clarificationAutoEnabled:env.VD_LIFECYCLE_AUTO_EMAIL==="true"&&env.GMAIL_OUTBOUND_ENABLED==="true",vendorResponseSimulator:env.VD_BO_VENDOR_RESPONSE_ENABLED==="true",operationalMode:require("../vendor-debit/core/fo-operational-case").enabled(env),boDirectEntry:require("../vendor-debit/core/fo-operational-case").enabled(env)&&env.VD_BO_DIRECT_ENTRY_ENABLED==="true"});
     return res.status(200).json(q.caseId?await service.get(String(q.caseId)):await service.list());
    }
    if(q.view==="identity")return res.status(200).json({role:principal.role,actor:principal.actor,mode:principal.mode,namedIdentity:false,permissions:["read","ingest","replay","task","agent","feedback","posting"].filter(allowed)});
    if(q.view==="twin"){
     if(!q.caseId)return res.status(422).json({error:"CASE_ID_REQUIRED"});
     return res.status(200).json(await store.caseTwin(String(q.caseId),{cursor:Number(q.cursor)||0,limit:Number(q.limit)||100}));
    }
    if(q.view==="posting"){
     if(!q.caseId)return res.status(422).json({error:"CASE_ID_REQUIRED"});
     return res.status(200).json(await store.mockPostingStatus(String(q.caseId)));
    }
    if(q.view==="outputs"){
     if(!q.caseId)return res.status(422).json({error:"CASE_ID_REQUIRED"});
     return res.status(200).json(await store.listOutputs(String(q.caseId)));
    }
    if(q.view==="saved")return res.status(200).json(await store.listSyntheticReplays({limit:Number(q.limit)||50}));
    if(q.view==="replay"){
     if(!q.caseId)return res.status(422).json({error:"CASE_ID_REQUIRED"});
     const replay=await store.getSyntheticReplay(String(q.caseId));
     return res.status(replay?200:404).json(replay||{error:"SYNTHETIC_REPLAY_NOT_FOUND"});
    }
    if(q.view==="agent-feedback")return res.status(200).json(await store.agentFeedbackSummary());
    if(q.view==="dashboard")return res.status(200).json(await store.dashboard());
    if(q.view==="exceptions")return res.status(200).json(await store.exceptions({limit:Number(q.limit)||50}));
    if(q.view==="worklist")return res.status(200).json(await store.worklist({limit:Number(q.limit)||50}));
    if(q.view==="search")return res.status(200).json(await store.search(q.term,{limit:Number(q.limit)||50}));
    if(q.caseId)return res.status(200).json(await store.getCase(String(q.caseId),{cursor:Number(q.cursor)||0,limit:Number(q.limit)||50}));
    return res.status(200).json(await store.listCases({cursor:String(q.cursor||""),limit:Number(q.limit)||50}));
   }
   if(req.method!=="POST")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
   if(JSON.stringify(body).length>260000)return res.status(413).json({error:"REQUEST_TOO_LARGE",hint:"Send subsequent messages in separate batches"});
   if(["LIFECYCLE_CREATE","LIFECYCLE_BO_ADMIT","LIFECYCLE_ACTION","LIFECYCLE_EXTRACT","LIFECYCLE_CLARIFY_SEND","LIFECYCLE_AGENT_NEXT","LIFECYCLE_AUTOPILOT","LIFECYCLE_FO_REPLAY","LIFECYCLE_FO_CONFIRM","LIFECYCLE_RESET","LIFECYCLE_DEMO_EMAIL","LIFECYCLE_SIMULATE_REPLY"].includes(body.type)){
    const needed=["LIFECYCLE_CREATE","LIFECYCLE_BO_ADMIT","LIFECYCLE_DEMO_EMAIL"].includes(body.type)?"ingest":(body.type==="LIFECYCLE_EXTRACT"||body.type==="LIFECYCLE_CLARIFY_SEND"||body.type==="LIFECYCLE_AGENT_NEXT"||body.type==="LIFECYCLE_AUTOPILOT"||body.type==="LIFECYCLE_FO_REPLAY")?"agent":"task";
    if(!allowed(needed))return denied();
    const service=new (require("../vendor-debit/core/lifecycle-store").LifecycleStore)(store,{env});
    const continueEligible=async result=>{
     if(env.VD_LIFECYCLE_AUTONOMY!=="true"||env.AI_ENABLED!=="true"||!result?.id)return result;
     try{return await require("../vendor-debit/core/lifecycle-auto-coordinator").drain(service,result.id,{maxSteps:1});}
     catch{return result;} // committed business event remains authoritative; recovery can resume
    };
    if(body.type==="LIFECYCLE_SIMULATE_REPLY")return res.status(200).json(await service.simulateReply(String(body.caseId||""),String(body.kind||""),principal.actor));
    if(body.type==="LIFECYCLE_DEMO_EMAIL")return res.status(200).json(await require("../vendor-debit/core/lifecycle-demo-inbox").receive(store,{from:body.from,subject:body.subject,body:body.body,replyTo:body.replyTo,run:body.run==="step"?"step":"auto"},env));
    if(body.type==="LIFECYCLE_RESET"){if(!["supervisor","demo_legacy","mailbox_owner"].includes(principal.role))return denied();return res.status(200).json(await service.reset(principal.actor));}
    if(body.type==="LIFECYCLE_AGENT_NEXT")return res.status(200).json(await new (require("../vendor-debit/core/lifecycle-orchestrator").LifecycleOrchestrator)(service).next({caseId:body.caseId,expectedVersion:body.expectedVersion,retry:body.retry===true,autoStageZeroOnly:true},principal.actor));
    if(body.type==="LIFECYCLE_AUTOPILOT")return res.status(200).json(await require("../vendor-debit/core/lifecycle-autopilot-runner").tick(service,String(body.caseId||""),{env}));
    if(body.type==="LIFECYCLE_BO_ADMIT")return res.status(200).json(await service.admitBoSource({kind:body.kind,sourceId:body.sourceId,expectedVersion:body.expectedVersion??null},principal.actor));
    if(body.type==="LIFECYCLE_CREATE")return res.status(200).json(await continueEligible(await service.create({fixtureId:body.fixtureId,caseId:body.caseId},principal.actor)));
    if(body.type==="LIFECYCLE_FO_CONFIRM")return res.status(200).json(await service.confirmOperationalField({caseId:body.caseId,expectedVersion:body.expectedVersion,sourceKind:body.sourceKind,field:body.field,reason:body.reason},principal.actor));
    if(body.type==="LIFECYCLE_FO_REPLAY")return res.status(200).json(await service.replayOperational({caseId:body.caseId,expectedVersion:body.expectedVersion,candidateId:body.candidateId},principal.actor));
     if(body.type==="LIFECYCLE_CLARIFY_SEND")return res.status(200).json(await service.sendClarification(String(body.caseId||""),principal.actor));
    if(body.type==="LIFECYCLE_EXTRACT")return res.status(200).json(await continueEligible(await service.extractSource({caseId:body.caseId,messageId:body.messageId},principal.actor)));
    const action=body.action||{},current=await service.get(String(body.caseId||""));
    if(action.type==="AUTOPILOT")return res.status(400).json({error:"USE_LIFECYCLE_AUTOPILOT"});
    const financial=["ADJUST","AP_ACK","BO_MATCH_SUBMIT","BO_SETTLEMENT_SUBMIT","BO_CLOSE_SIMULATED","BO_RECOVERY_ACK","BO_RECOVERY_MATCH_SUBMIT"].includes(action.type)||(["SUBMIT","RUN_NEXT"].includes(action.type)&&[1,3].includes(current?.stage));
    // Demo setting: the signed-in mailbox owner may also approve money steps. Without it, a separate finance code is required.
    const ownerApproves=financial&&principal.role==="mailbox_owner"&&env.VD_MAILBOX_FINANCE_APPROVAL==="true";
    if(financial&&!ownerApproves){
     if(!allowed("posting"))return denied();
     if(!env.VD_FINANCE_REVIEWER_TOKEN||env.VD_FINANCE_REVIEWER_TOKEN===env.DEMO_OPERATOR_TOKEN||access.ROLES.some(role=>env[access.ENV_NAMES[role]]===env.VD_FINANCE_REVIEWER_TOKEN))return res.status(503).json({error:"INDEPENDENT_FINANCE_REVIEWER_NOT_CONFIGURED"});
     if(!tokenEquals(req.headers?.["x-demo-finance-token"],env.VD_FINANCE_REVIEWER_TOKEN))return res.status(403).json({error:"FINANCE_REVIEWER_AUTH_REQUIRED"});
    }
    const acted=async r=>['MANUAL_STEP','HAND_STEP','RETURN_TO_AI'].includes(action.type)?require("../vendor-debit/core/lifecycle-autopilot-runner").recordManual(service,r.id,{env}).catch(()=>r):r;
    return res.status(200).json(await continueEligible(await acted(await service.act({caseId:body.caseId,expectedVersion:body.expectedVersion,key:body.key,action},ownerApproves?"Demo mailbox owner (also approving as finance)":financial?(env.VD_FINANCE_REVIEWER_LABEL||"Authorized Demo Finance Reviewer"):principal.actor))));
   }
   if(body.type==="AUTHORIZE_POSTING"){
    if(!allowed("posting"))return denied();
    if(!env.VD_FINANCE_REVIEWER_TOKEN||env.VD_FINANCE_REVIEWER_TOKEN===env.DEMO_OPERATOR_TOKEN||access.ROLES.some(role=>env[access.ENV_NAMES[role]]===env.VD_FINANCE_REVIEWER_TOKEN))return res.status(503).json({error:"INDEPENDENT_FINANCE_REVIEWER_NOT_CONFIGURED"});
    if(!tokenEquals(req.headers?.["x-demo-finance-token"],env.VD_FINANCE_REVIEWER_TOKEN))return res.status(403).json({error:"FINANCE_REVIEWER_AUTH_REQUIRED"});
    return res.status(200).json(await store.authorizeMockPosting({caseId:body.caseId,expectedRevision:body.expectedRevision,reason:body.reason,reviewer:env.VD_FINANCE_REVIEWER_LABEL||"Authorized Demo Finance Reviewer"}));
   }
   if(body.type==="AGENT_FEEDBACK"){
    if(!allowed("feedback"))return denied();
    return res.status(200).json(await store.recordAgentFeedback({caseId:body.caseId,agentId:body.agentId,category:body.category,reason:body.reason,eventKey:body.eventKey,reviewer:principal.mode==="legacy"?(env.VD_DEMO_FEEDBACK_ACTOR||"Authorized Demo Operator"):principal.actor}));
   }
   if(body.type==="COMMIT_MOCK_POSTING"){
    if(!allowed("posting"))return denied();
    return res.status(200).json(await store.commitMockPosting({caseId:body.caseId,expectedRevision:body.expectedRevision,actor:principal.actor}));
   }

   if(body.type==="CREATE_CASE"){
    if(!allowed("ingest"))return denied();
    if(!["MANUAL","EXCEL"].includes(body.channel))return res.status(422).json({error:"UNSUPPORTED_LIVE_INTAKE_CHANNEL"});
    const out=await store.startCaseProcessing({
     channel:body.channel,sourceId:body.sourceId,caseId:body.caseId,
     batch:body.batch||null,candidate:body.candidate||null,
     verifiedSourceRefs:body.verifiedSourceRefs||[],actor:principal.actor});
    return res.status(200).json(out);
   }
   if(body.type==="ADVANCE_CASE"){
    const request=body.action||{};
    if(!request||typeof request!=="object")return res.status(422).json({error:"INVALID_CASE_ACTION"});
    const financial=request.type==="AUTHORIZE_MOCK_POSTING";
    if(!allowed(financial?"posting":"task"))return denied();
    if(financial){
     if(!env.VD_FINANCE_REVIEWER_TOKEN||
      env.VD_FINANCE_REVIEWER_TOKEN===env.DEMO_OPERATOR_TOKEN||
      access.ROLES.some(role=>env[access.ENV_NAMES[role]]===env.VD_FINANCE_REVIEWER_TOKEN))
       return res.status(503).json({error:"INDEPENDENT_FINANCE_REVIEWER_NOT_CONFIGURED"});
     if(!tokenEquals(req.headers?.["x-demo-finance-token"],env.VD_FINANCE_REVIEWER_TOKEN))
      return res.status(403).json({error:"FINANCE_REVIEWER_AUTH_REQUIRED"});
    }
    const role=financial?"financial_processor":
      principal.role==="supervisor"?"supervisor":
      principal.role==="specialist"?"specialist":
      principal.role==="admin"?"admin":"processor";
    return res.status(200).json(await store.advanceCaseProcessing(String(body.caseId||""),{
     ...request,actor:financial?(env.VD_FINANCE_REVIEWER_LABEL||"Authorized Demo Finance Reviewer"):principal.actor,role}));
   }
   if(body.type==="INGEST"){
    if(!allowed("ingest"))return denied();
    const messages=body.message?[body.message]:body.messages;
    if(!Array.isArray(messages)||!messages.length||messages.length>20)return res.status(422).json({error:"INVALID_REQUEST_BATCH",hint:"Batch limit is per request, not a lifetime email cap"});
    const results=[];
    for(const m of messages)results.push(await store.ingestMessage(m));
    return res.status(200).json({results,processed:results.length,persistence:"POSTGRES"});
   }
   if(body.type==="SYNTHETIC_REPLAY"){
    if(!allowed("replay"))return denied();
    return res.status(200).json(await store.persistSyntheticReplay({key:body.key,actions:body.actions||[],expectedRevision:body.expectedRevision??0}));
   }
   if(body.type==="RUN_AGENT"){
    if(!allowed("agent"))return denied();
    const coord=require("../vendor-debit/core/durable-agent-coordinator");
    const gateway=require("./agents");
    const safeInvoke=env.AI_ENABLED==="true"?(agent,input)=>gateway.invoke(agent,input,{env}):async()=>({mode:"DETERMINISTIC_FALLBACK",reason:"AI_DISABLED",appliedActions:[]});
    return res.status(200).json(await coord.run({caseId:body.caseId,agentId:body.agentId,runKey:body.runKey},{ledger:store,invoke:safeInvoke}));
   }
   if(body.type==="TASK"){
    if(!allowed("task"))return denied();
    if(!body.caseId||!body.event)return res.status(422).json({error:"INVALID_TASK_REQUEST"});
    return res.status(200).json(await store.executeTask(body.caseId,body.event));
   }
   return res.status(422).json({error:"UNKNOWN_OPERATION"});
  }catch(e){
   const error=String(e.message||"ERROR");
   if(/^(STALE_|REVISION_CONFLICT|REPLAY_HISTORY_CONFLICT|REPLAY_SCENARIO_CONFLICT)/.test(error))return res.status(409).json({error});
   if(/^(LIFECYCLE_|INVALID|UNKNOWN|CONFLICTING|SYNTHETIC_|AGENT_|TASK_|PROHIBITED|HUMAN_|REVIEW_|OUTPUT_|WRONG_|POSTING_|FINANCE_|SOURCE_|INTAKE_|CASE_EXECUTION_|EMAIL_|DEMO_INBOX_|AUTOPILOT_|BUSINESS_|PROGRAM_|STEP_|NO_FAILED_STEP|RETRY_LIMIT)/.test(error))return res.status(422).json({error});
   // Log the code (never the message body) so a 503 can be traced to its cause.
   console.warn(JSON.stringify({event:"case_ledger_error",type:String(req.body?.type||"").slice(0,40),code:(error.match(/^[A-Za-z0-9_:.-]{1,80}/)||["UNKNOWN"])[0]}));
   return res.status(503).json({error:"CASE_LEDGER_UNAVAILABLE"});
  }
 };
}
module.exports=createHandler();
Object.assign(module.exports,{createHandler,authorized});

