"use strict";
/** Pure deterministic reference engine; no ERP writes and no AI dependency. */
const REQUIRED=["po","invoice","goodsReceipt"];
const REASONS=["SHORT_SHIPMENT","IDENTIFIER_MISMATCH","PRICE_VARIANCE","OTHER"];
function assertCase(c){if(!c||typeof c!=="object")throw Error("Case required");if(!/^[A-Za-z0-9_-]{1,48}$/.test(c.id||""))throw Error("Invalid case ID");if(!["APAC","EMEA"].includes(c.region))throw Error("Invalid region");if(!String(c.vendor||"").trim())throw Error("Vendor required");for(const key of ["ordered","invoiced","received","unitPrice"]){if(typeof c[key]!=="number"||!Number.isFinite(c[key])||c[key]<0||c[key]>10000000)throw Error("Invalid "+key)}if(typeof c.serialMatch!=="boolean")throw Error("Invalid identifier match");return true}
function evaluate(c,policy={},evidence=[]){assertCase(c);const threshold=policy.approvalThreshold??2000;if(typeof threshold!=="number"||!Number.isFinite(threshold)||threshold<0)throw Error("Invalid threshold");const amount=Math.round(Math.max(0,c.invoiced-c.received)*c.unitPrice*100)/100;const findings=[];const refs=new Set(evidence.filter(x=>x&&x.present).map(x=>x.type));const missing=REQUIRED.filter(x=>!refs.has(x));if(missing.length)findings.push("MISSING_EVIDENCE");if(c.received>c.invoiced)findings.push("NEGATIVE_VARIANCE");if(amount===0)findings.push("UNQUANTIFIED_DEBIT");if(!c.serialMatch)findings.push("IDENTIFIER_MISMATCH");if(amount>threshold)findings.push("APPROVAL_THRESHOLD");if(c.ordered<c.invoiced)findings.push("OVER_INVOICED");const blocking=findings.some(x=>["MISSING_EVIDENCE","NEGATIVE_VARIANCE","UNQUANTIFIED_DEBIT"].includes(x));return {amount,findings,missing,blocking,requiresHuman:!blocking&&findings.length>0,decision:blocking?"HOLD":findings.length?"HUMAN_REVIEW":"DRAFT_ONLY"}}
function newCase(c,evidence=[]){assertCase(c);return {case:{...c},evidence:evidence.map(x=>({...x})),state:"NEW",history:[],review:null,output:null}}
function transition(record,event,actor,policy={}){if(!record||!record.case)throw Error("Invalid record");const next={...record,history:[...record.history]};const add=(detail)=>next.history.push({sequence:next.history.length+1,event,actor,detail});const result=evaluate(record.case,policy,record.evidence);
 if(event==="ASSESS"){if(!["NEW","INVESTIGATING","HOLD"].includes(record.state))throw Error("Cannot assess from "+record.state);next.state=result.blocking?"HOLD":result.requiresHuman?"AWAITING_REVIEW":"READY_TO_DRAFT";add(result.findings.join(",")||"Reference checks passed")}
 else if(event==="INVESTIGATE"){if(!["NEW","HOLD"].includes(record.state))throw Error("Cannot investigate");next.state="INVESTIGATING";add("Investigation started")}
 else if(event==="APPROVE"){if(record.state!=="AWAITING_REVIEW")throw Error("No pending review");if(!String(actor||"").trim())throw Error("Reviewer required");next.review={actor,decision:"APPROVED"};next.state="READY_TO_DRAFT";add("Human approval recorded")}
 else if(event==="REJECT"){if(record.state!=="AWAITING_REVIEW")throw Error("No pending review");if(!String(actor||"").trim())throw Error("Reviewer required");next.review={actor,decision:"REJECTED"};next.state="REJECTED";add("Human rejection recorded")}
 else if(event==="PREPARE_DRAFT"){if(record.state!=="READY_TO_DRAFT")throw Error("Case not ready");if(result.blocking||result.requiresHuman&&!record.review?.decision?.includes("APPROVED"))throw Error("Control bypass prevented");next.output={type:"DRAFT_DEBIT_RECOMMENDATION",caseId:record.case.id,amount:result.amount,currency:"USD",postingStatus:"NOT_POSTED",apConsumer:true,findings:result.findings};next.state="DRAFTED";add("Draft prepared, no ERP write")}
 else throw Error("Unsupported event");
 return next}
function validateEvidence(item){if(!item||!REQUIRED.includes(item.type)||typeof item.present!=="boolean"||String(item.reference||"").length>80)throw Error("Invalid evidence");return {...item}}
function verifyRecord(record,policy={}) {
 if(!record||!record.case||!Array.isArray(record.evidence)||!Array.isArray(record.history)||record.history.length>500)return false;
 try {
  let rebuilt=newCase(record.case,record.evidence);
  for(const entry of record.history){
   if(!entry||entry.sequence!==rebuilt.history.length+1||!["ASSESS","INVESTIGATE","APPROVE","REJECT","PREPARE_DRAFT"].includes(entry.event)||typeof entry.actor!=="string")return false;
   rebuilt=transition(rebuilt,entry.event,entry.actor,policy);
  }
  return rebuilt.state===record.state&&JSON.stringify(rebuilt.review)===JSON.stringify(record.review)&&JSON.stringify(rebuilt.output)===JSON.stringify(record.output);
 }catch{return false}
}
module.exports={REQUIRED,REASONS,assertCase,evaluate,newCase,transition,validateEvidence,verifyRecord};
