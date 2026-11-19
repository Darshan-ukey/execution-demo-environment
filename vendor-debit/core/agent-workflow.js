"use strict";
/** Deterministic, bounded multi-agent planner. Plans optional advice, not business transitions. */
const {getPersona}=require("./agent-personas");
const ROLES=Object.freeze(["intake","evidence","dispute","communication"]);
function plan(runtime,{draftCommunication=false}={}){
 if(!runtime||typeof runtime!=="object")throw Error("INVALID_RUNTIME");
 const s=runtime.snapshot,keys=[],reasons=[];
 if(!s){if(runtime.status==="INTAKE_HOLD"){keys.push("intake");reasons.push("SOURCE_INTAKE_HOLD");}}
 else{
  const state=s.record.state;
  if(s.blocker){
   if(/AGREEMENT|RULE|ASSIGNMENT/.test(s.blocker)){keys.push("intake");reasons.push("RULE_OR_AGREEMENT_HOLD");}
   else{keys.push("evidence");reasons.push("SOURCE_EVIDENCE_EXCEPTION");}
  }else if(["DISPUTED","ESCALATED","REJECTED"].includes(state.vendor)){
   keys.push("dispute");reasons.push("VENDOR_DISPUTE");
   if(draftCommunication){keys.push("communication");reasons.push("REVIEWABLE_VENDOR_DRAFT");}
  }else if(state.human==="PENDING"){
   keys.push("evidence");reasons.push("ESCALATED_EVIDENCE_OR_THRESHOLD");
  }else if(draftCommunication&&state.vendor==="SUBMITTED_MOCK"){
   keys.push("communication");reasons.push("REVIEWABLE_VENDOR_DRAFT");
  }
 }
 const sources=s?.case?.sourceRefs||s?.case?.evidence||runtime.intake?.sources?.map(x=>x.ref)||[];
 return keys.map((key,i)=>{
  const persona=getPersona(key);return {order:i+1,key,persona:persona.name,stage:persona.stage,reason:reasons[i],inputRefs:[...sources],deliverable:persona.deliverable,readOnly:true,canChangeCase:false,needsHumanApproval:!!s&&s.record.state.human==="PENDING",synthetic:true};
 });
}
async function advise(runtime,{invoke,draftCommunication=false}={}){
 if(typeof invoke!=="function")throw Error("AGENT_ADAPTER_REQUIRED");
 const scheduled=plan(runtime,{draftCommunication}),before=runtime.snapshot?JSON.stringify(runtime.snapshot):null,proposals=[];
 for(const task of scheduled){
  const evidence={synthetic:true,caseId:runtime.snapshot?.case?.id||runtime.intake?.caseId||"UNKNOWN",stage:task.stage,sourceRefs:task.inputRefs,ruleId:runtime.snapshot?.resolution?.rule?.id||null,blocker:runtime.snapshot?.blocker||null,vendorState:runtime.snapshot?.record?.state.vendor||null,reviewState:runtime.snapshot?.record?.state.human||null,objective:task.deliverable};
  let response;try{response=await invoke(task.key,JSON.stringify(evidence));}catch{response={mode:"DETERMINISTIC_FALLBACK",reason:"AGENT_ADAPTER_ERROR",proposal:null,appliedActions:[]};}
  if(!response||!["AI_PROPOSAL","DETERMINISTIC_FALLBACK"].includes(response.mode))response={mode:"DETERMINISTIC_FALLBACK",reason:"INVALID_AGENT_RESULT",proposal:null,appliedActions:[]};
  proposals.push({task,response:{mode:response.mode,persona:task.persona,provider:response.provider||null,model:response.model||null,proposal:response.proposal||null,reason:response.reason||null,appliedActions:[]}});
 }
 if(runtime.snapshot&&JSON.stringify(runtime.snapshot)!==before)throw Error("AGENT_MUTATED_CASE");
 return {caseId:runtime.snapshot?.case?.id||runtime.intake?.caseId||null,planned:scheduled,proposals,caseUnchanged:true,financialActions:[],requiresEscalation:!!runtime.snapshot&&runtime.snapshot.record.state.human==="PENDING",synthetic:true};
}
module.exports={ROLES,plan,advise};
