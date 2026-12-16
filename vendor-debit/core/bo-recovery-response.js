"use strict";
// A recovery draft is not external acceptance. Resolve only independently registered
// fictional response evidence and exact received funds; never synthesize a vendor payment.
const {fingerprint}=require("./fo-operational-actions");
const admission=require("./bo-claim-admission");
const need=(v,c)=>{if(!v)throw Error(c)};
const number=v=>{need(v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isSafeInteger(Number(v)),"BO_RECOVERY_NUMERIC_INVALID");return Number(v)};
const total=xs=>{const n=xs.reduce((a,b)=>a+b,0);need(Number.isSafeInteger(n),"BO_RECOVERY_OVERFLOW");return n};
const one=(r,c)=>{need(r.rows.length===1,c);return r.rows[0]};
const rowsOf=async(db,sql,args)=>(await db.query(sql,args)).rows;
async function prepare(db,args){
 const {workspace:w,caseId,claimId,reportingRequired,routePolicy=null,match,recovery,policy}=args;
 need(policy?.allowRecoveryResponse===true,"BO_RECOVERY_RESPONSE_POLICY_REQUIRED");
 const r=recovery?.receipt,v=recovery?.verification;
 need(r&&v?.verified&&["VERIFIED_DISPUTE_DRAFT","VERIFIED_RTV_INVOICE_REQUEST_DRAFT"].includes(v.status)&&r.claimId===claimId&&match?.verification?.verified&&match.receipt.claimId===claimId,"BO_RECOVERY_VERIFIED_DRAFT_REQUIRED");
 const claim=await admission.loadClaim(db,{workspace:w,claimId,reportingRequired,routePolicy});
 need(!claim.claim.case_id||claim.claim.case_id===caseId,"BO_CLAIM_CASE_MISMATCH");
 const rec=one(await db.query("SELECT r.*,e.sha256,e.kind evidence_kind FROM vd_ops.bo_recovery r JOIN vd_ops.bo_evidence e ON (e.workspace_id,e.evidence_id)=(r.workspace_id,r.evidence_id) WHERE r.workspace_id=$1 AND r.recovery_id=$2 AND r.claim_id=$3",[w,r.id,claimId]),"BO_RECOVERY_DRAFT_MISSING");
 need(["DRAFT","WAIT_EVIDENCE","ACCEPTED","REJECTED","CLOSED"].includes(rec.state)&&rec.evidence_id===r.evidenceId&&rec.sha256===r.digest&&rec.evidence_kind==="OTHER"&&number(rec.amount_minor)===r.amountMinor&&rec.kind===(r.kind==="RTV_INVOICE_REQUEST_DRAFT"?"INVOICE_REQUEST":"DISPUTE"),"BO_RECOVERY_DRAFT_CHANGED");
 const lines=await rowsOf(db,"SELECT claim_line_id,amount_minor FROM vd_ops.bo_recovery_line WHERE workspace_id=$1 AND recovery_id=$2 AND claim_id=$3 ORDER BY claim_line_id",[w,r.id,claimId]);
 const expected=r.lines.filter(l=>l.residualMinor>0).map(l=>({claimLineId:l.claimLineId,amountMinor:l.residualMinor})).sort((a,b)=>a.claimLineId.localeCompare(b.claimLineId));
 need(lines.length===expected.length&&lines.every((l,i)=>l.claim_line_id===expected[i].claimLineId&&number(l.amount_minor)===expected[i].amountMinor)&&total(expected.map(x=>x.amountMinor))===r.amountMinor,"BO_RECOVERY_LINES_CHANGED");
 const scopeDigest=fingerprint({recoveryId:r.id,claimId,draftDigest:r.digest,kind:rec.kind,currency:claim.currency,amountMinor:r.amountMinor,lines:expected});
 const role=rec.kind==="INVOICE_REQUEST"?"ISSUED_INVOICE":"VENDOR_RESPONSE";
 const responses=await rowsOf(db,"SELECT a.*,e.kind evidence_kind,e.source_ref,e.sha256 FROM vd_ops.bo_approval a JOIN vd_ops.bo_evidence e ON (e.workspace_id,e.evidence_id)=(a.workspace_id,a.evidence_id) WHERE a.workspace_id=$1 AND a.recovery_id=$2 AND a.claim_id=$3 AND a.role_code=$4 ORDER BY a.approval_id",[w,r.id,claimId,role]);
 const base={recoveryId:r.id,claimId,kind:rec.kind,currency:claim.currency,amountMinor:r.amountMinor,scopeDigest,lines:expected,canCloseClaim:false,canSend:false};
 if(responses.length===0)return {...base,status:"WAIT_INDEPENDENT_RECOVERY_RESPONSE"};
 if(responses.length!==1)return {...base,status:"RECOVERY_RESPONSE_AMBIGUOUS"};
 const a=responses[0];
 if(a.scope_digest!==scopeDigest||number(a.approved_minor)!==r.amountMinor||a.evidence_kind!==(rec.kind==="INVOICE_REQUEST"?"INVOICE":"OTHER")||!a.source_ref||!a.sha256)return {...base,status:"RECOVERY_RESPONSE_SCOPE_MISMATCH"};
 if(a.decision==="PENDING")return {...base,status:"WAIT_INDEPENDENT_RECOVERY_RESPONSE"};
 if(a.decision==="REJECTED")return {...base,status:"RECOVERY_REJECTED_REVIEW",responseId:a.approval_id,responseEvidenceId:a.evidence_id,externalReference:a.source_ref};
 need(a.decision==="APPROVED","BO_RECOVERY_RESPONSE_INVALID");
 const result={...base,status:rec.kind==="INVOICE_REQUEST"?"READY_FOR_ISSUED_INVOICE_ACK":"READY_FOR_VENDOR_ACCEPTANCE",responseId:a.approval_id,responseEvidenceId:a.evidence_id,externalReference:a.source_ref};
 return {...result,digest:fingerprint(result)};
}
async function commit(db,args,prior){
 const p=await prepare(db,args);
 need(prior?.digest&&p.digest===prior.digest&&["READY_FOR_ISSUED_INVOICE_ACK","READY_FOR_VENDOR_ACCEPTANCE"].includes(p.status),"BO_RECOVERY_RESPONSE_CHANGED");
 const w=args.workspace;
 need(typeof args.actor==="string"&&args.actor.trim(),"BO_RECOVERY_REVIEWER_REQUIRED");
 // Accept the exact response. RTV reclaim closure is not main claim/financial closure.
 const state=p.kind==="INVOICE_REQUEST"?"CLOSED":"ACCEPTED";
 const r=await db.query("UPDATE vd_ops.bo_recovery SET state=$4,external_reference=$5 WHERE workspace_id=$1 AND recovery_id=$2 AND claim_id=$3 AND state IN ('DRAFT','WAIT_EVIDENCE') RETURNING recovery_id,state",[w,p.recoveryId,p.claimId,state,p.externalReference]);
 need(r.rows.length===1,"BO_RECOVERY_RESPONSE_ALREADY_APPLIED");
 const id="REC-ACK-"+fingerprint([w,p.recoveryId,p.digest]).slice(0,32);
 await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'OTHER',$2,1,$3,now())",[w,id,p.digest]);
 return {...p,id,state,actor:args.actor,at:new Date().toISOString(),status:"RECOVERY_RESPONSE_COMMITTED_AWAITING_READBACK"};
}
async function verify(db,args,r){
 const p=await prepare(db,args),w=args.workspace;
 need(p.digest===r.digest&&p.responseId===r.responseId&&p.responseEvidenceId===r.responseEvidenceId,"BO_RECOVERY_RESPONSE_READBACK_CHANGED");
 const observed=one(await db.query("SELECT state,external_reference,amount_minor FROM vd_ops.bo_recovery WHERE workspace_id=$1 AND recovery_id=$2 AND claim_id=$3",[w,r.recoveryId,r.claimId]),"BO_RECOVERY_READBACK_MISSING");
 const ev=one(await db.query("SELECT sha256,kind FROM vd_ops.bo_evidence WHERE workspace_id=$1 AND evidence_id=$2",[w,r.id]),"BO_RECOVERY_ACK_MISSING");
 need(observed.state===r.state&&observed.external_reference===r.externalReference&&number(observed.amount_minor)===r.amountMinor&&ev.kind==="OTHER"&&ev.sha256===r.digest,"BO_RECOVERY_READBACK_MISMATCH");
 return {id:r.id,status:r.state==="CLOSED"?"VERIFIED_ISSUED_INVOICE_RECLAIM_CLOSED":"VERIFIED_VENDOR_ACCEPTANCE_AWAITING_FUNDS",verified:true,recoveryState:r.state,amountMinor:r.amountMinor,externalReference:r.externalReference,canCloseClaim:false,canPostAP:false,at:new Date().toISOString()};
}

