"use strict";
// Fictional downstream decisions. A matched amount is not an AP receipt or a proven recoverable residual.
const {fingerprint}=require("./fo-operational-actions"),admission=require("./bo-claim-admission");
const need=(v,c)=>{if(!v)throw Error(c)};
const num=v=>{need(v!==null&&v!==undefined&&v!==""&&Number.isSafeInteger(Number(v)),"BO_FINANCIAL_NUMERIC_INVALID");return Number(v)};
const sum=xs=>{const n=xs.reduce((a,b)=>a+b,0);need(Number.isSafeInteger(n),"BO_FINANCIAL_OVERFLOW");return n};
async function settled(db,{workspace:w,caseId,claimId,reportingRequired,match,routePolicy=null}){
 need(match?.verification?.verified===true&&match.verification.status==="VERIFIED_SIMULATED_MATCH"&&match.receipt.claimId===claimId,"BO_VERIFIED_MATCH_REQUIRED");
 const claim=await admission.loadClaim(db,{workspace:w,claimId,reportingRequired,routePolicy});
 need(!claim.claim.case_id||claim.claim.case_id===caseId,"BO_CLAIM_CASE_MISMATCH");
 if(claim.specialType)need(routePolicy?.[claim.specialType]?.allowMatching===true,"BO_SPECIAL_MATCH_POLICY_REQUIRED");
 const obs=await admission.loadPayments(db,{workspace:w,claim});
 need(obs.status==="OBSERVED_MATCHING","BO_SETTLEMENT_EVIDENCE_CHANGED");
 const rows=(await db.query("SELECT a.*,e.kind receipt_kind,e.sha256 receipt_digest FROM vd_ops.bo_allocation a JOIN vd_ops.bo_evidence e ON (e.workspace_id,e.evidence_id)=(a.workspace_id,a.verification_evidence_id) WHERE a.workspace_id=$1 AND a.claim_id=$2 AND a.state='POSTED' ORDER BY a.allocation_id",[w,claimId])).rows;
 const all=(await db.query("SELECT count(*)::int n FROM vd_ops.bo_allocation WHERE workspace_id=$1 AND claim_id=$2 AND state<>'REVERSED'",[w,claimId])).rows[0];
 need(rows.length===match.receipt.rows.length&&rows.length===all.n&&rows.every(a=>{
  const x=match.receipt.rows.find((l,j)=>a.allocation_id===(l.allocationId||match.receipt.id+"-"+(j+1)));
  return x&&a.receipt_kind==="POSTING_RECEIPT"&&a.receipt_digest===(x.receiptDigest||match.receipt.digest)&&a.verification_evidence_id===(x.verificationEvidenceId||match.verification.id)&&a.credit_id===x.creditId&&a.claim_line_id===x.claimLineId&&a.report_id===x.reportId&&a.payment_line_id===x.paymentLineId&&num(a.amount_minor)===x.amountMinor&&obs.matches.some(m=>m.creditId===x.creditId&&m.claimLineId===x.claimLineId&&m.reportId===x.reportId&&m.paymentLineId===x.paymentLineId&&m.amountMinor===x.amountMinor&&m.quantity===x.quantity);
 }),"BO_SETTLEMENT_ALLOCATION_CHANGED");
 need(obs.matches.length===rows.length&&obs.observedPaidMinor===sum(rows.map(x=>num(x.amount_minor))),"BO_NEW_PAYMENT_EVIDENCE_REVIEW");
 const lines=claim.lines.map(l=>{const matched=sum(rows.filter(a=>a.claim_line_id===l.claimLineId).map(a=>num(a.amount_minor)));return {claimLineId:l.claimLineId,eventId:l.eventId,invoice:l.invoice,vpn:l.vpn,claimMinor:l.amountMinor,matchedMinor:matched,residualMinor:l.amountMinor-matched,quantityDifference:obs.lines.find(x=>x.claimLineId===l.claimLineId)?.quantityDifference??null}});
 const residualMinor=sum(lines.map(l=>l.residualMinor)),matchedMinor=sum(lines.map(l=>l.matchedMinor));
 need(lines.every(l=>l.residualMinor>=0)&&matchedMinor===match.verification.matchedMinor&&residualMinor===match.verification.residualMinor,"BO_SETTLEMENT_TOTAL_CHANGED");
 const balances=(await db.query("SELECT credit_id,amount_minor,allocated_minor,unallocated_minor,state FROM vd_ops.bo_fund_balance WHERE workspace_id=$1 AND credit_id=ANY($2::text[]) ORDER BY credit_id",[w,[...new Set(rows.map(a=>a.credit_id))]])).rows;
 need(balances.length===new Set(rows.map(a=>a.credit_id)).size&&balances.every(x=>x.state==="RECEIVED"&&num(x.unallocated_minor)>=0&&num(x.amount_minor)===num(x.allocated_minor)+num(x.unallocated_minor)),"BO_SETTLEMENT_FUND_CHANGED");
 const pending=(await db.query("SELECT recovery_id,state,kind FROM vd_ops.bo_recovery WHERE workspace_id=$1 AND claim_id=$2 AND state<>'CLOSED' ORDER BY recovery_id",[w,claimId])).rows;
 return {claimId,claimType:claim.claim.claim_type,claimReference:claim.claim.claim_reference,programmeId:claim.claim.programme_id,entityId:claim.claim.entity_id,currency:claim.currency,claimMinor:claim.amountMinor,matchedMinor,residualMinor,lines,allocationIds:rows.map(a=>a.allocation_id),matchId:match.verification.id,pending};
}
async function prepare(db,args){
 const s=await settled(db,args),policy=args.policy;
 if(s.pending.length)return {...s,status:"EXISTING_RECOVERY_REVIEW"};
 if(s.residualMinor===0){
  if(policy?.allowSimulatedAP!==true)return {...s,status:"AP_POLICY_NOT_REGISTERED"};
  const p={...s,status:"READY_FOR_SIMULATED_AP",canPostAP:false};return {...p,digest:fingerprint(p)};
 }
 if(["PTR","PASS_THROUGH","REBATE"].includes(s.claimType))return {...s,status:"COUNTRY_AMOUNT_RESIDUAL_REVIEW"};
 if(s.claimType==="RTV"&&s.lines.some(l=>l.quantityDifference!==0))return {...s,status:"WAIT_RTV_POD_AND_QUANTITY_REVIEW"};
 if(s.claimType==="RTV"?policy?.allowRtvInvoiceRequest!==true:policy?.allowDispute!==true)return {...s,status:"RECOVERY_POLICY_NOT_REGISTERED"};
 // Exact independent completion approval, not inferred from payment report COMPLETE.
 const scope=fingerprint({claimId:s.claimId,matchId:s.matchId,lines:s.lines.filter(l=>l.residualMinor>0),currency:s.currency,residualMinor:s.residualMinor});
 const confirmations=(await db.query("SELECT a.approval_id,a.scope_digest,a.approved_minor,a.decision,e.kind FROM vd_ops.bo_approval a JOIN vd_ops.bo_evidence e ON (e.workspace_id,e.evidence_id)=(a.workspace_id,a.evidence_id) WHERE a.workspace_id=$1 AND a.claim_id=$2 AND a.recovery_id IS NULL AND a.role_code=$4 AND a.scope_digest=$3",[args.workspace,s.claimId,scope,s.claimType==='PRICE_PROTECTION'?'BUSINESS_MANAGER':'PAYMENT_COMPLETION'])).rows;
 if(confirmations.length!==1||confirmations[0].kind!=="APPROVAL"||confirmations[0].decision!=="APPROVED"||num(confirmations[0].approved_minor)!==s.residualMinor)return {...s,status:"WAIT_PAYMENT_COMPLETION_CONFIRMATION",scopeDigest:scope};
 const p={...s,status:s.claimType==="RTV"?"READY_FOR_RTV_INVOICE_REQUEST":"READY_FOR_DISPUTE_REVIEW",scopeDigest:scope,approvalId:confirmations[0].approval_id,canSend:false};return {...p,digest:fingerprint(p)};
}
async function commit(db,args,prior){
 const p=await prepare(db,args);
 need(prior?.digest&&p.digest===prior.digest&&["READY_FOR_DISPUTE_REVIEW","READY_FOR_RTV_INVOICE_REQUEST","READY_FOR_SIMULATED_AP"].includes(p.status),"BO_SETTLEMENT_PREPARATION_CHANGED");
 const w=args.workspace,actor=args.actor;need(typeof actor==="string"&&actor.trim(),"BO_SETTLEMENT_REVIEWER_REQUIRED");
 const id=(p.residualMinor?(p.claimType==="RTV"?"RTV-REQ-":"DISPUTE-"):"AP-SIM-")+fingerprint([w,p.claimId,p.digest]).slice(0,32),ev=id+"-EVIDENCE";
 if(p.residualMinor){
  await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'OTHER',$2,1,$3,now())",[w,ev,p.digest]);
  await db.query("INSERT INTO vd_ops.bo_recovery(workspace_id,recovery_id,claim_id,kind,reason,amount_minor,state,evidence_id) VALUES($1,$2,$3,$6,$7,$4,'DRAFT',$5)",[w,id,p.claimId,p.residualMinor,ev,p.claimType==='RTV'?'INVOICE_REQUEST':'DISPUTE',p.claimType==='RTV'?'Confirmed fictional price-only shortage; invoice request draft':'Confirmed fictional unpaid eligible lines; draft only']);
  for(const l of p.lines.filter(l=>l.residualMinor>0))await db.query("INSERT INTO vd_ops.bo_recovery_line(workspace_id,recovery_id,claim_id,claim_line_id,amount_minor) VALUES($1,$2,$3,$4,$5)",[w,id,p.claimId,l.claimLineId,l.residualMinor]);
 }else{
  // This is solely an internal fictional AP acknowledgement. No real ERP or funds move.
  await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'POSTING_RECEIPT',$3,1,$4,now())",[w,ev,id,p.digest]);
 }
 return {id,evidenceId:ev,claimId:p.claimId,kind:p.residualMinor?(p.claimType==="RTV"?"RTV_INVOICE_REQUEST_DRAFT":"DISPUTE_DRAFT"):"SIMULATED_AP",digest:p.digest,amountMinor:p.residualMinor||p.matchedMinor,currency:p.currency,lines:p.lines,actor,at:new Date().toISOString(),status:"COMMITTED_AWAITING_READBACK"};
}
async function verify(db,args,r){
 const s=await settled(db,args),w=args.workspace;
 const e=(await db.query("SELECT * FROM vd_ops.bo_evidence WHERE workspace_id=$1 AND evidence_id=$2",[w,r.evidenceId])).rows;
 need(e.length===1&&e[0].sha256===r.digest&&s.claimId===r.claimId&&fingerprint(s.lines)===fingerprint(r.lines),"BO_SETTLEMENT_READBACK_MISMATCH");
 if(["DISPUTE_DRAFT","RTV_INVOICE_REQUEST_DRAFT"].includes(r.kind)){
  const rec=(await db.query("SELECT * FROM vd_ops.bo_recovery WHERE workspace_id=$1 AND recovery_id=$2 AND claim_id=$3",[w,r.id,r.claimId])).rows;
  const lines=(await db.query("SELECT claim_line_id,amount_minor FROM vd_ops.bo_recovery_line WHERE workspace_id=$1 AND recovery_id=$2 AND claim_id=$3 ORDER BY claim_line_id",[w,r.id,r.claimId])).rows;
  need(e[0].kind==="OTHER"&&rec.length===1&&rec[0].state==="DRAFT"&&rec[0].kind===(r.kind==="RTV_INVOICE_REQUEST_DRAFT"?"INVOICE_REQUEST":"DISPUTE")&&rec[0].evidence_id===r.evidenceId&&num(rec[0].amount_minor)===s.residualMinor&&lines.length===s.lines.filter(l=>l.residualMinor>0).length&&lines.every(l=>s.lines.some(x=>x.claimLineId===l.claim_line_id&&x.residualMinor===num(l.amount_minor))),"BO_DISPUTE_READBACK_MISMATCH");
  return {id:r.evidenceId,status:r.kind==="RTV_INVOICE_REQUEST_DRAFT"?"VERIFIED_RTV_INVOICE_REQUEST_DRAFT":"VERIFIED_DISPUTE_DRAFT",verified:true,amountMinor:s.residualMinor,canSend:false,canClose:false,at:new Date().toISOString()};
 }
 need(r.kind==="SIMULATED_AP"&&e[0].kind==="POSTING_RECEIPT"&&e[0].source_ref===r.id&&s.residualMinor===0&&s.pending.length===0&&s.matchedMinor===r.amountMinor,"BO_AP_READBACK_MISMATCH");
 return {id:r.evidenceId,status:"VERIFIED_SIMULATED_AP",verified:true,amountMinor:s.matchedMinor,canClose:true,at:new Date().toISOString()};
}
async function close(db,args,r,v){
 need(r?.kind==="SIMULATED_AP"&&v?.verified&&v.status==="VERIFIED_SIMULATED_AP","BO_AP_VERIFICATION_REQUIRED");
 await verify(db,args,r);
 const c=await db.query("UPDATE vd_ops.bo_claim SET state='CLOSED' WHERE workspace_id=$1 AND claim_id=$2 AND state='OPEN' RETURNING claim_id,state",[args.workspace,r.claimId]);
 need(c.rows.length===1&&c.rows[0].state==="CLOSED","BO_CLOSE_FAILED");
 return {claimId:r.claimId,status:"CLOSED_SIMULATED",apReceipt:v.id,at:new Date().toISOString()};
}
module.exports={settled,prepare,commit,verify,close};
