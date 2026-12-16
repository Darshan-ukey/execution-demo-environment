"use strict";
// Bounded simulated fund matching. No AP posting, external call or automatic dispute.
const {fingerprint}=require("./fo-operational-actions");
const admission=require("./bo-claim-admission");
const need=(v,c)=>{if(!v)throw Error(c)};
const n=v=>{need(v!==null&&v!==""&&Number.isSafeInteger(Number(v)),"BO_INVALID_AMOUNT");return Number(v)};
const sum=xs=>{const s=xs.reduce((a,b)=>a+b,0);need(Number.isSafeInteger(s),"BO_AMOUNT_OVERFLOW");return s};
async function prepare(db,{workspace:w,claimId,reportingRequired,caseId,routePolicy=null}){
 const claim=await admission.loadClaim(db,{workspace:w,claimId,reportingRequired,routePolicy});
 need(!claim.claim.case_id||claim.claim.case_id===caseId,"BO_CLAIM_CASE_MISMATCH");
 if(claim.specialType)need(routePolicy?.[claim.specialType]?.allowMatching===true,"BO_SPECIAL_MATCH_POLICY_REQUIRED");
 const observed=await admission.loadPayments(db,{workspace:w,claim});
 const existing=(await db.query("SELECT * FROM vd_ops.bo_allocation WHERE workspace_id=$1 AND claim_id=$2 AND state<>'REVERSED' ORDER BY allocation_id",[w,claimId])).rows;
 const result={claimId,currency:claim.currency,claimMinor:claim.amountMinor,claimQuantity:claim.quantity,observed,existing:existing.map(x=>({id:x.allocation_id,state:x.state,amountMinor:n(x.amount_minor)})),canAllocate:false};
 if(existing.length)return {...result,status:"EXISTING_ALLOCATION_REVIEW"};
 if(observed.status!=="OBSERVED_MATCHING")return {...result,status:observed.status};
 // Positive promotional payments only. Do not infer that an observed shortfall is recoverable.
 if(observed.lines.some(l=>l.observedPaidMinor>l.claimMinor||l.observedPaidQuantity>l.claimQuantity))return {...result,status:"OVERPAYMENT_REVIEW"};
 const rows=[];
 for(const m of observed.matches){
  if(m.amountMinor===0)continue;
  const line=claim.lines.find(l=>l.claimLineId===m.claimLineId);
  need(line,"BO_MATCH_LINE_MISSING");
  // Same invoice/VPN/payment key cannot be allocated to another claim.
  const used=(await db.query("SELECT count(*)::int n FROM vd_ops.bo_allocation WHERE workspace_id=$1 AND report_id=$2 AND payment_line_id=$3 AND state<>'REVERSED'",[w,m.reportId,m.paymentLineId])).rows[0];
  if(n(used.n)>0)return {...result,status:"PAYMENT_ALREADY_ALLOCATED_REVIEW"};
  const other=(await db.query("SELECT count(*)::int n FROM vd_ops.bo_claim_line l JOIN vd_ops.bo_claim c USING(workspace_id,claim_id) JOIN vd_ops.programme p USING(workspace_id,programme_id) WHERE l.workspace_id=$1 AND c.claim_id<>$2 AND c.state<>'CANCELLED' AND c.vendor_reference=$3 AND c.entity_id=$4 AND p.vendor_id=$5 AND c.currency=$6 AND l.invoice_number IS NOT DISTINCT FROM $7 AND l.vpn IS NOT DISTINCT FROM $8",[w,claimId,claim.claim.vendor_reference,claim.claim.entity_id,claim.vendorId,claim.currency,line.invoice,line.vpn])).rows[0];
  if(n(other.n)>0)return {...result,status:"AMBIGUOUS_PAYMENT_OWNER_REVIEW"};
  if(claim.matchGrain!=='EXACT_COUNTRY_AMOUNT'&&!claim.allowPartialRateMatch&&m.amountMinor!==m.quantity*line.unitMinor)return {...result,status:"PAYMENT_RATE_VARIANCE_REVIEW"};
  rows.push({claimLineId:m.claimLineId,creditId:m.creditId,reportId:m.reportId,paymentLineId:m.paymentLineId,amountMinor:m.amountMinor,quantity:m.quantity});
 }
 if(!rows.length)return {...result,status:"WAIT_PAYMENT_EVIDENCE"};
 for(const id of new Set(rows.map(x=>x.creditId))){
  const f=(await db.query("SELECT c.state,c.amount_minor,COALESCE((SELECT sum(a.amount_minor) FROM vd_ops.bo_allocation a WHERE a.workspace_id=c.workspace_id AND a.credit_id=c.credit_id AND a.state<>'REVERSED'),0) used_minor FROM vd_ops.bo_credit_note c WHERE c.workspace_id=$1 AND c.credit_id=$2",[w,id])).rows;
  if(f.length!==1||f[0].state!=="RECEIVED"||n(f[0].amount_minor)-n(f[0].used_minor)<sum(rows.filter(r=>r.creditId===id).map(r=>r.amountMinor)))return {...result,status:"INSUFFICIENT_FUND_REVIEW"};
 }
 const allocationMinor=sum(rows.map(r=>r.amountMinor));
 const plan={...result,status:"READY_FOR_MATCH_REVIEW",rows,allocationMinor,residualMinor:claim.amountMinor-allocationMinor,canAllocate:true,canDispute:false};
 return {...plan,digest:fingerprint(plan)};
}
async function commit(db,args,prior){
 const {workspace:w,claimId,actor}=args;
 need(typeof actor==="string"&&actor.trim().length>0&&prior?.status==="READY_FOR_MATCH_REVIEW","BO_MATCH_REVIEW_REQUIRED");
 const fresh=await prepare(db,args);
 need(fresh.status==="READY_FOR_MATCH_REVIEW"&&fresh.digest===prior.digest,"BO_MATCH_PREPARATION_CHANGED");
 const id="MATCH-"+fingerprint([w,claimId,fresh.digest]).slice(0,32);
 for(let i=0;i<fresh.rows.length;i++){
  const r=fresh.rows[i],aid=id+"-"+(i+1);
  await db.query("INSERT INTO vd_ops.bo_allocation(workspace_id,allocation_id,credit_id,claim_id,claim_line_id,report_id,payment_line_id,amount_minor,idempotency_key,state) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$2,'DRAFT')",[w,aid,r.creditId,claimId,r.claimLineId,r.reportId,r.paymentLineId,r.amountMinor]);
 }
 return {id,claimId,actor,digest:fresh.digest,rows:fresh.rows,currency:fresh.currency,allocationMinor:fresh.allocationMinor,residualMinor:fresh.residualMinor,reportingRequired:args.reportingRequired,status:"DRAFT_COMMITTED_AWAITING_READBACK",at:new Date().toISOString()};
}
async function verify(db,{workspace:w,receipt:r,caseId,routePolicy=null}){
 const claim=await admission.loadClaim(db,{workspace:w,claimId:r.claimId,reportingRequired:r.reportingRequired,routePolicy});
 need(!claim.claim.case_id||claim.claim.case_id===caseId,"BO_CLAIM_CASE_MISMATCH");
 if(claim.specialType)need(routePolicy?.[claim.specialType]?.allowMatching===true,"BO_SPECIAL_MATCH_POLICY_REQUIRED");
 const observation=await admission.loadPayments(db,{workspace:w,claim});
 need(observation.status==="OBSERVED_MATCHING","BO_MATCH_SOURCE_CHANGED");
 const actual=(await db.query("SELECT * FROM vd_ops.bo_allocation WHERE workspace_id=$1 AND claim_id=$2 AND state<>'REVERSED' ORDER BY allocation_id",[w,r.claimId])).rows;
 need(actual.length===r.rows.length&&actual.every((a,i)=>{const x=r.rows.find((_,j)=>a.allocation_id===r.id+"-"+(j+1));return x&&a.state==="DRAFT"&&a.credit_id===x.creditId&&a.claim_line_id===x.claimLineId&&a.report_id===x.reportId&&a.payment_line_id===x.paymentLineId&&n(a.amount_minor)===x.amountMinor&&observation.matches.some(m=>m.creditId===x.creditId&&m.claimLineId===x.claimLineId&&m.reportId===x.reportId&&m.paymentLineId===x.paymentLineId&&m.amountMinor===x.amountMinor&&m.quantity===x.quantity)}),"BO_MATCH_READBACK_MISMATCH");
 need(sum(actual.map(a=>n(a.amount_minor)))===r.allocationMinor&&claim.amountMinor-r.allocationMinor===r.residualMinor,"BO_MATCH_TOTAL_MISMATCH");
 for(const id of new Set(actual.map(a=>a.credit_id))){
  const f=(await db.query("SELECT c.state,c.amount_minor,COALESCE((SELECT sum(a.amount_minor) FROM vd_ops.bo_allocation a WHERE a.workspace_id=c.workspace_id AND a.credit_id=c.credit_id AND a.state<>'REVERSED'),0) used_minor FROM vd_ops.bo_credit_note c WHERE c.workspace_id=$1 AND c.credit_id=$2",[w,id])).rows;
  need(f.length===1&&f[0].state==="RECEIVED"&&n(f[0].used_minor)<=n(f[0].amount_minor),"BO_MATCH_FUND_LIMIT");
 }
 // Persist a verified simulated matching receipt; AP posting is a distinct, blocked action.
 const ev=r.id+"-VERIFY";
 await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'POSTING_RECEIPT',$2,1,$3,now())",[w,ev,r.digest]);
 const updated=await db.query("UPDATE vd_ops.bo_allocation SET state='POSTED',verification_evidence_id=$3 WHERE workspace_id=$1 AND claim_id=$2 AND state='DRAFT' RETURNING allocation_id",[w,r.claimId,ev]);
 need(updated.rows.length===r.rows.length,"BO_MATCH_COMMIT_MISMATCH");
 const balances=(await db.query("SELECT credit_id,amount_minor,allocated_minor,unallocated_minor FROM vd_ops.bo_fund_balance WHERE workspace_id=$1 AND credit_id=ANY($2::text[]) ORDER BY credit_id",[w,[...new Set(actual.map(a=>a.credit_id))]])).rows.map(x=>({creditId:x.credit_id,amountMinor:n(x.amount_minor),allocatedMinor:n(x.allocated_minor),unallocatedMinor:n(x.unallocated_minor)}));
 need(balances.every(x=>x.unallocatedMinor>=0&&x.amountMinor===x.allocatedMinor+x.unallocatedMinor),"BO_MATCH_FUND_CONSERVATION");
 return {id:ev,status:"VERIFIED_SIMULATED_MATCH",verified:true,matchedMinor:r.allocationMinor,residualMinor:r.residualMinor,balances,canDispute:false,canPostAP:false,at:new Date().toISOString()};
}
module.exports={prepare,commit,verify};
