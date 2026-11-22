"use strict";
/** Gmail-origin cases: authenticated mailbox-scoped projections and human closure workflow.
 * No deletes, no implicit financial posting, no automatic case closure. */
const {PostgresCaseLedger}=require("./postgres-case-ledger");
const ACTIONS=new Set(["REVIEW","RESOLVE","HANDOFF","CLOSE","REOPEN"]);
const DISPOSITIONS=new Set(["VENDOR_ACCEPTED","VENDOR_REJECTED","NO_DEBIT","CANCELLED"]);
function validId(id){if(typeof id!=="string"||!/^[A-Za-z0-9_-]{2,200}$/.test(id))throw Error("INVALID_CASE_ID");return id;}
function scope(env){const w=env.VD_WORKSPACE_ID||"demo";if(!/^[A-Za-z0-9_-]{2,40}$/.test(w))throw Error("INVALID_WORKSPACE_ID");return w;}
function safeReason(value){const v=String(value||"").trim();if(v.length<8||v.length>500)throw Error("INVALID_REVIEW_RATIONALE");return v;}
function requireMailbox(mailbox,env){if(!mailbox||mailbox.toLowerCase()!==String(env.GMAIL_ALLOWED_MAILBOX||"").toLowerCase())throw Error("MAILBOX_SESSION_REQUIRED");}
async function listCases(mailbox,env,{limit=100}={}){
 requireMailbox(mailbox,env);
 const n=Math.min(Math.max(Number(limit)||100,1),200),w=scope(env);
 const {db}=require("./gmail-oauth");
 const rows=await db(env).query(`SELECT c.case_id,c.vendor,c.status,c.message_count,c.first_subject,c.created_at,c.updated_at,
  (SELECT max(m.sent_at) FROM vd_messages m WHERE m.workspace_id=c.workspace_id AND m.case_id=c.case_id AND m.source='GMAIL') AS last_message_at
  FROM vd_cases c WHERE c.workspace_id=$1 AND EXISTS
   (SELECT 1 FROM vd_messages m WHERE m.workspace_id=c.workspace_id AND m.case_id=c.case_id AND m.source='GMAIL')
  ORDER BY c.created_at DESC,c.case_id DESC LIMIT $2`,[w,n]);
 return {cases:rows.rows.map(c=>({...c,source:"GMAIL"})),count:rows.rows.length,persistence:"POSTGRES",workspace:w};
}
async function getCase(mailbox,env,caseId){
 requireMailbox(mailbox,env);validId(caseId);
 const {db}=require("./gmail-oauth"),w=scope(env);
 const permitted=await db(env).query("SELECT 1 FROM vd_messages WHERE workspace_id=$1 AND case_id=$2 AND source='GMAIL' LIMIT 1",[w,caseId]);
 if(!permitted.rows.length)return null;
 const store=new PostgresCaseLedger(db(env),{workspaceId:w});
 const c=await store.getCase(caseId,{cursor:0,limit:200});
 return c?{...c,source:"GMAIL",workflow:workflow(c)}:null;
}
function workflow(c){
 const events=Array.isArray(c.events)?c.events:[],types=new Set();
 // Events are newest first. A REOPEN creates a new cycle.
 const ordered=[...events].reverse();
 for(const e of ordered){if(e.type==="CASE_REOPENED")types.clear();else types.add(e.type);}
 const reviewed=types.has("HUMAN_EVIDENCE_REVIEWED"),resolved=types.has("HUMAN_RESOLUTION_RECORDED"),handed=types.has("HUMAN_AP_HANDOFF_RECORDED");
 const latest=[...ordered].reverse().find(e=>e.type==="HUMAN_RESOLUTION_RECORDED");
 const disposition=latest?.payload?.disposition||null;
 const closed=c.status==="CLOSED";
 return {reviewed,resolved,handed,disposition,closed,next:closed?"REOPEN":!reviewed?"REVIEW":!resolved?"RESOLVE":disposition==="VENDOR_ACCEPTED"&&!handed?"HANDOFF":"CLOSE",financialPosted:false};
}
async function transition(mailbox,env,{caseId,action,reason,disposition}={}){
 requireMailbox(mailbox,env);validId(caseId);
 if(!ACTIONS.has(action))throw Error("INVALID_WORKFLOW_ACTION");
 const rationale=safeReason(reason);
 if(action==="RESOLVE"&&!DISPOSITIONS.has(disposition))throw Error("INVALID_DISPOSITION");
 const w=scope(env),{db}=require("./gmail-oauth"),pool=db(env),client=await pool.connect();
 try{
  await client.query("BEGIN");
  const locked=await client.query(`SELECT c.case_id,c.status FROM vd_cases c WHERE c.workspace_id=$1 AND c.case_id=$2
   AND EXISTS(SELECT 1 FROM vd_messages m WHERE m.workspace_id=c.workspace_id AND m.case_id=c.case_id AND m.source='GMAIL') FOR UPDATE`,[w,caseId]);
  if(!locked.rows.length)throw Error("UNKNOWN_GMAIL_CASE");
  const status=locked.rows[0].status;
  const history=await client.query("SELECT type,payload FROM vd_events WHERE workspace_id=$1 AND case_id=$2 ORDER BY event_id",[w,caseId]);
  const events=history.rows;const lastReopen=events.map(e=>e.type).lastIndexOf("CASE_REOPENED");
  const current=events.slice(lastReopen+1),has=t=>current.some(e=>e.type===t);
  const accepted=current.findLast(e=>e.type==="HUMAN_RESOLUTION_RECORDED")?.payload?.disposition==="VENDOR_ACCEPTED";
  if(action==="REOPEN"){if(status!=="CLOSED")throw Error("CASE_NOT_CLOSED");}
  else {
   if(status==="CLOSED")throw Error("CLOSED_CASE_REOPEN_REQUIRED");
   if(action==="REVIEW"&&has("HUMAN_EVIDENCE_REVIEWED"))throw Error("REVIEW_ALREADY_RECORDED");
   if(action==="RESOLVE"&&!has("HUMAN_EVIDENCE_REVIEWED"))throw Error("EVIDENCE_REVIEW_REQUIRED");
   if(action==="RESOLVE"&&has("HUMAN_RESOLUTION_RECORDED"))throw Error("RESOLUTION_ALREADY_RECORDED");
   if(action==="HANDOFF"&&(!has("HUMAN_RESOLUTION_RECORDED")||!accepted))throw Error("ACCEPTED_RESOLUTION_REQUIRED");
   if(action==="HANDOFF"&&has("HUMAN_AP_HANDOFF_RECORDED"))throw Error("HANDOFF_ALREADY_RECORDED");
   if(action==="CLOSE"&&(!has("HUMAN_EVIDENCE_REVIEWED")||!has("HUMAN_RESOLUTION_RECORDED")))throw Error("REVIEW_AND_RESOLUTION_REQUIRED");
   if(action==="CLOSE"&&accepted&&!has("HUMAN_AP_HANDOFF_RECORDED"))throw Error("AP_HANDOFF_REQUIRED");
  }
  const eventType={REVIEW:"HUMAN_EVIDENCE_REVIEWED",RESOLVE:"HUMAN_RESOLUTION_RECORDED",HANDOFF:"HUMAN_AP_HANDOFF_RECORDED",CLOSE:"CASE_CLOSED",REOPEN:"CASE_REOPENED"}[action];
  const payload={reason:rationale,disposition:action==="RESOLVE"?disposition:null,reviewer:mailbox,financialPosted:false,externalSettlementConfirmed:false};
  const eventKey=w+":"+caseId+":"+eventType+":"+require("node:crypto").randomUUID();
  await client.query("INSERT INTO vd_events(workspace_id,case_id,type,actor,event_key,payload) VALUES($1,$2,$3,$4,$5,$6::jsonb)",[w,caseId,eventType,"HUMAN_REVIEWER",eventKey,JSON.stringify(payload)]);
  if(action==="CLOSE"||action==="REOPEN")await client.query("UPDATE vd_cases SET status=$3,updated_at=now() WHERE workspace_id=$1 AND case_id=$2",[w,caseId,action==="CLOSE"?"CLOSED":"INTAKE_HOLD"]);
  else await client.query("UPDATE vd_cases SET updated_at=now() WHERE workspace_id=$1 AND case_id=$2",[w,caseId]);
  await client.query("COMMIT");
  return {caseId,action,eventType,status:action==="CLOSE"?"CLOSED":action==="REOPEN"?"INTAKE_HOLD":status,persistence:"POSTGRES",financialPosted:false};
 }catch(e){try{await client.query("ROLLBACK");}catch{}throw e;}
 finally{client.release();}
}
module.exports={listCases,getCase,transition,workflow};
