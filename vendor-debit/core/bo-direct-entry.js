"use strict";
// Independent registered BO entry: no fabricated FO execution, no claim creation on credit arrival.
const {fingerprint,permitMode}=require("./fo-operational-actions"),admission=require("./bo-claim-admission");
const need=(v,c)=>{if(!v)throw Error(c)};
const one=(r,c)=>{need(r.rows.length===1,c);return r.rows[0]};
async function policy(db,w,claimId,mode){
 const r=one(await db.query("SELECT to_jsonb(c) claim,to_jsonb(p) programme,to_jsonb(v) vendor FROM vd_ops.bo_claim c JOIN vd_ops.programme p USING(workspace_id,programme_id) JOIN vd_ops.vendor v USING(workspace_id,vendor_id) JOIN vd_ops.workspace w ON w.workspace_id=c.workspace_id AND w.synthetic_only WHERE c.workspace_id=$1 AND c.claim_id=$2",[w,claimId]),"BO_DIRECT_CLAIM_NOT_FOUND");
 const p=one(await db.query("SELECT * FROM vd_ops.programme_policy WHERE workspace_id=$1 AND programme_id=$2 AND status='APPROVED_DEMO' ORDER BY revision DESC",[w,r.claim.programme_id]),"BO_DIRECT_POLICY_NOT_UNIQUE");
 permitMode(p.config,mode);
 const x=p.config.bo_direct_entry;
 need(r.programme.active===true&&r.claim.state==="OPEN"&&x?.enabled===true&&Array.isArray(x.origins)&&x.origins.includes(r.claim.origin)&&["SYSTEM","BUSINESS","COUNTRY"].includes(r.claim.origin)&&Array.isArray(x.claimTypes)&&x.claimTypes.includes(r.claim.claim_type)&&typeof x.reportingRequired==="boolean","BO_DIRECT_POLICY_NOT_REGISTERED");
 return {...r,policy:p,reportingRequired:x.reportingRequired};
}
async function resolve(db,{workspace:w,kind,sourceId,mode,caseId}){
 need(["CLAIM","CREDIT"].includes(kind)&&typeof sourceId==="string"&&sourceId.trim()===sourceId&&sourceId.length>0&&sourceId.length<=160,"BO_DIRECT_SOURCE_INVALID");
 const credit=kind==="CREDIT"?await admission.loadCreditFirst(db,{workspace:w,creditId:sourceId}):null;
 if(credit&&credit.status!=="CLAIM_CANDIDATE_REVIEW")return {status:credit.status,credit,claim:null,reference:{kind,sourceId},canCreateClaim:false};
 const claimId=credit?credit.candidates[0].claim_id:sourceId;
 let p,claim;
 try{
  p=await policy(db,w,claimId,mode);
  need(!p.claim.case_id||p.claim.case_id===caseId,"BO_DIRECT_CLAIM_OWNED");
  if(p.claim.claim_type!=="DEBIT"){
   const special=await require("./bo-special-claims").load(db,{workspace:w,claimId,routePolicy:p.policy.config.bo_special_claim_policy});
   if(p.policy.config.bo_special_claim_policy?.[p.claim.claim_type]?.allowMatching===true){claim=special;}else return {status:"SPECIAL_CLAIM_EVIDENCE_VERIFIED_REVIEW",specialClaim:special,credit,claim:null,reference:{kind,sourceId},programmeId:p.claim.programme_id,policyRevision:p.policy.revision,reportingRequired:p.reportingRequired,vendorName:p.vendor.name,canCreateClaim:false,canAllocate:false};
  }
  if(!claim)claim=await admission.loadClaim(db,{workspace:w,claimId,reportingRequired:p.reportingRequired});
 }catch(e){
  if(!/^(BO_|ACTIVITY_|DEMO_|TEST_WORKSPACE_REQUIRED|INVALID_OPERATION_MODE)/.test(e.message))throw e;
  return {status:"HELD",code:e.message,credit,claim:null,reference:{kind,sourceId},canCreateClaim:false};
 }
 return {status:"EXISTING_REGISTERED_CLAIM_VERIFIED",claim,credit,reference:{kind,sourceId},programmeId:p.claim.programme_id,policyRevision:p.policy.revision,reportingRequired:p.reportingRequired,vendorName:p.vendor.name,reconciliation:await admission.loadPayments(db,{workspace:w,claim}),canCreateClaim:false};
}
function caseKey(w,kind,id){return "VD-BO-"+fingerprint([w,kind,id]).slice(0,28);}
module.exports={policy,resolve,caseKey};
