"use strict";
// Independent claim evidence for non-promotional routes. Explicit fictional policy only.
// Does not infer stock basis, vendor acceptance, country split or loss authority.
const {fingerprint}=require("./fo-operational-actions");
const need=(v,c)=>{if(!v)throw Error(c)};
const n=v=>{need(v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isSafeInteger(Number(v)),"BO_SPECIAL_NUMERIC_INVALID");return Number(v)};
const sum=xs=>{const s=xs.reduce((a,b)=>a+b,0);need(Number.isSafeInteger(s),"BO_SPECIAL_AMOUNT_OVERFLOW");return s};
const one=(r,c)=>{need(r.rows.length===1,c);return r.rows[0]};
const date=(d,a,b)=>typeof d==="string"&&(!a||d>=a)&&(!b||d<=b);
async function load(db,{workspace:w,claimId,routePolicy}){
 const h=one(await db.query("SELECT to_jsonb(c) claim,to_jsonb(p) programme,to_jsonb(en) entity,to_jsonb(ev) evidence FROM vd_ops.bo_claim c JOIN vd_ops.programme p USING(workspace_id,programme_id) JOIN vd_ops.business_entity en USING(workspace_id,entity_id) JOIN vd_ops.bo_evidence ev ON (ev.workspace_id,ev.evidence_id)=(c.workspace_id,c.source_evidence_id) JOIN vd_ops.workspace w ON w.workspace_id=c.workspace_id AND w.synthetic_only WHERE c.workspace_id=$1 AND c.claim_id=$2",[w,claimId]),"BO_SPECIAL_CLAIM_NOT_FOUND");
 const c=h.claim,p=h.programme,rule=routePolicy?.[c.claim_type];
 need(rule?.enabled===true&&c.state==="OPEN"&&h.evidence.kind==="CLAIM_EXPORT"&&h.entity.country_code===p.country_code&&c.currency===p.currency,"BO_SPECIAL_POLICY_OR_SCOPE");
 need(["PRICE_PROTECTION","RTV","REBATE","PTR","PASS_THROUGH"].includes(c.claim_type),"BO_SPECIAL_UNSUPPORTED_ROUTE");
 const rows=(await db.query("SELECT to_jsonb(l) line,to_jsonb(ev) evidence,to_jsonb(e) event,to_jsonb(se) source,to_jsonb(m) mapping,to_jsonb(orig) original,to_jsonb(oe) original_evidence FROM vd_ops.bo_claim_line l JOIN vd_ops.bo_evidence ev ON (ev.workspace_id,ev.evidence_id)=(l.workspace_id,l.source_evidence_id) LEFT JOIN vd_ops.business_event e ON (e.workspace_id,e.event_id)=(l.workspace_id,l.event_id) LEFT JOIN vd_ops.bo_evidence se ON (se.workspace_id,se.evidence_id)=(e.workspace_id,e.source_evidence_id) LEFT JOIN vd_ops.product_mapping m ON (m.workspace_id,m.mapping_id,m.sku)=(e.workspace_id,e.mapping_id,e.sku) LEFT JOIN vd_ops.business_event orig ON (orig.workspace_id,orig.event_id)=(e.workspace_id,e.original_event_id) LEFT JOIN vd_ops.bo_evidence oe ON (oe.workspace_id,oe.evidence_id)=(orig.workspace_id,orig.source_evidence_id) WHERE l.workspace_id=$1 AND l.claim_id=$2 ORDER BY l.line_id",[w,claimId])).rows;
 need(rows.length>0&&rows.length<=200&&rows.every(x=>x.evidence.kind==="CLAIM_EXPORT"),"BO_SPECIAL_CLAIM_LINES_INVALID");
 const lines=[],seen=new Set();
 if(["PRICE_PROTECTION","RTV"].includes(c.claim_type)){
  for(const r of rows){
   const {line:l,event:e,mapping:m,source:s,original:o,original_evidence:oe}=r;
   need(e&&s&&m&&e.state==="OBSERVED"&&e.programme_id===c.programme_id&&e.entity_id===c.entity_id&&e.currency===c.currency&&m.vendor_id===p.vendor_id&&m.country_code===p.country_code&&m.active&&date(e.event_date,c.period_start,c.period_end)&&date(e.event_date,m.valid_from,m.valid_to)&&l.vpn===m.vpn,"BO_SPECIAL_EVENT_SCOPE");
   need(!seen.has(e.event_id),"BO_SPECIAL_DUPLICATE_EVENT");seen.add(e.event_id);
   const qty=n(l.quantity),value=n(l.amount_minor);
   need(qty>0&&qty===n(e.quantity)&&value>=0,"BO_SPECIAL_QUANTITY_OR_AMOUNT");
   const other=(await db.query("SELECT count(*)::int n FROM vd_ops.bo_claim_line l JOIN vd_ops.bo_claim c USING(workspace_id,claim_id) WHERE l.workspace_id=$1 AND l.event_id=$2 AND l.claim_id<>$3 AND c.state<>'CANCELLED'",[w,e.event_id,claimId])).rows[0];
   need(other.n===0,"BO_SPECIAL_DUPLICATE_ENTITLEMENT");
   let rate;
   if(c.claim_type==="PRICE_PROTECTION"){
    need(rule.basis==="COST_DELTA"&&e.event_type==="PRICE_PROTECTION"&&["INVENTORY","PROGRAMME"].includes(s.kind)&&l.old_cost_minor===e.old_cost_minor&&l.new_cost_minor===e.new_cost_minor,"BO_PP_COST_BASIS_UNRESOLVED");
    rate=n(e.old_cost_minor)-n(e.new_cost_minor);need(rate>=0,"BO_PP_NEGATIVE_COST_DELTA");
   }else{
    need(rule.basis==="REGISTERED_RETURN_FUNDING"&&e.event_type==="RETURN"&&s.kind==="RETURN"&&typeof e.rma_ref==="string"&&e.rma_ref===rule.rmaRef&&o?.event_type==="SALE"&&o.state==="OBSERVED"&&oe?.kind==="INVOICE"&&o.programme_id===c.programme_id&&o.entity_id===c.entity_id&&o.currency===c.currency&&o.mapping_id===e.mapping_id&&o.sku===e.sku&&o.invoice_number===l.invoice_number&&e.invoice_number===l.invoice_number&&e.event_date>=o.event_date,"BO_RTV_RMA_OR_SOURCE_MISMATCH");
    const ret=one(await db.query("SELECT COALESCE(sum(quantity),0) quantity FROM vd_ops.business_event WHERE workspace_id=$1 AND original_event_id=$2 AND event_type='RETURN' AND state='OBSERVED'",[w,o.event_id]),"BO_RTV_RETURN_TOTAL_MISSING");
    need(n(ret.quantity)<=n(o.quantity),"BO_RTV_EXCESS_RETURN");
    rate=n(e.funding_minor);need(rate>=0&&rate===n(o.funding_minor),"BO_RTV_FUNDING_MISMATCH");
   }
   need(value===qty*rate&&Number.isSafeInteger(value)&&n(l.unit_value_minor)===rate,"BO_SPECIAL_ENTITLEMENT_MISMATCH");
   lines.push({claimLineId:l.line_id,eventId:e.event_id,invoice:l.invoice_number,vpn:l.vpn,quantity:qty,grossQuantity:qty,returnQuantity:0,unitMinor:rate,amountMinor:value,currency:c.currency,date:e.event_date,sourceIds:[l.source_evidence_id,e.source_evidence_id],rma:e.rma_ref||null,oldCostMinor:e.old_cost_minor,newCostMinor:e.new_cost_minor});
  }
  const nonzero=lines.filter(l=>l.amountMinor!==0);
  need(nonzero.length>0,"BO_SPECIAL_ZERO_CLAIM");
  // Preserve original zero rows and cost bases; ambiguous repeated VPN remains a matching hold.
  return {claim:c,vendorId:p.vendor_id,evidence:h.evidence,lines:nonzero,excludedZeroLines:lines.filter(l=>l.amountMinor===0),quantity:sum(nonzero.map(l=>l.quantity)),amountMinor:sum(nonzero.map(l=>l.amountMinor)),currency:c.currency,specialType:c.claim_type,matchGrain:"EXACT_LINE",allowPartialRateMatch:rule.allowPartialRateMatch===true};
 }
 // Country/lump-sum route only with explicitly approved current split. Signed sales returns
 // require independent netting contract and must not be treated as an unexplained shortage.
 need(rule.basis==="APPROVED_COUNTRY_AMOUNT"&&["COUNTRY","BUSINESS"].includes(c.origin),"BO_COUNTRY_AMOUNT_POLICY_REQUIRED");
 const splits=(await db.query("SELECT s.*,ev.kind evidence_kind FROM vd_ops.bo_country_split s JOIN vd_ops.bo_evidence ev ON (ev.workspace_id,ev.evidence_id)=(s.workspace_id,s.approval_evidence_id) WHERE s.workspace_id=$1 AND s.claim_id=$2 ORDER BY s.split_id,s.revision DESC",[w,claimId])).rows;
 const current=splits.filter((s,i)=>!splits.slice(0,i).some(x=>x.split_id===s.split_id));
 need(current.length===1&&current[0].programme_id===c.programme_id&&current[0].entity_id===c.entity_id&&current[0].currency===c.currency&&current[0].evidence_kind==="APPROVAL"&&n(current[0].revision)===rule.splitRevision,"BO_COUNTRY_SPLIT_MISSING_OR_CHANGED");
 need(rows.length===1&&rows[0].line.quantity===null&&rows[0].line.unit_value_minor===null&&rows[0].line.event_id===null,"BO_COUNTRY_AMOUNT_LINE_SCOPE");
 const value=n(rows[0].line.amount_minor);
 need(value>0&&value===n(current[0].amount_minor),"BO_COUNTRY_CLAIM_AMOUNT_MISMATCH");
 const l=rows[0].line;
 return {claim:c,vendorId:p.vendor_id,evidence:h.evidence,lines:[{claimLineId:l.line_id,invoice:l.invoice_number,vpn:l.vpn,quantity:null,unitMinor:null,amountMinor:value,currency:c.currency,sourceIds:[l.source_evidence_id,current[0].approval_evidence_id]}],quantity:null,amountMinor:value,currency:c.currency,specialType:c.claim_type,matchGrain:"EXACT_COUNTRY_AMOUNT",splitRevision:current[0].revision,requiresSeparateAmountMatch:true};
}
async function lossReview(db,{workspace:w,claimIds,policy}){
 need(policy?.enabled===true&&Array.isArray(claimIds)&&claimIds.length>0&&claimIds.length<=200&&new Set(claimIds).size===claimIds.length,"BO_LOSS_POLICY_REQUIRED");
 const rows=(await db.query("SELECT c.claim_id,c.entity_id,c.currency,c.state,c.claim_reference,c.programme_id,sum(l.amount_minor)::text amount_minor FROM vd_ops.bo_claim c JOIN vd_ops.bo_claim_line l USING(workspace_id,claim_id) JOIN vd_ops.workspace w ON w.workspace_id=c.workspace_id AND w.synthetic_only WHERE c.workspace_id=$1 AND c.claim_id=ANY($2::text[]) GROUP BY c.claim_id,c.entity_id,c.currency,c.state,c.claim_reference,c.programme_id ORDER BY c.claim_id",[w,claimIds])).rows;
 need(rows.length===claimIds.length&&rows.every(r=>r.state==="OPEN"&&r.entity_id===policy.entityId&&r.currency===policy.currency&&n(r.amount_minor)>0),"BO_LOSS_BATCH_SCOPE");
 const total=sum(rows.map(r=>n(r.amount_minor))),scope=fingerprint({claims:rows.map(r=>({id:r.claim_id,reference:r.claim_reference,amountMinor:n(r.amount_minor),programmeId:r.programme_id})),entityId:policy.entityId,currency:policy.currency,account:policy.account,reason:policy.reason});
 need(typeof policy.account==="string"&&policy.account.startsWith("DEMO-")&&typeof policy.reason==="string"&&policy.reason.length>0,"BO_LOSS_ACCOUNT_OR_REASON_REQUIRED");
 const approvals=(await db.query("SELECT a.*,ev.kind FROM vd_ops.bo_approval a JOIN vd_ops.bo_evidence ev ON (ev.workspace_id,ev.evidence_id)=(a.workspace_id,a.evidence_id) WHERE a.workspace_id=$1 AND a.claim_id=ANY($2::text[]) AND a.scope_digest=$3 AND a.recovery_id IS NULL",[w,claimIds,scope])).rows;
 const valid=approvals.filter(a=>a.decision==="APPROVED"&&a.kind==="APPROVAL"&&n(a.approved_minor)===total);
 const ok=["BUSINESS_MANAGER","VENDOR_REBATES"].every(role=>valid.filter(a=>a.role_code===role).length===1)&&new Set(valid.map(a=>a.evidence_id)).size===2&&approvals.length===2;
 return {status:ok?"DUAL_SCOPE_APPROVAL_VERIFIED":"WAIT_EXACT_DUAL_APPROVAL",scopeDigest:scope,totalMinor:total,claims:rows,canClose:false,requiresSeparateFinanceAndVerification:true};
}
module.exports={load,lossReview};
