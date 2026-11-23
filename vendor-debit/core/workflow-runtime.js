"use strict";
/** Synthetic headless lifecycle. No external writes, real settlement, or case persistence. */
const intakeModule=require("./transaction-intake"),ops=require("./demo-orchestrator");
function wrap(snapshot,intake,status,detail=null,context={}){
 const postingControl=context.humanPostingRequired===true,sourceChannel=context.sourceChannel||"DEMONSTRATION";
 const postingAuthorization=context.postingAuthorization||null;
 const manualPostingTask=status==="POSTING_HUMAN_REQUIRED"&&snapshot?{
  id:snapshot.case.id+":POSTING:"+snapshot.revision,kind:"MANDATORY_FINANCIAL_POSTING",
  owner:"Authorized Financial Processor",reason:"HUMAN_POSTING_GATE",requiresApproval:true,
  caseRevision:snapshot.revision,sourceRefs:snapshot.case.sourceRefs||[],financialEffect:false}:null;
 return {snapshot,intake,status,detail,tasks:[...tasks(snapshot),...(manualPostingTask?[manualPostingTask]:[])],
  humanPostingRequired:postingControl,sourceChannel,postingAuthorization,
  synthetic:true,apExcluded:true};
}
function tasks(s){
 if(!s)return [];
 const st=s.record.state,owner=s.assignment.owner||"UNASSIGNED";
 if(st.human==="PENDING")return [{id:s.case.id+":SUPERVISOR:"+s.revision,kind:"ESCALATED_HITL",owner:s.assignment.queue||owner,reason:s.findings.join(",")||"POLICY_THRESHOLD_OR_REPEATED_REJECTION",requiresApproval:true}];
 if(s.blocker)return [{id:s.case.id+":SOURCE:"+s.revision,kind:"SOURCE_DATA_EXCEPTION",owner,reason:s.blocker,requiresApproval:false}];
 if(st.vendor==="DISPUTED")return [{id:s.case.id+":DISPUTE:"+s.disputeCycles,kind:"DISPUTE_INVESTIGATION",owner,reason:"VENDOR_REJECTION",requiresApproval:false}];
 if(st.vendor==="PARTIALLY_ACCEPTED"&&s.record.balances.open>0)return [{id:s.case.id+":PARTIAL:"+s.revision,kind:"OUTSTANDING_VENDOR_BALANCE",owner,reason:"PARTIAL_VENDOR_ACCEPTANCE",requiresApproval:false}];
 return [];
}
function progress(runtime){
 let s=runtime.snapshot;if(!s)return runtime;
 if(s.record.state.human==="REJECTED")return wrap(s,runtime.intake,"ESCALATION_REJECTED",null,runtime);
 if(s.validatedRevision!==s.revision||s.record.state.debit==="NEW")s=ops.validate(s);
 if(s.blocker)return wrap(s,runtime.intake,"SOURCE_OR_RULE_HOLD",s.blocker,runtime);
 if(s.record.state.human==="PENDING")return wrap(s,runtime.intake,"ESCALATED_HITL",null,runtime);
 if(s.record.state.debit==="VALIDATED"){
  if(runtime.humanPostingRequired)return wrap(s,runtime.intake,"POSTING_HUMAN_REQUIRED","HUMAN_MOCK_POSTING_AUTHORIZATION_MANDATORY",runtime);
  s=ops.issue(s);
 }
 if(s.record.state.vendor==="CORRECTION_PENDING")s=ops.vendor(s,"RESUBMIT_MOCK",{actor:"Synthetic Workflow Engine",revision:s.revision});
 else if(s.record.state.vendor==="NOT_SUBMITTED"&&s.record.state.debit==="ISSUED_MOCK")s=ops.vendor(s,"SUBMIT_MOCK_VENDOR",{actor:"Synthetic Workflow Engine"});
 return wrap(s,runtime.intake,s.record.state.vendor==="SUBMITTED_MOCK"?"AWAIT_VENDOR":"IN_PROGRESS",null,runtime);
}
function start(batch,options={}){
 const context={humanPostingRequired:options.humanPostingRequired===true,sourceChannel:options.sourceChannel||"DEMONSTRATION"};
 const intake=intakeModule.normalize(batch);
 if(intake.status!=="READY")return wrap(null,intake,"INTAKE_HOLD",intake.reason,context);
 if(intake.inconsistencies.includes("INVOICE_EXCEEDS_PO")||intake.inconsistencies.includes("RECEIPT_EXCEEDS_INVOICE"))return wrap(null,intake,"INTAKE_HOLD",intake.inconsistencies.join(","),context);
 const snapshot=ops.init(intake.case);
 return progress(wrap(snapshot,intake,"INITIALIZED",null,context));
}
function vendorResponse(runtime,response){
 const s=runtime?.snapshot;if(!s||s.record.state.vendor!=="SUBMITTED_MOCK")throw Error("VENDOR_RESPONSE_NOT_EXPECTED");
 if(!response||!["ACCEPT","REJECT","PARTIAL"].includes(response.outcome))throw Error("INVALID_VENDOR_OUTCOME");
 if(typeof response.reference!=="string"||!/^[-\w./]{3,120}$/.test(response.reference))throw Error("VENDOR_RESPONSE_SOURCE_REQUIRED");
 const extra={actor:"Synthetic Vendor Response Fixture",reason:"SOURCE_REF:"+response.reference,evidenceRefs:[response.reference],revision:s.revision};
 let n;
 if(response.outcome==="ACCEPT")n=ops.vendor(s,"VENDOR_ACCEPT",extra);
 else if(response.outcome==="PARTIAL"){if(!Number.isSafeInteger(response.acceptedMinor)||response.acceptedMinor<=0||response.acceptedMinor>=s.record.amount)throw Error("INVALID_PARTIAL_ACCEPTANCE");n=ops.vendor(s,"VENDOR_PARTIAL",{...extra,accepted:response.acceptedMinor});}
 else{
  n=ops.vendor(s,"VENDOR_REJECT",extra);
  n=ops.vendor(n,"OPEN_DISPUTE",{actor:"Synthetic Workflow Engine",reason:"REJECTED:"+response.reference,evidenceRefs:[response.reference]});
  if(n.disputeCycles>=2){
   n=ops.vendor(n,"ESCALATE_DISPUTE",{actor:"Synthetic Workflow Engine",reason:"REPEATED_VENDOR_REJECTION"});
   const human=n.record.state.human;
   if(human==="NONE"||human==="APPROVED"){
    n={...n,record:require("./shared-case-events").applyEvent(n.record,{type:human==="NONE"?"OPEN_REVIEW":"REOPEN_REVIEW",actor:"Synthetic Workflow Engine",key:n.case.id+":ESCALATED_REJECTION:"+n.disputeCycles,reason:"REPEATED_VENDOR_REJECTION",revision:n.revision})};
   }
  }
  return wrap(n,runtime.intake,n.record.state.vendor==="ESCALATED"?"ESCALATED_HITL":"DISPUTE_INVESTIGATION",null,runtime);
 }
 n=ops.ap(n);
 return wrap(n,runtime.intake,response.outcome==="PARTIAL"?"AP_PARTIAL_HANDOVER_OPEN_BALANCE":"AP_HANDED_OVER",n.record.balances,runtime);
}
function correctAndResubmit(runtime,patch,rationale){
 let s=runtime?.snapshot;
 if(!s||s.record.state.vendor!=="DISPUTED")throw Error("CORRECTION_REQUIRES_OPEN_DISPUTE");
 if(typeof rationale!=="string"||!rationale.trim())throw Error("CORRECTION_RATIONALE_REQUIRED");
 s=ops.vendor(s,"REQUEST_CORRECTION_AGAIN",{actor:"Synthetic Workflow Engine",reason:rationale});
 s=ops.correct(s,patch,rationale);
 return progress(wrap(s,runtime.intake,"CORRECTION_REQUIRES_REVALIDATION",null,runtime));
}
function correctEscalated(runtime,patch,rationale){
 let s=runtime?.snapshot;
 if(!s||s.record.state.vendor!=="ESCALATED"||s.record.state.human!=="APPROVED")throw Error("ESCALATED_CORRECTION_REQUIRES_APPROVAL");
 if(typeof rationale!=="string"||!rationale.trim())throw Error("CORRECTION_RATIONALE_REQUIRED");
 s=ops.vendor(s,"REQUEST_CORRECTION_AFTER_ESCALATION",{actor:"Synthetic Workflow Engine",reason:rationale});
 s=ops.correct(s,patch,rationale);
 return progress(wrap(s,runtime.intake,"ESCALATED_CORRECTION_REQUIRES_REVALIDATION",null,runtime));
}
function supervisorDecision(runtime,{approved,rationale,actor="Synthetic Supervisor"}={}){
 let s=runtime?.snapshot;if(!s||s.record.state.human!=="PENDING")throw Error("NO_ESCALATED_HITL");
 if(typeof approved!=="boolean")throw Error("DECISION_REQUIRED");
 s=ops.review(s,approved,rationale,actor);
 if(!approved)return wrap(s,runtime.intake,"ESCALATION_REJECTED",rationale,runtime);
 if(s.record.state.vendor==="ESCALATED")return wrap(s,runtime.intake,"ESCALATION_APPROVED_REQUIRES_RESOLUTION","Human approval does not invent vendor acceptance or authorize settlement",runtime);
 return progress(wrap(s,runtime.intake,"ESCALATION_APPROVED",null,runtime));
}
// Only an explicit authorized human decision can cross the posting boundary.
// This is a MOCK issuance in the demonstration engine, not an ERP API call.
function authorizeMockPosting(runtime,{actor,role,rationale,approved=true,expectedRevision}={}){
 if(!runtime?.humanPostingRequired)throw Error("POSTING_CONTROL_NOT_ENABLED");
 if(runtime.status!=="POSTING_HUMAN_REQUIRED")throw Error("POSTING_GATE_NOT_PENDING");
 const s=runtime.snapshot;if(!s||s.blocker||s.record.state.debit!=="VALIDATED"||s.record.state.human==="PENDING")throw Error("POSTING_SOURCE_NOT_VALIDATED");
 if(!Number.isSafeInteger(expectedRevision)||expectedRevision!==s.revision)throw Error("STALE_POSTING_AUTHORIZATION");
 if(!["financial_processor","supervisor"].includes(role))throw Error("POSTING_HUMAN_ROLE_REQUIRED");
 if(typeof actor!=="string"||actor.trim().length<3||actor.length>120)throw Error("POSTING_ACTOR_REQUIRED");
 if(typeof rationale!=="string"||rationale.trim().length<12||rationale.length>600)throw Error("POSTING_RATIONALE_REQUIRED");
 if(approved!==true)return wrap(s,runtime.intake,"POSTING_REJECTED","HUMAN_POSTING_REJECTED",runtime);
 const authorization={actor:actor.trim(),role,rationale:rationale.trim(),caseRevision:s.revision,
  financialControl:"HUMAN_AUTHORIZED",mockOnly:true,authorizedAt:new Date().toISOString()};
 const issued=ops.issue(s);
 const submitted=ops.vendor(issued,"SUBMIT_MOCK_VENDOR",{
  actor:"HUMAN_AUTHORIZED_MOCK_ENGINE",reason:"POSTING_HUMAN_CONTROL_APPROVED",revision:s.revision});
 return wrap(submitted,runtime.intake,"AWAIT_VENDOR","HUMAN_AUTHORIZED_MOCK_POSTING_ONLY",{...runtime,postingAuthorization:authorization});
}
function inspect(runtime){if(!runtime?.snapshot)return {status:runtime?.status||"UNKNOWN",events:[],tasks:[],twin:null};const s=runtime.snapshot;return {status:runtime.status,tasks:tasks(s),events:s.record.events,twin:{caseId:s.case.id,states:{...s.record.state},eventCount:s.record.events.length,openMinor:s.record.balances.open,ruleId:s.resolution?.rule?.id||null,synthetic:true}};}
module.exports={start,progress,vendorResponse,correctAndResubmit,correctEscalated,supervisorDecision,authorizeMockPosting,inspect,tasks};
