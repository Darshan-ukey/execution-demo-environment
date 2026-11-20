"use strict";
/** Runtime agent contracts. Contract metadata is public; capabilities are enforced by server-side workflow decisions. */
const {PERSONAS}=require("./agent-personas");
const STAGES=Object.freeze({
 intake:["SOURCE_RECEIVED","INTAKE_HOLD"], evidence:["EVIDENCE_REQUIRED","IMEI_MISMATCH","VENDOR_REJECTED"],
 dispute:["VENDOR_REJECTED","DISPUTED","REOPENED"], case_management:["CASE_CREATED","TASK_COMPLETED","ESCALATION"],
 policy_analysis:["RULE_HOLD","ELIGIBILITY_REVIEW"], exposure_analysis:["PARTIAL_ACCEPTED","OPEN_BALANCE"],
 hitl_briefing:["HUMAN_REVIEW_REQUIRED"], operations_intelligence:["METRIC_REVIEW","DRIFT_ALERT"],
 communication:["VENDOR_RESPONSE_REQUIRED","EVIDENCE_REQUESTED"],
 debit_preparation:["ELIGIBILITY_PASS","DEBIT_VALIDATION_REQUIRED"],
 vendor_response:["VENDOR_RESPONSE_RECEIVED","PARTIAL_ACCEPTED","VENDOR_REJECTED"],
 resolution_escalation:["DISPUTE_REVIEW","REPEATED_REJECTION","ESCALATION"],
 quality_control:["DRIFT_ALERT","CONTROL_FAILURE","QUALITY_REVIEW"]});
const DEFAULT=Object.freeze({contractVersion:"1.0.0",timeoutMs:30000,maxRetries:2,idempotency:"REQUIRED",requiresEvidence:true,decisionAuthority:"ADVISORY_ONLY",toolPermissions:["READ_SYNTHETIC_DATA_ONLY"],traceFields:["caseId","taskId","runId","sourceRefs","agentId","contractVersion","promptVersion","provider","model"],rollbackPolicy:"CONTROLLED_VERSION_RESTORE_WITH_AUDIT",
 hitlPolicy:"ESCALATE_ON_UNCERTAINTY",driftPolicy:"COMPARE_AGAINST_VERSIONED_CONTRACT",financialAuthority:"NONE",
 outputSchema:{summary:"string",findings:"string[]",nextActions:"string[]",evidenceRefs:"string[]",uncertainty:"string|null"}});
function build(id){const p=PERSONAS[id];if(!p)throw Error("UNKNOWN_AGENT");
 return Object.freeze({...DEFAULT,id,persona:p.name,stage:p.stage,mandate:p.mandate,triggers:[...(STAGES[id]||[])],requiredInputs:[...p.inputs],
 allowedActions:[...p.allowed],prohibitedActions:[...p.forbidden],handoffTarget:p.handoff,escalateWhen:[...p.escalateWhen],deliverable:p.deliverable,
 controlBoundary:"No autonomous financial posting or external vendor transmission; deterministic rules and authorized humans own execution decisions."});}
const CONTRACTS=Object.freeze(Object.fromEntries(Object.keys(PERSONAS).map(id=>[id,build(id)])));
function getContract(id){if(!CONTRACTS[id])throw Error("UNKNOWN_AGENT");return structuredClone(CONTRACTS[id]);}
function validateInvocation({agentId,action,trigger,inputRefs}={}){
 const c=getContract(agentId);
 if(typeof action!=="string"||!c.allowedActions.includes(action))throw Error("AGENT_ACTION_NOT_ALLOWED");
 if(trigger&&!c.triggers.includes(trigger))throw Error("AGENT_TRIGGER_NOT_ALLOWED");
 if(!Array.isArray(inputRefs)||inputRefs.length<1||inputRefs.length>30||inputRefs.some(x=>typeof x!=="string"||!x.trim()||x.length>200))throw Error("AGENT_EVIDENCE_REQUIRED");
 return {authorized:true,contractVersion:c.contractVersion,financialAuthority:c.financialAuthority};
}
function validateProposal(p){
 if(!p||typeof p!=="object"||Array.isArray(p)||Object.keys(p).some(k=>!["summary","findings","nextActions","evidenceRefs","uncertainty"].includes(k))||typeof p.summary!=="string"||p.summary.length>2000||!Array.isArray(p.findings)||!Array.isArray(p.nextActions)||!Array.isArray(p.evidenceRefs))throw Error("AGENT_OUTPUT_SCHEMA_INVALID");
 for(const key of ["findings","nextActions","evidenceRefs"])if(p[key].length>30||p[key].some(s=>typeof s!=="string"||s.length>1000))throw Error("AGENT_OUTPUT_SCHEMA_INVALID");
 if(p.uncertainty!==undefined&&p.uncertainty!==null&&typeof p.uncertainty!=="string")throw Error("AGENT_OUTPUT_SCHEMA_INVALID");
 return {valid:true};
}
function manifest(){return Object.keys(CONTRACTS).map(getContract);}
module.exports={CONTRACTS,getContract,validateInvocation,validateProposal,manifest};
