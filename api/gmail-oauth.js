"use strict";
const crypto=require("node:crypto");
const gmail=require("../vendor-debit/core/gmail-oauth");
const access=require("../vendor-debit/core/demo-role-access");

function makeSession(mailbox,env){
 const key=gmail.config(env).key;
 const payload=JSON.stringify({mailbox:mailbox.toLowerCase(),until:Date.now()+3600000,workspace:env.VD_WORKSPACE_ID||"demo"});
 return gmail.seal(payload,key);
}
function sessionMailbox(req,env){
 const item=String(req.headers?.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("vd_gmail_session="));
 if(!item)return null;
 try{
  const obj=JSON.parse(gmail.unseal(decodeURIComponent(item.slice("vd_gmail_session=".length)),gmail.config(env).key));
  if(obj.workspace!==(env.VD_WORKSPACE_ID||"demo")||obj.until<Date.now()||obj.mailbox!==env.GMAIL_ALLOWED_MAILBOX?.toLowerCase())return null;
  return obj.mailbox;
 }catch{return null;}
}
function sameOrigin(req,env){
 try{return String(req.headers?.origin||"")===new URL(env.GMAIL_OAUTH_REDIRECT_URI).origin;}
 catch{return false;} // Fail closed when OAuth origin has not yet been configured.
}

