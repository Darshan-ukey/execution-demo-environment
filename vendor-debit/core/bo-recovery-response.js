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
module.exports={prepare,commit,verify};
