"use strict";
/** Audits recorded case transitions. Never changes the financial or case state. */
const ACTOR_EVENTS=new Set(["ISSUE_MOCK_DEBIT","VENDOR_ACCEPT","VENDOR_PARTIAL","PREPARE_AP_HANDOVER","HANDOVER_AP"]);
function inspect(events=[]){
 if(!Array.isArray(events))throw Error("INVALID_EVENT_HISTORY");
 const findings=[],seen=new Set();let issued=0,hasValidated=false,hasSubmitted=false,hasAccepted=false,prepared=false,previous=null;
 for(let i=0;i<events.length;i++){
  const e=events[i];if(!e||typeof e.type!=="string")throw Error("INVALID_EVENT");
  if(e.sequence!==undefined&&e.sequence!==i+1)findings.push({index:i,code:"SEQUENCE_GAP"});
  if(previous&&e.before&&JSON.stringify(previous)!==JSON.stringify(e.before))findings.push({index:i,code:"STATE_CHAIN_BROKEN"});
  if(e.after)previous=e.after;
  if(e.key){if(seen.has(e.key))findings.push({index:i,code:"DUPLICATE_EVENT_KEY"});seen.add(e.key);}
  if(e.type==="VALIDATE")hasValidated=true;
  if(e.type==="ISSUE_MOCK_DEBIT"){issued++;if(!hasValidated)findings.push({index:i,code:"ISSUED_WITHOUT_VALIDATION"});if(issued>1)findings.push({index:i,code:"REISSUANCE_DETECTED"});}
  if(["SUBMIT_MOCK_VENDOR","RESUBMIT_MOCK"].includes(e.type))hasSubmitted=true;
  if(["VENDOR_ACCEPT","VENDOR_PARTIAL","VENDOR_REJECT","REJECT_RESUBMISSION"].includes(e.type)&&!hasSubmitted)findings.push({index:i,code:"VENDOR_OUTCOME_WITHOUT_SUBMISSION"});
  if(["VENDOR_ACCEPT","VENDOR_PARTIAL"].includes(e.type))hasAccepted=true;
  if(e.type==="PREPARE_AP_HANDOVER"){prepared=true;if(!hasAccepted)findings.push({index:i,code:"HANDOVER_WITHOUT_VENDOR_OUTCOME"});}
  if(e.type==="HANDOVER_AP"&&!prepared)findings.push({index:i,code:"HANDOVER_NOT_PREPARED"});
  if(ACTOR_EVENTS.has(e.type)&&!e.actor)findings.push({index:i,code:"ACTION_ACTOR_MISSING"});
 }
 return {status:findings.length?"DEVIATION":"CONFORMANT",eventCount:events.length,findings,passed:findings.length===0};
}
module.exports={inspect};