function createHandler({env=process.env,service=gmail}={}){
 return async(req,res)=>{
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","no-referrer");
  const route=String(req.query?.action||"");
  if(route==="connect"){
   if(req.method!=="GET")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
   if(!service.validAllowed(env))return res.status(503).json({error:"GMAIL_ALLOWED_MAILBOX_NOT_CONFIGURED"});
   try{
    const url=await service.start(env);
    res.status(303);res.setHeader("Location",url);return res.end();
   }catch{return res.status(503).json({error:"GMAIL_CONNECT_UNAVAILABLE"});}
  }
  if(route==="callback"){
   if(req.method!=="GET")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
   if(req.query?.error)return res.status(400).send("Gmail authorization was declined.");
   try{
    const out=await service.callback(req.query,env);
    res.setHeader("Set-Cookie","vd_gmail_session="+encodeURIComponent(makeSession(out.mailbox,env))+"; HttpOnly; Secure; SameSite=Lax; Path=/api/gmail-oauth; Max-Age=3600");
    res.setHeader("Content-Type","text/html; charset=utf-8");
    return res.status(200).send("<!doctype html><title>Gmail connected</title><p>Gmail connected successfully. You may close this tab.</p>");
   }catch{return res.status(400).json({error:"GMAIL_OAUTH_CALLBACK_FAILED"});}
  }
  const principal=access.principal(req,env);
  const operator=!!principal&&access.permitted(principal,"ingest");
  const viewer=!!principal&&access.permitted(principal,"read");
  const mailboxSession=sessionMailbox(req,env);
  if(!viewer&&!mailboxSession)return res.status(401).json({error:"DEMO_ACCESS_REQUIRED"});
  if(!operator&&req.method==="POST"&&!sameOrigin(req,env))return res.status(403).json({error:"SAME_ORIGIN_REQUIRED"});
  try{
   if(route==="status"&&req.method==="GET"){
    const data=await service.status(env);if(req.query?.verify==="true"&&viewer)return res.status(200).json({...data,...await service.checkConnection(env)});
    if(!viewer)return res.status(200).json({connected:data.mailboxes.some(x=>x.mailbox===mailboxSession),mailbox:mailboxSession});
    return res.status(200).json(data);
   }
   if(route==="prepare"&&req.method==="POST"){
    if(!operator)return res.status(403).json({error:"OPERATOR_REQUIRED"});
    return res.status(200).json(await service.prepareReply(req.body||{},env));
   }
   if(route==="approve"&&req.method==="POST"){
    if(!operator)return res.status(403).json({error:"OPERATOR_REQUIRED"});
    return res.status(200).json(await service.approveReply({...req.body,reviewer:env.VD_EMAIL_REVIEWER_LABEL||"Authorized Demo Operator"},env));
   }
   // Mailbox-scoped read only projection. An OAuth browser session is not an operator token.
   if(route==="cases"&&req.method==="GET"){
    if(!mailboxSession&&!viewer)return res.status(403).json({error:"GMAIL_BROWSER_CONSENT_REQUIRED"});
    const {PostgresCaseLedger}=require("../vendor-debit/core/postgres-case-ledger");
    const store=new PostgresCaseLedger(service.db(env),{workspaceId:env.VD_WORKSPACE_ID||"demo"});
    const limit=Math.min(Math.max(Number(req.query?.limit)||50,1),100);
    const rows=await store.pool.query(`SELECT c.case_id,c.vendor,c.status,c.message_count,c.created_at,c.updated_at,t.state AS task_snapshot,
      (SELECT m.subject FROM vd_messages m WHERE m.workspace_id=c.workspace_id AND m.case_id=c.case_id AND m.source='GMAIL' ORDER BY m.message_seq LIMIT 1) AS subject
      FROM vd_cases c LEFT JOIN vd_task_snapshots t ON t.workspace_id=c.workspace_id AND t.case_id=c.case_id
      WHERE c.workspace_id=$1 AND EXISTS
      (SELECT 1 FROM vd_messages m WHERE m.workspace_id=c.workspace_id AND m.case_id=c.case_id AND m.source='GMAIL')
      ORDER BY c.updated_at DESC,c.case_id LIMIT $2`,[store.workspace,limit]);
    // SLA is never fabricated: only an explicitly configured positive hour target
    // yields a deadline or breach assessment. Queue age remains observable without one.
    const target=Number(env.VD_GMAIL_TAT_HOURS);
    const tatHours=Number.isFinite(target)&&target>0&&target<=8760?target:null;
    const now=Date.now();
    const cases=rows.rows.map(row=>{
     const created=Date.parse(row.created_at);
     const updated=Date.parse(row.updated_at);
     const ageHours=Number.isFinite(created)?Math.max(0,(now-created)/3600000):null;
     const stageHours=Number.isFinite(updated)?Math.max(0,(now-updated)/3600000):null;
     const closed=row.status==="CLOSED";
     const dueAt=tatHours!==null&&Number.isFinite(created)?new Date(created+tatHours*3600000).toISOString():null;
     const remainingHours=dueAt&&!closed?(Date.parse(dueAt)-now)/3600000:null;
     const {task_snapshot,...fields}=row;
     const claimType=task_snapshot?.tasks?.find(t=>t.agentId==="intake")?.output?.candidateClaimType||"UNKNOWN";
     const humanTasks=(task_snapshot?.tasks||[]).filter(t=>t.state==="WAIT_HUMAN").length;
     return {...fields,claimType,humanTasks,executionStage:task_snapshot?.execution?.stage||null,ageHours,stageHours,tatHours,dueAt,remainingHours,
      slaStatus:closed?"CLOSED":tatHours===null?"NOT_CONFIGURED":remainingHours<0?"BREACHED":remainingHours<=Math.min(4,tatHours*0.2)?"AT_RISK":"ON_TRACK"};
    });
    return res.status(200).json({cases,source:"GMAIL_POSTGRES",readOnly:true,slaPolicy:tatHours===null?"NOT_CONFIGURED":"CONFIGURED"});
   }
   if(route==="case"&&req.method==="GET"){
    if(!mailboxSession&&!viewer)return res.status(403).json({error:"GMAIL_BROWSER_CONSENT_REQUIRED"});
    const caseId=String(req.query?.caseId||"");
    if(!/^VD-[A-Za-z0-9-]{5,80}$/.test(caseId))return res.status(422).json({error:"INVALID_CASE_ID"});
    const {PostgresCaseLedger}=require("../vendor-debit/core/postgres-case-ledger");
    const store=new PostgresCaseLedger(service.db(env),{workspaceId:env.VD_WORKSPACE_ID||"demo"});
    const scoped=await store.pool.query("SELECT 1 FROM vd_messages WHERE workspace_id=$1 AND case_id=$2 AND source='GMAIL' LIMIT 1",[store.workspace,caseId]);
    if(!scoped.rows.length)return res.status(404).json({error:"GMAIL_CASE_NOT_FOUND"});
    const [details,twin]=await Promise.all([store.getCase(caseId),store.caseTwin(caseId)]);
    if(!details)return res.status(404).json({error:"CASE_NOT_FOUND"});
    return res.status(200).json({...details,twin,outputs:{outputs:[]},mailboxScope:true,readOnly:true});
   }

   // A Gmail browser session can resolve a nonfinancial human workstep only.
   // All financial posting requires independent finance authorization through
   // the shared case-ledger's role and second-token gate.
   if(route==="workstep"&&req.method==="POST"){
    if(!mailboxSession||!sameOrigin(req,env))return res.status(403).json({error:"MAILBOX_REVIEW_SESSION_REQUIRED"});
    const {PostgresCaseLedger}=require("../vendor-debit/core/postgres-case-ledger");
    const store=new PostgresCaseLedger(service.db(env),{workspaceId:env.VD_WORKSPACE_ID||"demo"});
    const caseId=String(req.body?.caseId||"");
    if(!/^VD-[A-Za-z0-9-]{5,80}$/.test(caseId))return res.status(422).json({error:"INVALID_CASE_ID"});
    const scoped=await store.pool.query("SELECT 1 FROM vd_messages WHERE workspace_id=$1 AND case_id=$2 AND source='GMAIL' LIMIT 1",
     [store.workspace,caseId]);
    if(!scoped.rows.length)return res.status(404).json({error:"GMAIL_CASE_NOT_FOUND"});
    const input=req.body?.decision||{};
    if(input.type==="REGISTER_COMMON_EXECUTION"){
     const origin=await store.pool.query(
      "SELECT m.message_id, c.vendor, t.state FROM vd_messages m "+
      "JOIN vd_cases c ON c.workspace_id=m.workspace_id AND c.case_id=m.case_id "+
      "LEFT JOIN vd_task_snapshots t ON t.workspace_id=c.workspace_id AND t.case_id=c.case_id "+
      "WHERE m.workspace_id=$1 AND m.case_id=$2 AND m.source='GMAIL' "+
      "ORDER BY m.message_seq LIMIT 1",
      [store.workspace,caseId]);
     if(!origin.rows.length)return res.status(404).json({error:"GMAIL_CASE_NOT_FOUND"});
     const first=origin.rows[0];
     const claimType=first.state?.tasks?.find(t=>t.agentId==="intake")?.output?.candidateClaimType||"UNKNOWN";
     return res.status(200).json(await store.startCaseProcessing({
      channel:"EMAIL",sourceId:first.message_id,caseId,batch:null,
      candidate:{vendor:first.vendor,claimType},verifiedSourceRefs:[],actor:mailboxSession}));
    }
    if(!["CORRECT_EVIDENCE","VERIFY_EVIDENCE","REQUEST_EVIDENCE","NO_CLAIM_REQUIRED","ESCALATE","RECORD_VENDOR_RESPONSE","CORRECT_DISPUTE","CLOSE_OPERATIONAL_CASE"].includes(input.type))
     return res.status(403).json({error:"HUMAN_ACTION_NOT_PERMITTED"});
    try{
     return res.status(200).json(await store.advanceCaseProcessing(caseId,{
      ...input,actor:mailboxSession,role:"processor"}));
    }catch(e){
     const err=String(e.message||"");
     if(/^STALE_/.test(err))return res.status(409).json({error:err});
     if(/^(INVALID|HUMAN_|CASE_|COMMON_|SOURCE_|INTAKE_|POSTING_|UNSUPPORTED|VENDOR_|NO_)/.test(err))
      return res.status(422).json({error:err});
     throw e;
    }
   }
   if(route==="case-action"&&req.method==="POST"){
    if(!mailboxSession||!sameOrigin(req,env))return res.status(403).json({error:"MAILBOX_REVIEW_SESSION_REQUIRED"});
    const {PostgresCaseLedger}=require("../vendor-debit/core/postgres-case-ledger");
    const store=new PostgresCaseLedger(service.db(env),{workspaceId:env.VD_WORKSPACE_ID||"demo"});
    const caseId=String(req.body?.caseId||"");
    const rationale=String(req.body?.rationale||"");
    try{
     if(req.body?.action==="review")return res.status(200).json(await store.reviewGmailCase(caseId,{actor:mailboxSession,rationale,decision:req.body?.decision}));
     if(req.body?.action==="close")return res.status(200).json(await store.closeGmailCase(caseId,{actor:mailboxSession,rationale}));
     return res.status(422).json({error:"INVALID_CASE_ACTION"});
    }catch(error){
     const code=String(error.message||"");
     const known=new Set(["INVALID_CASE_ID","INVALID_REVIEW_DECISION","REVIEW_RATIONALE_REQUIRED","REVIEWER_REQUIRED","CASE_NOT_FOUND","CASE_ALREADY_CLOSED","NOT_GMAIL_CASE","CLOSURE_RATIONALE_REQUIRED","CLOSURE_REQUIRES_TERMINAL_HUMAN_REVIEW","CLOSURE_REQUIRES_COMPLETED_TASKS","CLOSURE_REQUIRES_COMPLETED_COMMON_EXECUTION","NO_CLAIM_DISPOSITION_NOT_ELIGIBLE"]);
     if(!known.has(code))throw error;
     const status=code==="CASE_NOT_FOUND"?404:code==="CASE_ALREADY_CLOSED"?409:422;
     return res.status(status).json({error:code});
    }
   }

   // Explicit mailbox-owner action: send only bounded, unverified case metadata
   // to the configured AI provider. The result is a proposal, never authorization.
   if(route==="agent-proposal"&&req.method==="POST"){
    if(!mailboxSession||!sameOrigin(req,env))return res.status(403).json({error:"MAILBOX_REVIEW_SESSION_REQUIRED"});
    const caseId=String(req.body?.caseId||""),agent=String(req.body?.agent||"");
    if(!/^VD-[A-Za-z0-9-]{5,80}$/.test(caseId))return res.status(422).json({error:"INVALID_CASE_ID"});
    if(!["intake","evidence","dispute","case_management","hitl_briefing"].includes(agent))return res.status(422).json({error:"INVALID_AGENT"});
    const {PostgresCaseLedger}=require("../vendor-debit/core/postgres-case-ledger");
    const store=new PostgresCaseLedger(service.db(env),{workspaceId:env.VD_WORKSPACE_ID||"demo"});
    const scoped=await store.pool.query("SELECT c.case_id,c.vendor,c.status,c.message_count FROM vd_cases c "+
     "WHERE c.workspace_id=$1 AND c.case_id=$2 AND EXISTS(SELECT 1 FROM vd_messages m "+
     "WHERE m.workspace_id=c.workspace_id AND m.case_id=c.case_id AND m.source='GMAIL')",
     [store.workspace,caseId]);
    if(!scoped.rows.length)return res.status(404).json({error:"GMAIL_CASE_NOT_FOUND"});
    if(scoped.rows[0].status==="CLOSED")return res.status(409).json({error:"CASE_ALREADY_CLOSED"});
    const messages=await store.pool.query("SELECT message_id,subject,summary FROM vd_messages "+
     "WHERE workspace_id=$1 AND case_id=$2 AND source='GMAIL' ORDER BY message_seq DESC LIMIT 10",
     [store.workspace,caseId]);
    const input=JSON.stringify({scope:"DEMONSTRATION_GMAIL_CASE",caseId,agent,vendor:scoped.rows[0].vendor,
     status:scoped.rows[0].status,messageCount:Number(scoped.rows[0].message_count),
     warning:"Email metadata is unverified. Propose only; never infer payment rights, vendor acceptance, authorizations or financial amounts.",
     messages:messages.rows.map(m=>({subject:String(m.subject||"").slice(0,200),summary:String(m.summary||"").slice(0,300)}))});
    const gateway=require("./agents");
    let outcome;
    if(env.AI_ENABLED!=="true")outcome={mode:"DETERMINISTIC_FALLBACK",reason:"AI_DISABLED",proposal:{
     summary:"AI is disabled. Evidence and human review remain required.",findings:[],
     nextActions:["Review source records before making any case decision."]}};
    else try{outcome=await gateway.invoke(agent,input,{env});}
    catch{outcome={mode:"DETERMINISTIC_FALLBACK",reason:"PROVIDER_CONFIGURATION_ERROR",proposal:{
     summary:"Model assistance unavailable; case remains under human control.",findings:[],
     nextActions:["Review source evidence and resolve the held task manually."]}};}
    return res.status(200).json(await store.recordGmailAgentProposal(caseId,{
     actor:mailboxSession,agent,outcome,sourceMessageIds:messages.rows.map(m=>m.message_id)}));
   }
   if(route==="outbox"&&req.method==="GET"){
    if(!mailboxSession)return res.status(403).json({error:"GMAIL_BROWSER_CONSENT_REQUIRED"});
    return res.status(200).json(await service.listOutbox(mailboxSession,env));
   }
   if(route==="send"&&req.method==="POST"){
    if(!mailboxSession)return res.status(403).json({error:"GMAIL_BROWSER_CONSENT_REQUIRED"});
    if(env.GMAIL_OUTBOUND_ENABLED!=="true")return res.status(403).json({error:"GMAIL_OUTBOUND_DISABLED"});
    return res.status(200).json(await service.sendApproved({approvalId:req.body?.approvalId,approvalRationale:req.body?.approvalRationale,approver:mailboxSession,expectedMailbox:mailboxSession},env));
   }
   if(route==="start"&&req.method==="POST"){
    if(!operator)return res.status(403).json({error:"OPERATOR_REQUIRED"});
    return res.status(200).json({authorizationUrl:await service.start(env)});
   }
   if(route==="sync"&&req.method==="POST"){
    const mailbox=String(req.body?.mailbox||"");
    if(!/^\S+@\S+\.\S+$/.test(mailbox)||mailbox.length>254)return res.status(422).json({error:"INVALID_MAILBOX"});
    if(!operator&&mailbox.toLowerCase()!==mailboxSession)return res.status(403).json({error:"MAILBOX_SESSION_MISMATCH"});
    return res.status(200).json(await service.sync(mailbox,{max:req.body?.max,pageToken:req.body?.pageToken},env));
   }
   return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
  }catch(e){const code=String(e.message||''),known=new Set(['GMAIL_REAUTH_REQUIRED','GMAIL_CLIENT_CREDENTIALS_REJECTED','GOOGLE_TOKEN_EXCHANGE_FAILED','GMAIL_PROFILE_MISMATCH','GMAIL_NOT_CONNECTED','GMAIL_OAUTH_NOT_CONFIGURED','GMAIL_API_UNAVAILABLE']);if(route==='status'&&req.query?.verify==='true')return res.status(503).json({error:known.has(code)?code:'GMAIL_INTEGRATION_UNAVAILABLE',readVerified:false,reconnectRequired:['GMAIL_REAUTH_REQUIRED','GMAIL_NOT_CONNECTED'].includes(code)});return res.status(503).json({error:'GMAIL_INTEGRATION_UNAVAILABLE'});}
 };
}
module.exports=createHandler();module.exports.createHandler=createHandler;