// Recovery follow-up is a new independently reviewed allocation batch, not a replay of the original.
async function prepareFunds(db,args){
 const {workspace:w,caseId,claimId,reportingRequired,routePolicy=null,match,recoveryResponse,policy}=args;
 need(policy?.allowRecoveryResponse===true&&policy?.allowRecoveryMatching===true,"BO_RECOVERY_MATCH_POLICY_REQUIRED");
 const ack=recoveryResponse?.receipt,av=recoveryResponse?.verification;
 need(ack&&av?.verified&&ack.claimId===claimId&&match?.verification?.verified&&match.receipt.claimId===claimId,"BO_RECOVERY_ACK_REQUIRED");
 await verify(db,args,ack);
 const claim=await admission.loadClaim(db,{workspace:w,claimId,reportingRequired,routePolicy});
 need(!claim.claim.case_id||claim.claim.case_id===caseId,"BO_CLAIM_CASE_MISMATCH");
 const obs=await admission.loadPayments(db,{workspace:w,claim});
 const base={claimId,recoveryId:ack.recoveryId,currency:claim.currency,claimMinor:claim.amountMinor,priorMatchedMinor:match.verification.matchedMinor,residualMinor:ack.amountMinor,observed:obs,canPostAP:false};
 if(obs.status!=="OBSERVED_MATCHING")return {...base,status:obs.status};
 const old=await rowsOf(db,"SELECT a.*,e.sha256 receipt_digest,e.kind receipt_kind FROM vd_ops.bo_allocation a JOIN vd_ops.bo_evidence e ON (e.workspace_id,e.evidence_id)=(a.workspace_id,a.verification_evidence_id) WHERE a.workspace_id=$1 AND a.claim_id=$2 AND a.state<>'REVERSED' ORDER BY a.allocation_id",[w,claimId]);
 const prior=match.receipt.rows.map((x,i)=>({...x,allocationId:x.allocationId||match.receipt.id+"-"+(i+1),verificationEvidenceId:x.verificationEvidenceId||match.verification.id,receiptDigest:x.receiptDigest||match.receipt.digest}));
 need(old.length===prior.length&&old.every(a=>{const x=prior.find(p=>p.allocationId===a.allocation_id);return x&&a.state==="POSTED"&&a.receipt_kind==="POSTING_RECEIPT"&&a.receipt_digest===x.receiptDigest&&a.verification_evidence_id===x.verificationEvidenceId&&a.credit_id===x.creditId&&a.claim_line_id===x.claimLineId&&a.report_id===x.reportId&&a.payment_line_id===x.paymentLineId&&number(a.amount_minor)===x.amountMinor&&obs.matches.some(m=>m.creditId===x.creditId&&m.claimLineId===x.claimLineId&&m.reportId===x.reportId&&m.paymentLineId===x.paymentLineId&&m.amountMinor===x.amountMinor&&m.quantity===x.quantity);}),"BO_RECOVERY_PRIOR_ALLOCATION_CHANGED");
 const newRows=obs.matches.filter(m=>!prior.some(x=>x.reportId===m.reportId&&x.paymentLineId===m.paymentLineId));
 if(!newRows.length)return {...base,status:"WAIT_RECOVERY_FUNDS"};
 if(obs.observedPaidMinor!==claim.amountMinor)return {...base,status:obs.observedPaidMinor>claim.amountMinor?"RECOVERY_OVERPAYMENT_REVIEW":"WAIT_FULL_RECOVERY_FUNDS"};
 for(const x of newRows){
  const l=claim.lines.find(q=>q.claimLineId===x.claimLineId);
  if(!l||x.amountMinor<=0||(!claim.allowPartialRateMatch&&claim.matchGrain!=="EXACT_COUNTRY_AMOUNT"&&x.amountMinor!==x.quantity*l.unitMinor))return {...base,status:"RECOVERY_PAYMENT_TERMS_REVIEW"};
  const used=one(await db.query("SELECT count(*)::int n FROM vd_ops.bo_allocation WHERE workspace_id=$1 AND report_id=$2 AND payment_line_id=$3 AND state<>'REVERSED'",[w,x.reportId,x.paymentLineId]),"BO_RECOVERY_PAYMENT_LOOKUP");
  if(used.n!==0)return {...base,status:"RECOVERY_PAYMENT_ALREADY_ALLOCATED"};
  const other=one(await db.query("SELECT count(*)::int n FROM vd_ops.bo_claim_line l JOIN vd_ops.bo_claim c USING(workspace_id,claim_id) JOIN vd_ops.programme p USING(workspace_id,programme_id) WHERE l.workspace_id=$1 AND c.claim_id<>$2 AND c.state<>'CANCELLED' AND c.vendor_reference=$3 AND c.entity_id=$4 AND p.vendor_id=$5 AND c.currency=$6 AND l.invoice_number IS NOT DISTINCT FROM $7 AND l.vpn IS NOT DISTINCT FROM $8",[w,claimId,claim.claim.vendor_reference,claim.claim.entity_id,claim.vendorId,claim.currency,l.invoice,l.vpn]),"BO_RECOVERY_PAYMENT_LOOKUP");
  if(other.n!==0)return {...base,status:"RECOVERY_PAYMENT_OWNER_AMBIGUOUS"};
 }
 const rows=newRows.map(m=>({claimLineId:m.claimLineId,creditId:m.creditId,reportId:m.reportId,paymentLineId:m.paymentLineId,amountMinor:m.amountMinor,quantity:m.quantity}));
 if(total(rows.map(x=>x.amountMinor))!==ack.amountMinor||ack.lines.some(l=>total(rows.filter(x=>x.claimLineId===l.claimLineId).map(x=>x.amountMinor))!==l.amountMinor)||rows.some(x=>!ack.lines.some(l=>l.claimLineId===x.claimLineId)))return {...base,status:"RECOVERY_RESIDUAL_LINE_MISMATCH"};
 for(const l of obs.lines)if(l.observedPaidMinor!==l.claimMinor||l.claimQuantity!==null&&l.observedPaidQuantity!==l.claimQuantity)return {...base,status:"RECOVERY_QUANTITY_OR_AMOUNT_REVIEW"};
 for(const id of new Set(rows.map(x=>x.creditId))){
  const f=one(await db.query("SELECT c.state,c.amount_minor,COALESCE((SELECT sum(a.amount_minor) FROM vd_ops.bo_allocation a WHERE a.workspace_id=c.workspace_id AND a.credit_id=c.credit_id AND a.state<>'REVERSED'),0) used_minor FROM vd_ops.bo_credit_note c WHERE c.workspace_id=$1 AND c.credit_id=$2 FOR UPDATE",[w,id]),"BO_RECOVERY_FUND_MISSING");
  if(f.state!=="RECEIVED"||number(f.amount_minor)-number(f.used_minor)<total(rows.filter(x=>x.creditId===id).map(x=>x.amountMinor)))return {...base,status:"RECOVERY_INSUFFICIENT_FUNDS"};
 }
 const p={...base,status:"READY_FOR_RECOVERY_MATCH",rows,prior};
 return {...p,digest:fingerprint(p)};
}
async function commitFunds(db,args,prior){
 const p=await prepareFunds(db,args);
 need(prior?.digest&&p.digest===prior.digest&&p.status==="READY_FOR_RECOVERY_MATCH","BO_RECOVERY_FUND_PLAN_CHANGED");
 const w=args.workspace,id="REC-MATCH-"+fingerprint([w,p.claimId,p.digest]).slice(0,32);
 for(const [i,r] of p.rows.entries()){
  const aid=id+"-"+(i+1);
  await db.query("INSERT INTO vd_ops.bo_allocation(workspace_id,allocation_id,credit_id,claim_id,claim_line_id,report_id,payment_line_id,amount_minor,idempotency_key,state) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$2,'DRAFT')",[w,aid,r.creditId,p.claimId,r.claimLineId,r.reportId,r.paymentLineId,r.amountMinor]);
 }
 return {...p,id,status:"RECOVERY_MATCH_COMMITTED_AWAITING_READBACK",actor:args.actor,at:new Date().toISOString()};
}
async function verifyFunds(db,args,r){
 const w=args.workspace;
 await verify(db,args,args.recoveryResponse.receipt);
 const claim=await admission.loadClaim(db,{workspace:w,claimId:r.claimId,reportingRequired:args.reportingRequired,routePolicy:args.routePolicy});
 const obs=await admission.loadPayments(db,{workspace:w,claim});
 need(obs.status==="OBSERVED_MATCHING"&&obs.observedPaidMinor===r.claimMinor&&obs.lines.every(l=>l.observedPaidMinor===l.claimMinor&&(l.claimQuantity===null||l.observedPaidQuantity===l.claimQuantity)),"BO_RECOVERY_MATCH_READBACK_CHANGED");
 const expected=[...r.prior,...r.rows.map((x,i)=>({...x,allocationId:r.id+"-"+(i+1),verificationEvidenceId:r.id+"-VERIFY",receiptDigest:r.digest}))];
 const actual=await rowsOf(db,"SELECT * FROM vd_ops.bo_allocation WHERE workspace_id=$1 AND claim_id=$2 AND state<>'REVERSED' ORDER BY allocation_id",[w,r.claimId]);
 need(actual.length===expected.length&&actual.every(a=>{const x=expected.find(p=>p.allocationId===a.allocation_id),isNew=a.allocation_id.startsWith(r.id+"-");return x&&a.state===(isNew?"DRAFT":"POSTED")&&(isNew||a.verification_evidence_id===x.verificationEvidenceId)&&a.credit_id===x.creditId&&a.claim_line_id===x.claimLineId&&a.report_id===x.reportId&&a.payment_line_id===x.paymentLineId&&number(a.amount_minor)===x.amountMinor&&obs.matches.some(m=>m.creditId===x.creditId&&m.claimLineId===x.claimLineId&&m.reportId===x.reportId&&m.paymentLineId===x.paymentLineId&&m.amountMinor===x.amountMinor&&m.quantity===x.quantity);}),"BO_RECOVERY_MATCH_READBACK_MISMATCH");
 for(const x of r.prior){
  const ev=one(await db.query("SELECT kind,sha256 FROM vd_ops.bo_evidence WHERE workspace_id=$1 AND evidence_id=$2",[w,x.verificationEvidenceId]),"BO_RECOVERY_PRIOR_RECEIPT_MISSING");
  need(ev.kind==="POSTING_RECEIPT"&&ev.sha256===x.receiptDigest,"BO_RECOVERY_PRIOR_RECEIPT_CHANGED");
 }
 for(const id of new Set(expected.map(x=>x.creditId))){
  const f=one(await db.query("SELECT c.state,c.amount_minor,COALESCE((SELECT sum(a.amount_minor) FROM vd_ops.bo_allocation a WHERE a.workspace_id=c.workspace_id AND a.credit_id=c.credit_id AND a.state<>'REVERSED'),0) used_minor FROM vd_ops.bo_credit_note c WHERE c.workspace_id=$1 AND c.credit_id=$2 FOR UPDATE",[w,id]),"BO_RECOVERY_FUND_MISSING");
  need(f.state==="RECEIVED"&&number(f.used_minor)<=number(f.amount_minor),"BO_RECOVERY_FUND_OVERDRAW");
 }
 const ev=r.id+"-VERIFY";
 await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'POSTING_RECEIPT',$2,1,$3,now())",[w,ev,r.digest]);
 const changed=await db.query("UPDATE vd_ops.bo_allocation SET state='POSTED',verification_evidence_id=$3 WHERE workspace_id=$1 AND claim_id=$2 AND state='DRAFT' RETURNING allocation_id",[w,r.claimId,ev]);
 need(changed.rows.length===r.rows.length,"BO_RECOVERY_ALLOCATION_COMMIT_MISMATCH");
 const done=await db.query("UPDATE vd_ops.bo_recovery SET state='CLOSED' WHERE workspace_id=$1 AND recovery_id=$2 AND claim_id=$3 AND state IN ('ACCEPTED','CLOSED') RETURNING recovery_id,state",[w,r.recoveryId,r.claimId]);
 need(done.rows.length===1,"BO_RECOVERY_CLOSURE_MISMATCH");
 const balances=(await rowsOf(db,"SELECT credit_id,amount_minor,allocated_minor,unallocated_minor FROM vd_ops.bo_fund_balance WHERE workspace_id=$1 AND credit_id=ANY($2::text[]) ORDER BY credit_id",[w,[...new Set(expected.map(x=>x.creditId))]])).map(x=>({creditId:x.credit_id,amountMinor:number(x.amount_minor),allocatedMinor:number(x.allocated_minor),unallocatedMinor:number(x.unallocated_minor)}));
 need(balances.every(x=>x.unallocatedMinor>=0&&x.amountMinor===x.allocatedMinor+x.unallocatedMinor)&&total(expected.map(x=>x.amountMinor))===r.claimMinor,"BO_RECOVERY_FUND_CONSERVATION");
 const aggregate={receipt:{id:r.id,claimId:r.claimId,actor:r.actor,digest:r.digest,rows:expected,currency:r.currency,allocationMinor:r.claimMinor,residualMinor:0,reportingRequired:args.reportingRequired,status:"COMBINED_VERIFIED_MATCH",at:r.at},verification:{id:ev,status:"VERIFIED_SIMULATED_MATCH",verified:true,matchedMinor:r.claimMinor,residualMinor:0,balances,canPostAP:false,canDispute:false,at:new Date().toISOString()}};
 return {id:ev,status:"VERIFIED_RECOVERY_FUNDS_MATCHED",verified:true,recoveryId:r.recoveryId,amountMinor:r.residualMinor,aggregate,canPostAP:false,at:new Date().toISOString()};
}
module.exports={prepare,commit,verify,prepareFunds,commitFunds,verifyFunds};
