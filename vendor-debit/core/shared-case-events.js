"use strict";
/** Synthetic-only shared event contract for MVP-1. No persistence, network or ERP actions. */
const DIMENSIONS=["debit","vendor","human","ap","settlement"];
const INITIAL=Object.freeze({debit:"NEW",vendor:"NOT_SUBMITTED",human:"NONE",ap:"NOT_READY",settlement:"EXTERNAL_UNCONFIRMED"});
const ALLOWED={
 RULE_HOLD:{},
 RECORD_CORRECTION:{},
 REASSIGN_CASE:{},
 INTAKE:{debit:["NEW","INTAKE"]},
 VALIDATE:{debit:["INTAKE","VALIDATED"]},
 ISSUE_MOCK_DEBIT:{debit:["VALIDATED","ISSUED_MOCK"]},
 SUBMIT_MOCK_VENDOR:{debit:["ISSUED_MOCK","ISSUED_MOCK"],vendor:["NOT_SUBMITTED","SUBMITTED_MOCK"]},
 VENDOR_ACK:{vendor:["SUBMITTED_MOCK","ACKNOWLEDGED"]},
 VENDOR_ACCEPT:{vendor:["SUBMITTED_MOCK","ACCEPTED"]},
 VENDOR_REJECT:{vendor:["SUBMITTED_MOCK","REJECTED"]},
 VENDOR_PARTIAL:{vendor:["SUBMITTED_MOCK","PARTIALLY_ACCEPTED"]},
 REQUEST_CORRECTION:{vendor:["REJECTED","CORRECTION_PENDING"]},
 REQUEST_CORRECTION_AGAIN:{vendor:["DISPUTED","CORRECTION_PENDING"]},
 REJECT_RESUBMISSION:{vendor:["SUBMITTED_MOCK","REJECTED"]},
 REOPEN_REVIEW:{human:["APPROVED","PENDING"]},
 RESUBMIT_MOCK:{vendor:["CORRECTION_PENDING","SUBMITTED_MOCK"]},
 OPEN_DISPUTE:{vendor:["REJECTED","DISPUTED"]},
 ESCALATE_DISPUTE:{vendor:["DISPUTED","ESCALATED"]},
 REQUEST_CORRECTION_AFTER_ESCALATION:{vendor:["ESCALATED","CORRECTION_PENDING"]},
 OPEN_REVIEW:{human:["NONE","PENDING"]},
 APPROVE_REVIEW:{human:["PENDING","APPROVED"]},
 REJECT_REVIEW:{human:["PENDING","REJECTED"]},
 PREPARE_AP_HANDOVER:{ap:["NOT_READY","READY"]},
 HANDOVER_AP:{ap:["READY","HANDED_OVER"]}
};
function createCase(id,amount,currency="USD"){
 if(!/^[\w-]{1,48}$/.test(id))throw Error("Invalid case ID");
 if(!Number.isSafeInteger(amount)||amount<0)throw Error("Amount must be nonnegative integer minor units");
 if(!/^[A-Z]{3}$/.test(currency))throw Error("Invalid currency");
 return {id,amount,currency,state:{...INITIAL},events:[],idempotencyKeys:[],balances:{accepted:0,rejected:0,open:amount}};
}
function applyEvent(record,event){
 if(!record||!event||!ALLOWED[event.type])throw Error("Unknown event");
 if(typeof event.actor!=="string"||!event.actor.trim())throw Error("Actor required");
 if(typeof event.key!=="string"||!event.key.trim())throw Error("Idempotency key required");
 if(record.idempotencyKeys.includes(event.key))return record;
 const spec=ALLOWED[event.type];const next={...record.state};
 for(const [dim,[before,after]] of Object.entries(spec)){if(next[dim]!==before)throw Error("Invalid "+event.type+" transition: "+dim);next[dim]=after}
 if(["ISSUE_MOCK_DEBIT","APPROVE_REVIEW","REJECT_REVIEW"].includes(event.type)&&!event.authorized)throw Error("Mock debit authorization required");
 if(["RULE_HOLD","RECORD_CORRECTION","REASSIGN_CASE"].includes(event.type)&&!String(event.reason||"").trim())throw Error("Audit reason required");
 if(event.type==="ISSUE_MOCK_DEBIT"&&record.amount===0)throw Error("Unquantified debit blocked");
 if(event.type==="RESUBMIT_MOCK"&&!event.revalidated)throw Error("Revalidation required before resubmission");
 if(event.type==="PREPARE_AP_HANDOVER"&&!["ACCEPTED","PARTIALLY_ACCEPTED"].includes(record.state.vendor))throw Error("Vendor outcome required");
 let balances={...record.balances};
 if(event.type==="VENDOR_ACCEPT")balances={accepted:record.amount,rejected:0,open:0};
 if(event.type==="VENDOR_PARTIAL"){
  if(!Number.isSafeInteger(event.accepted)||event.accepted<0||event.accepted>record.amount)throw Error("Invalid partial amount");
  balances={accepted:event.accepted,rejected:0,open:record.amount-event.accepted};
 }
 if(balances.accepted+balances.rejected+balances.open!==record.amount)throw Error("Balance invariant violated");
 const entry=Object.freeze({sequence:record.events.length+1,type:event.type,actor:event.actor,key:event.key,before:Object.freeze({...record.state}),after:Object.freeze({...next}),evidenceRefs:Object.freeze(Array.isArray(event.evidenceRefs)?[...event.evidenceRefs]:[]),revision:event.revision??0,reason:event.reason||null,mock:true});
 return {...record,state:next,balances,events:[...record.events,entry],idempotencyKeys:[...record.idempotencyKeys,event.key]};
}
module.exports={DIMENSIONS,INITIAL,ALLOWED,createCase,applyEvent};
