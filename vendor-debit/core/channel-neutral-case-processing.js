"use strict";
/**
 * Channel-neutral entry into the EXISTING Vendor Debit workflow runtime.
 * This module normalizes intake provenance and governs human step transitions;
 * it does not implement an email-specific, Excel-specific or competing case engine.
 *
 * Execution is deterministic and mock-financial only. A provider response
 * requires a separate, auditable AI gateway call; no LLM success is invented.
 */
const workflow=require("./workflow-runtime");
const agents=require("./agent-workflow");
const CHANNELS=new Set(["EMAIL","MANUAL","EXCEL","PORTAL","API","ERP"]);
const ROLES=new Set(["processor","specialist","supervisor","financial_processor","admin"]);
const MAX_HISTORY=120;
const clone=x=>structuredClone(x);
function validCaseId(id){if(typeof id!=="string"||!/^[A-Za-z0-9_-]{3,48}$/.test(id))throw Error("INVALID_CASE_ID");return id;}
function text(x,name,min=3,max=256){if(typeof x!=="string"||x.trim().length<min||x.length>max)throw Error("INVALID_"+name);return x.trim();}
function boolSafeBatch(batch){return batch&&typeof batch==="object"&&!Array.isArray(batch)&&JSON.stringify(batch).length<=30000;}
function buildHandoff(stage,caseId,reason,refs=[],tasks=[],role="processor"){
 const items=tasks.filter(t=>t.state==="WAIT_HUMAN"||t.requiresApproval===true);
 return {caseId,stage,queue:stage==="POSTING_HUMAN_REQUIRED"?"FINANCIAL_POSTING":"HUMAN_PROCESSING",
  role:stage==="POSTING_HUMAN_REQUIRED"?"financial_processor":role,
  reason,sourceRefs:refs,completedAgentWork:tasks.filter(t=>t.state==="COMPLETED").map(t=>({id:t.id,agent:t.agentId||t.kind,status:t.state,modelUsed:false})),
  pendingTasks:items.map(t=>({id:t.id,reason:t.reason||reason,owner:t.owner||"Human processor"})),
  fiveQuestions:{
   whyAssigned:reason,
   agentsCompleted:tasks.filter(t=>t.state==="COMPLETED").length+" recorded deterministic workstep(s); model success not implied",
   evidenceAvailable:refs.length?refs.join(", "):"No verified source documents",
   humanDecision:stage==="POSTING_HUMAN_REQUIRED"?"Review and explicitly authorize MOCK posting":"Verify or correct source evidence, reject/no-claim, or escalate",
   whatHappensNext:stage==="POSTING_HUMAN_REQUIRED"?"A human-authorized MOCK debit is issued; vendor-response processing resumes":"The same rule engine revalidates the case and dispatches the next eligible workstep"
  }};
}
function project(state){
 const refs=(state.evidenceRefs||[]).slice();
 const r=state.runtime,stage=state.stage,taskList=r?.tasks||[];
 const hold=["EVIDENCE_HOLD","INTAKE_HOLD","RULE_OR_POLICY_HOLD","POSTING_HUMAN_REQUIRED"].includes(stage);
 return {caseId:state.caseId,origin:clone(state.origin),stage,version:state.version,
  currentOwner:hold?"HUMAN":stage==="AWAIT_VENDOR"?"VENDOR_RESPONSE":"ORCHESTRATOR",
  ruleId:r?.snapshot?.resolution?.rule?.id||null,blocker:state.blocker||null,
  financialPosting:{required:stage==="POSTING_HUMAN_REQUIRED",authorized:!!r?.postingAuthorization,
   type:"MOCK_ONLY",noRealERPAccess:true,authorization:r?.postingAuthorization||null},
  lastEvent:state.events.at(-1)||null,agentTasks:taskList,
  agentExecution:{
   policy:"NO_UNVERIFIED_AUTONOMOUS_FINANCIAL_ACTIONS",
   deterministicSteps:r?.snapshot?.record?.events?.map(event=>({type:event.type,actor:event.actor||"RULE_ENGINE",
    sourceRefs:event.evidenceRefs||[],modelUsed:false})).filter(x=>["INTAKE","VALIDATE","RULE_HOLD","OPEN_REVIEW","ISSUE_MOCK_DEBIT"].includes(x.type))||[],
   advisoryPlan:(r?agents.plan(r):agents.plan({status:"INTAKE_HOLD"})).map(a=>({
    agentId:a.key,persona:a.persona,reason:a.reason,sourceRefs:a.inputRefs||[],
    status:"PLANNED_NOT_EXECUTED",modelUsed:false}))
  },
  handoff:hold?buildHandoff(stage,state.caseId,state.blocker||"Human posting authorization required",refs,taskList):null,
  evidenceRefs:refs,events:clone(state.events)};
}
function evaluate(state){
 const batch=state.batch,refs=state.evidenceRefs||[];
 if(!boolSafeBatch(batch)){
  state.stage="INTAKE_HOLD";state.blocker="STRUCTURED_TRADE_DOCUMENTS_REQUIRED";
  state.runtime=null;return state;
 }
 // No fixture is ever substituted when source details are unknown. A missing
 // source, vendor, country, quantity, price, agreement or evidence stays on HOLD.
 if(batch.caseId!==state.caseId)throw Error("INTAKE_CASE_ID_MISMATCH");
 try{
  const r=workflow.start(batch,{humanPostingRequired:true,sourceChannel:state.origin.channel});
  state.runtime=r;
  if(r.status==="INTAKE_HOLD"){state.stage="INTAKE_HOLD";state.blocker=r.detail||"SOURCE_INTAKE_HOLD";}
  else if(r.status==="SOURCE_OR_RULE_HOLD"||r.status==="ESCALATED_HITL"){
   state.stage="RULE_OR_POLICY_HOLD";state.blocker=r.detail||r.snapshot?.findings?.join(",")||"HUMAN_EXCEPTION_REQUIRED";
  }else if(r.status==="POSTING_HUMAN_REQUIRED"){
   const required=(batch.documents||[]).map(d=>d.ref);
   const missing=required.filter(x=>!refs.includes(x));
   if(missing.length){state.stage="EVIDENCE_HOLD";state.blocker="UNVERIFIED_SOURCE_REFS:"+missing.join(",");}
   else{state.stage="POSTING_HUMAN_REQUIRED";state.blocker="HUMAN_POSTING_AUTHORIZATION_MANDATORY";}
  }else{state.stage=r.status;state.blocker=r.detail||null;}
 }catch(e){
  if(!/^INVALID_|^DUPLICATE_|^MISSING_|^Unsupported|^Unresolved|^Invalid|^NO_/.test(e.message||""))throw e;
  state.runtime=null;state.stage="INTAKE_HOLD";state.blocker="INTAKE_VALIDATION:"+e.message;
 }
 return state;
}
function register({channel,sourceId,caseId,batch=null,candidate=null,verifiedSourceRefs=[]}={}){
 if(!CHANNELS.has(channel))throw Error("INVALID_INTAKE_CHANNEL");
 validCaseId(caseId);text(sourceId,"SOURCE_ID",3,200);
 if(batch!==null&&!boolSafeBatch(batch))throw Error("INVALID_INTAKE_BATCH");
 if(!Array.isArray(verifiedSourceRefs)||verifiedSourceRefs.length>20||
   verifiedSourceRefs.some(v=>typeof v!=="string"||v.length<3||v.length>120))throw Error("INVALID_VERIFIED_REFS");
 const s={caseId,origin:{channel,sourceId},candidate:candidate&&typeof candidate==="object"?clone(candidate):null,
  batch:batch?clone(batch):null,evidenceRefs:[...new Set(verifiedSourceRefs)],
  runtime:null,stage:"INTAKE_HOLD",blocker:null,version:0,
  events:[{sequence:1,type:"CASE_REGISTERED",actor:"INTAKE_ADAPTER",channel,sourceId,
   note:"No synthetic fixture or verified financial entitlement inferred"}],keys:[]};
 return evaluate(s);
}
function applyHuman(state,action){
 if(!state||!validCaseId(state.caseId)||!action||typeof action!=="object")throw Error("INVALID_CASE_ACTION");
 const key=text(action.key,"ACTION_KEY",8,128);
 if(state.keys.includes(key))return clone(state);
 const actor=text(action.actor,"HUMAN_ACTOR",3,120);
 if(!ROLES.has(action.role))throw Error("HUMAN_ROLE_REQUIRED");
 const rationale=text(action.rationale,"ACTION_RATIONALE",12,600);
 if(!Number.isSafeInteger(action.expectedVersion)||action.expectedVersion!==state.version)throw Error("STALE_CASE_VERSION");
 if(state.stage==="CLOSED")throw Error("CASE_ALREADY_CLOSED");
 let s=clone(state),type=action.type;
 const canHuman=["processor","specialist","supervisor","financial_processor","admin"].includes(action.role);
 if(type==="REQUEST_EVIDENCE"){
  if(!canHuman)throw Error("HUMAN_ROLE_REQUIRED");
  s.stage="EVIDENCE_HOLD";s.blocker="HUMAN_REQUESTED_ADDITIONAL_EVIDENCE";
 }else if(type==="CORRECT_EVIDENCE"){
  if(!canHuman)throw Error("HUMAN_ROLE_REQUIRED");
  if(!boolSafeBatch(action.batch)||action.batch.caseId!==s.caseId)throw Error("INVALID_CORRECTION_BATCH");
  const docs=action.batch.documents||[];
  if(!Array.isArray(action.verifiedSourceRefs)||action.verifiedSourceRefs.length>20||
   action.verifiedSourceRefs.some(x=>typeof x!=="string"||!docs.some(d=>d.ref===x)))
    throw Error("INVALID_VERIFIED_REFS");
  s.batch=clone(action.batch);s.evidenceRefs=[...new Set(action.verifiedSourceRefs)];
  s=evaluate(s); // same core rule and workflow runtime, not a Gmail-specific path
 }else if(type==="VERIFY_EVIDENCE"){
  if(!s.batch)throw Error("SOURCE_DOCUMENTS_REQUIRED");
  const docs=s.batch.documents||[];
  if(!Array.isArray(action.verifiedSourceRefs)||!action.verifiedSourceRefs.length||
   action.verifiedSourceRefs.some(x=>!docs.some(d=>d.ref===x)))throw Error("INVALID_VERIFIED_REFS");
  s.evidenceRefs=[...new Set([...s.evidenceRefs,...action.verifiedSourceRefs])];
  s=evaluate(s);
 }else if(type==="AUTHORIZE_MOCK_POSTING"){
  if(s.stage!=="POSTING_HUMAN_REQUIRED")throw Error("POSTING_GATE_NOT_PENDING");
  const r=workflow.authorizeMockPosting(s.runtime,{actor,role:action.role,rationale,
   expectedRevision:s.runtime.snapshot.revision,approved:true});
  s.runtime=r;s.stage=r.status;s.blocker=null;
 }else if(type==="SUPERVISOR_REVIEW"){
  if(action.role!=="supervisor"||s.stage!=="RULE_OR_POLICY_HOLD"||
   !s.runtime||s.runtime.status!=="ESCALATED_HITL")throw Error("SUPERVISOR_REVIEW_NOT_ELIGIBLE");
  const r=workflow.supervisorDecision(s.runtime,{approved:action.approved===true,
   rationale,actor:"Synthetic Supervisor / "+actor});
  s.runtime=r;
  if(r.status==="POSTING_HUMAN_REQUIRED"){
   const missing=(s.batch?.documents||[]).filter(d=>!s.evidenceRefs.includes(d.ref));
   s.stage=missing.length?"EVIDENCE_HOLD":"POSTING_HUMAN_REQUIRED";
   s.blocker=missing.length?"UNVERIFIED_SOURCE_REFS:"+missing.map(d=>d.ref).join(","):"HUMAN_POSTING_AUTHORIZATION_MANDATORY";
  }else{s.stage=r.status==="ESCALATION_REJECTED"?"RULE_OR_POLICY_HOLD":r.status;s.blocker=r.detail||null;}
 }else if(type==="RECORD_VENDOR_RESPONSE"){
  if(!s.runtime||s.stage!=="AWAIT_VENDOR")throw Error("VENDOR_RESPONSE_NOT_EXPECTED");
  const r=workflow.vendorResponse(s.runtime,{outcome:action.outcome,reference:action.reference,acceptedMinor:action.acceptedMinor});
  s.runtime=r;s.stage=r.status;s.blocker=r.detail&&typeof r.detail==="string"?r.detail:null;
 }else if(type==="CORRECT_DISPUTE"){
  if(!s.runtime||s.stage!=="DISPUTE_INVESTIGATION")throw Error("DISPUTE_CORRECTION_NOT_ELIGIBLE");
  const patch=action.patch;
  if(!patch||typeof patch!=="object"||Array.isArray(patch)||
    !Object.keys(patch).length||Object.keys(patch).some(k=>!["agreement","identifiers","evidence","country","vendor","date"].includes(k)))
    throw Error("INVALID_DISPUTE_CORRECTION");
  if(!Array.isArray(action.sourceRefs)||!action.sourceRefs.length||
    action.sourceRefs.some(ref=>typeof ref!=="string"||ref.length<3||ref.length>120))
    throw Error("DISPUTE_CORRECTION_SOURCE_REQUIRED");
  const r=workflow.correctAndResubmit(s.runtime,patch,rationale);
  s.runtime=r;s.evidenceRefs=[...new Set([...s.evidenceRefs,...action.sourceRefs])];
  s.stage=["SOURCE_OR_RULE_HOLD","ESCALATED_HITL","ESCALATION_APPROVED_REQUIRES_RESOLUTION"].includes(r.status)?"RULE_OR_POLICY_HOLD":r.status;
  s.blocker=r.detail&&typeof r.detail==="string"?r.detail:null;
 }else if(type==="CLOSE_OPERATIONAL_CASE"){
  if(!s.runtime||s.stage!=="AP_HANDED_OVER"||
    s.runtime.snapshot?.record?.balances?.open!==0)throw Error("OPERATIONAL_CLOSURE_NOT_ELIGIBLE");
  if(!s.runtime.postingAuthorization?.actor)throw Error("HUMAN_FINANCIAL_CONTROL_NOT_RECORDED");
  s.stage="CLOSED";s.blocker=null;
 }else if(type==="NO_CLAIM_REQUIRED"){
  if(!canHuman||s.runtime?.postingAuthorization)throw Error("NO_CLAIM_DISPOSITION_NOT_ELIGIBLE");
  s.stage="CLOSED";s.blocker=null;
 }else if(type==="ESCALATE"){
  s.stage="RULE_OR_POLICY_HOLD";s.blocker="HUMAN_ESCALATED_EXCEPTION";
 }else throw Error("UNSUPPORTED_HUMAN_ACTION");
 s.version++;
 s.keys.push(key);
 s.events.push({sequence:s.events.length+1,type:"HUMAN_"+type,actor,role:action.role,rationale,
  sourceRefs:s.evidenceRefs.slice(),stage:s.stage,version:s.version,
  mockFinancialOnly:type==="AUTHORIZE_MOCK_POSTING"});
 if(s.events.length>MAX_HISTORY)throw Error("CASE_HISTORY_LIMIT");
 return s;
}
module.exports={CHANNELS,register,applyHuman,project};
