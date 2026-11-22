"use strict";
/** Stateless synthetic execution adapter. All lifecycle transitions use canonical core modules.
 * No database, real vendor/ERP/AP action, or user authentication is implied. */
const seed=require("../vendor-debit/fixtures/structured-synthetic-cases.json");
const workflow=require("../vendor-debit/core/workflow-runtime");
const ops=require("../vendor-debit/core/demo-orchestrator");
const advisory=require("../vendor-debit/core/agent-workflow");
const {manifest}=require("../vendor-debit/core/agent-personas");
const {inspect:inspectConformance}=require("../vendor-debit/core/process-conformance");
const {catalog:caseCatalog}=require("../vendor-debit/core/case-taxonomy");
const {inspect:inspectEvidence}=require("../vendor-debit/core/evidence-matrix");
const {project}=require("../vendor-debit/core/weighted-productivity");
const MAX_ACTIONS=24;
const PATH=[
 {id:"intake",name:"Source intake",note:"PO · Invoice · Receipt / Return"},
 {id:"validate",name:"Rule & evidence",note:"Agreement · Reconciliation"},
 {id:"debit",name:"Debit created",note:"Validated mock claim"},
 {id:"vendor",name:"Vendor response",note:"Await · Accept · Reject"},
 {id:"resolution",name:"Resolution",note:"Exception / dispute branch"},
 {id:"ap",name:"AP handover",note:"Operational output only"}
];
const clone=x=>structuredClone(x);
function fixture(key,batch){
 if(key==="CUSTOM"){if(!batch||typeof batch!=="object"||Array.isArray(batch)||JSON.stringify(batch).length>30000)throw Error("INVALID_CUSTOM_INTAKE");return batch;}
 if(typeof key!=="string"||!Object.prototype.hasOwnProperty.call(seed.cases,key))throw Error("UNKNOWN_SCENARIO");
 return clone(seed.cases[key]);
}
function correction(runtime,action){
 const s=runtime.snapshot;
 if(!s)throw Error("NO_CASE_FOR_CORRECTION");
 if(typeof action.rationale!=="string"||action.rationale.trim().length<6||action.rationale.length>300)throw Error("CORRECTION_RATIONALE_REQUIRED");
 let patch;
 if(action.mode==="ADD_CONFIRMATION"){
  if(s.case.evidence.includes("VENDOR_CONFIRMATION"))throw Error("CONFIRMATION_ALREADY_PRESENT");
  patch={evidence:[...s.case.evidence,"VENDOR_CONFIRMATION"]};
 }else if(action.mode==="RECONCILE_IMEI"){
  const ids=s.case.identifiers;if(!ids||!ids.deviceIMEI)throw Error("NO_IMEI_SOURCE");
  patch={identifiers:{...ids,vendorIMEI:ids.deviceIMEI,returnIMEI:ids.deviceIMEI}};
 }else if(action.mode==="FIX_AGREEMENT"){
  if(s.case.agreement)throw Error("AGREEMENT_ALREADY_PRESENT");
  // Demo correction based on an explicitly synthetic reference, not a real rule inference.
  patch={country:"SG",vendor:"Vendor Alpha",agreement:"A-1"};
 }else throw Error("UNKNOWN_CORRECTION_MODE");
 if(s.record.state.vendor==="DISPUTED")return workflow.correctAndResubmit(runtime,patch,action.rationale);
 if(s.record.state.vendor==="ESCALATED"&&s.record.state.human==="APPROVED"){
  return workflow.correctEscalated(runtime,patch,action.rationale);
 }
 if(s.record.state.debit==="ISSUED_MOCK")throw Error("CORRECTION_REQUIRES_VENDOR_DISPUTE");
 return workflow.progress({...runtime,snapshot:ops.correct(s,patch,action.rationale)});
}
function apply(runtime,action){
 if(!action||typeof action!=="object"||Array.isArray(action))throw Error("INVALID_ACTION");
 if(runtime.closed)throw Error("CASE_ALREADY_CLOSED");
 const keys=Object.keys(action);
 if(keys.length>5||typeof action.type!=="string")throw Error("INVALID_ACTION");
 if(action.type==="REVIEW_CLOSURE"){
  const disposition=String(action.disposition||"");
  const rationale=String(action.rationale||"").trim();
  const at=String(action.at||"");
  if(!["WORK_COMPLETE","NO_CLAIM_REQUIRED"].includes(disposition)||rationale.length<12||rationale.length>300||!Number.isFinite(Date.parse(at))||at.length>40)throw Error("INVALID_CLOSURE_REVIEW");
  const complete=runtime.status==="AP_HANDED_OVER"&&Number(runtime.snapshot?.record?.balances?.open||0)===0&&!(runtime.tasks||[]).some(t=>t.requiresApproval);
  if(disposition==="WORK_COMPLETE"&&!complete)throw Error("WORK_COMPLETION_NOT_EVIDENCED");
  if(runtime.closureReview)throw Error("CLOSURE_REVIEW_ALREADY_RECORDED");
  const e={type:"HUMAN_CLOSURE_REVIEW",actor:"SYNTHETIC_HUMAN_REVIEWER",reason:rationale,at,disposition,mock:true};
  return {...runtime,closureReview:{disposition,rationale,at},closureEvents:[...(runtime.closureEvents||[]),e]};
 }
 if(action.type==="CLOSE"){
  const rationale=String(action.rationale||"").trim(),at=String(action.at||"");
  if(rationale.length<12||rationale.length>300||!Number.isFinite(Date.parse(at))||at.length>40)throw Error("INVALID_CASE_CLOSURE");
  if(!runtime.closureReview)throw Error("CLOSURE_REVIEW_REQUIRED");
  const e={type:"CASE_CLOSED",actor:"SYNTHETIC_HUMAN_REVIEWER",reason:rationale,at,disposition:runtime.closureReview.disposition,mock:true};
  return {...runtime,status:"CLOSED",detail:"Human reviewed and closed as "+runtime.closureReview.disposition,closed:true,closedAt:at,closureReason:rationale,closureEvents:[...(runtime.closureEvents||[]),e],tasks:[]};
 }
 if(action.type==="SUPERVISOR"){
  if(!["boolean"].includes(typeof action.approved)||typeof action.rationale!=="string"||action.rationale.trim().length<6||action.rationale.length>300)throw Error("INVALID_SUPERVISOR_DECISION");
  return workflow.supervisorDecision(runtime,{approved:action.approved,rationale:action.rationale.trim(),actor:"Synthetic Supervisor"});
 }
 if(action.type==="VENDOR"){
  if(!["ACCEPT","REJECT","PARTIAL"].includes(action.outcome)||typeof action.reference!=="string")throw Error("INVALID_VENDOR_INPUT");
  return workflow.vendorResponse(runtime,{outcome:action.outcome,reference:action.reference,acceptedMinor:action.acceptedMinor});
 }
 if(action.type==="CORRECT")return correction(runtime,action);
 if(action.type==="REASSIGN"){
  if(!runtime.snapshot||runtime.snapshot.assignment.status!=="ASSIGNED")throw Error("UNRESOLVED_ASSIGNMENT");
  const owner=String(action.owner||"").trim(),rationale=String(action.rationale||"").trim();
  if(!/^[\w ]{3,70}$/.test(owner)||rationale.length<6||rationale.length>300)throw Error("INVALID_REASSIGNMENT");
  const s=ops.reassign(runtime.snapshot,owner,runtime.snapshot.assignment.queue,rationale,"Synthetic Supervisor");
  return {...runtime,snapshot:s,tasks:workflow.tasks(s)};
 }
 throw Error("UNSUPPORTED_ACTION");
}
function execute(key,actions=[],batch){
 if(!Array.isArray(actions)||actions.length>MAX_ACTIONS)throw Error("ACTION_LIMIT");
 let runtime=workflow.start(fixture(key,batch));
 for(const action of actions)runtime=apply(runtime,action);
 return runtime;
}
function stages(runtime){
 const s=runtime.snapshot,events=s?.record?.events||[],k=new Set(events.map(e=>e.type)),st=s?.record?.state||{};
 const hasDispute=events.some(e=>["VENDOR_REJECT","OPEN_DISPUTE","REQUEST_CORRECTION_AGAIN","ESCALATE_DISPUTE","REJECT_RESUBMISSION"].includes(e.type));
 const ended=st.ap==="HANDED_OVER",hasVendorOutcome=events.some(e=>["VENDOR_ACCEPT","VENDOR_PARTIAL","VENDOR_REJECT","REJECT_RESUBMISSION"].includes(e.type));
 const current=ended?5:runtime.status==="INTAKE_HOLD"?0:runtime.status==="SOURCE_OR_RULE_HOLD"||runtime.status==="ESCALATED_HITL"||runtime.status==="ESCALATION_REJECTED"?1:runtime.status==="AWAIT_VENDOR"?3:runtime.status==="DISPUTE_INVESTIGATION"||runtime.status==="ESCALATION_APPROVED_REQUIRES_RESOLUTION"?4:2;
 return PATH.map((item,i)=>{
  let done=[runtime.intake?.status==="READY",k.has("VALIDATE"),k.has("ISSUE_MOCK_DEBIT"),hasVendorOutcome,hasDispute&&(k.has("RESUBMIT_MOCK")||ended),ended][i];
  if(i===4&&!hasDispute)return {...item,status:"NOT_REQUIRED"};
  if(i===4&&hasDispute&&st.vendor==="SUBMITTED_MOCK"&&k.has("RESUBMIT_MOCK"))done=true;
  return {...item,status:done?"DONE":i===current?"ACTIVE":"UPCOMING"};
 });
}
function nextActions(runtime){
 const s=runtime.snapshot;if(!s)return [];
 const status=runtime.status,out=[];
 if(runtime.closed)return out;
 if(status==="ESCALATED_HITL")out.push("SUPERVISOR");
 if(status==="AWAIT_VENDOR")out.push("VENDOR");
 if(["SOURCE_OR_RULE_HOLD","DISPUTE_INVESTIGATION","ESCALATION_APPROVED_REQUIRES_RESOLUTION"].includes(status)){
  const d=s.case;
  if(!d.agreement)out.push("FIX_AGREEMENT");
  if(d.identifiers&&d.identifiers.vendorIMEI!==d.identifiers.deviceIMEI)out.push("RECONCILE_IMEI");
  if(!d.evidence.includes("VENDOR_CONFIRMATION"))out.push("ADD_CONFIRMATION");
 }
 if(s.assignment.status==="ASSIGNED")out.push("REASSIGN");
 return out;
}
function view(runtime,key){
 const s=runtime.snapshot,source=fixtureForView(runtime),record=s?.record||null;
 const caseInfo=s?.case||runtime.intake?.case||{id:runtime.intake?.caseId||key,country:source?.country||"",vendor:source?.vendor||"",type:source?.claimType||"",date:source?.date||""};
 const documents=(source?.documents||[]).map(d=>({type:d.type,ref:d.ref,fields:d.fields,present:true}));
 const expected=s?.resolution?.rule?.evidence||[];
 for(const type of expected)if(!documents.some(d=>d.type===type))documents.push({type,ref:null,fields:{},present:false});
 const money=record?{claimMinor:record.amount,currency:record.currency,acceptedMinor:record.balances.accepted,openMinor:record.balances.open,rejectedMinor:record.balances.rejected}:{claimMinor:runtime.intake?.trigger?.amountMinor||0,currency:source?.currency||"USD",acceptedMinor:0,openMinor:runtime.intake?.trigger?.amountMinor||0,rejectedMinor:0};
 const events=record?.events.map(e=>({sequence:e.sequence,type:e.type,actor:e.actor,reason:e.reason,evidenceRefs:e.evidenceRefs,before:e.before,after:e.after,revision:e.revision,mock:e.mock}))||[];
 for(const [i,e] of (runtime.closureEvents||[]).entries())events.push({sequence:events.length+1,type:e.type,actor:e.actor,reason:e.reason,at:e.at,disposition:e.disposition,revision:(s?.revision||0)+i+1,mock:true});
 const tasks=runtime.tasks||[];
 return {key,id:caseInfo.id,country:caseInfo.country,region:["SG","IN","HK","AU","JP"].includes(caseInfo.country)?"APAC":"EMEA",vendor:caseInfo.vendor,type:caseInfo.type,agreement:caseInfo.agreement||null,date:caseInfo.date,baselineMinutes:s?.case?.baselineMinutes||source?.baselineMinutes||40,status:runtime.status,details:runtime.detail,closedAt:runtime.closedAt||null,closureReason:runtime.closureReason||null,closureReview:runtime.closureReview||null,owner:s?.assignment?.owner||"Unassigned",queue:s?.assignment?.queue||"Pending routing",ruleId:s?.resolution?.rule?.id||null,ruleContext:s?.resolution?.rule?{id:s.resolution.rule.id,effectiveFrom:s.resolution.rule.from,effectiveTo:s.resolution.rule.to,threshold:s.resolution.rule.threshold,requiredEvidence:s.resolution.rule.evidence,queue:s.resolution.rule.queue,source:"SYNTHETIC_DOMAIN_RULES"}:null,ruleStatus:s?.resolution?.status||"NOT_EVALUATED",blocker:s?.blocker||runtime.detail||null,revision:s?.revision||0,disputeCycles:s?.disputeCycles||0,states:record?.state||null,quantities: s?{ordered:s.case.ordered,invoiced:s.case.invoicedQuantity,received:s.case.received,returned:s.case.returnQuantity??null}:null,trigger:s?.trigger||runtime.intake?.trigger||null,money,documents,identifiers:s?.case.identifiers||null,tasks,hasHumanTask:tasks.some(t=>t.requiresApproval),stages:stages(runtime),events,advisory:advisory.plan(runtime),availableActions:nextActions(runtime),apPacket:s&&s.record.state.ap==="HANDED_OVER"?ops.packet(s):null,reviewRationale:s?.reviewRationale||null,settlement:"EXTERNAL_UNCONFIRMED",synthetic:true,nonPersistent:true,source:"EXECUTED_FROM_CANONICAL_ENGINE",conformance:inspectConformance(events)};
}
function fixtureForView(runtime){return runtime.intake?.case?{country:runtime.intake.case.country,vendor:runtime.intake.case.vendor,claimType:runtime.intake.case.type,documents:[]}:null;}
function result(key,actions,batch){
 const runtime=execute(key,actions,batch);
 const response=view(runtime,key);
 // Use submitted synthetic document fixture, never untrusted engine-projected documents.
 const source=fixture(key,batch);
 const normalized=runtime.snapshot?.case||null;
 response.documents=source.documents.map(d=>({type:d.type,ref:d.ref,fields:d.fields,present:true,provenance:"ORIGINAL_SYNTHETIC_SOURCE",currentFields:d.type==="IMEI"&&normalized?.identifiers&&JSON.stringify(d.fields)!==JSON.stringify(normalized.identifiers)?normalized.identifiers:null}));
 const expected=runtime.snapshot?.resolution?.rule?.evidence||[];
 const currentTypes=new Set(normalized?.evidence||[]);
 for(const type of expected)if(!response.documents.some(d=>d.type===type))response.documents.push(currentTypes.has(type)?{type,ref:response.id+"/SYNTHETIC_CORRECTION/"+type,fields:{note:"Added by a logged synthetic correction; not a source-system document"},present:true,provenance:"SYNTHETIC_CORRECTION"}:{type,ref:null,fields:{},present:false,provenance:"MISSING"});
 return response;
}
function overview(){
 const cases=Object.keys(seed.cases).map(key=>result(key,[]));
 return {source:seed.source,asOf:seed.asOf,cases,personas:manifest(),caseFamilies:caseCatalog(),stageDefinitions:PATH,modelPolicy:"READ_ONLY_ASSISTANCE",synthetic:true,nonPersistent:true};
}
function httpError(err){const msg=String(err.message||"UNKNOWN_ERROR");const known=/^(INVALID|UNKNOWN|ACTION_|UNSUPPORTED|NO_|CORRECTION_|VENDOR_|AGREEMENT_|CONFIRMATION_|REASSIGN|NOT_|Unresolved|Correction|Invalid|Revalidation|Mock|Human|Cannot|ISSUE)/.test(msg);return {status:known?422:500,error:known?msg:"DEMO_WORKFLOW_ERROR"};}
function handler(req,res){
 res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");
 try{
  if(req.method==="GET")return res.status(200).json(overview());
  if(req.method!=="POST")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
  if(req.body?.mode==="FORECAST"){const data=req.body;return res.status(200).json(project(data.segments,{targetUplift:0.52}));}
  const body=req.body||{};if(JSON.stringify(body).length>50000)throw Error("INVALID_REQUEST_SIZE");
  const item=result(body.key,body.actions||[],body.batch);
  return res.status(200).json(item);
 }catch(e){const x=httpError(e);return res.status(x.status).json({error:x.error,synthetic:true});}
}
module.exports=handler;
Object.assign(module.exports,{fixture,execute,apply,correction,stages,nextActions,view,result,overview,httpError});
