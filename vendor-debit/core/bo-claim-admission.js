"use strict";
// Deterministic BO source admission. No model, network, posting or allocation authority.
const {fingerprint,permitMode}=require("./fo-operational-actions");
const activity=require("./bo-commercial-activity");
const need=(v,code)=>{if(!v)throw Error(code);};
const integer=v=>v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isSafeInteger(Number(v));
const amount=v=>{need(integer(v),"BO_INVALID_NUMERIC_EVIDENCE");return Number(v);};
const validId=v=>typeof v==="string"&&v.length>0&&v.length<=240&&v===v.trim();
const one=(r,code)=>{need(r.rows.length===1,code);return r.rows[0];};
const within=(d,a,b)=>typeof d==="string"&&typeof a==="string"&&typeof b==="string"&&d>=a&&d<=b;
const sum=xs=>{const n=xs.reduce((a,b)=>a+b,0);need(Number.isSafeInteger(n),"BO_AMOUNT_OVERFLOW");return n;};
async function salesContext(db,w,eventIds){
 need(Array.isArray(eventIds)&&eventIds.length>0&&eventIds.length<=200&&eventIds.every(validId)&&new Set(eventIds).size===eventIds.length,"BO_SALE_SCOPE_INVALID");
 const rows=(await db.query(`SELECT to_jsonb(e) event,to_jsonb(s) invoice,to_jsonb(o) sales_order,to_jsonb(ol) order_line,to_jsonb(l) commercial_line,to_jsonb(cr) commercial_revision,to_jsonb(c) commercial,to_jsonb(m) mapping,to_jsonb(p) programme,to_jsonb(en) entity,to_jsonb(ev) evidence
 FROM vd_ops.business_event e
 JOIN vd_ops.eligible_sale s ON (s.workspace_id,s.invoice_id,s.invoice_line_id)=(e.workspace_id,e.eligible_invoice_id,e.eligible_invoice_line_id)
 JOIN vd_ops.sales_order o ON (o.workspace_id,o.order_id)=(s.workspace_id,s.order_id)
 JOIN vd_ops.sales_order_line ol ON (ol.workspace_id,ol.order_id,ol.line_id)=(s.workspace_id,s.order_id,s.order_line_id)
 JOIN vd_ops.commercial_line l ON (l.workspace_id,l.commercial_id,l.commercial_revision,l.line_id)=(s.workspace_id,s.commercial_id,s.commercial_revision,s.commercial_line_id)
 JOIN vd_ops.commercial_revision cr ON (cr.workspace_id,cr.commercial_id,cr.revision)=(l.workspace_id,l.commercial_id,l.commercial_revision)
 JOIN vd_ops.commercial_record c ON (c.workspace_id,c.commercial_id)=(l.workspace_id,l.commercial_id)
 JOIN vd_ops.product_mapping m ON (m.workspace_id,m.mapping_id,m.sku)=(l.workspace_id,l.mapping_id,l.sku)
 JOIN vd_ops.programme p ON (p.workspace_id,p.programme_id)=(e.workspace_id,e.programme_id)
 JOIN vd_ops.business_entity en ON (en.workspace_id,en.entity_id)=(e.workspace_id,e.entity_id)
 JOIN vd_ops.bo_evidence ev ON (ev.workspace_id,ev.evidence_id)=(e.workspace_id,e.source_evidence_id)
 JOIN vd_ops.workspace w ON w.workspace_id=e.workspace_id AND w.synthetic_only
 WHERE e.workspace_id=$1 AND e.event_id=ANY($2::text[]) ORDER BY e.event_id`,[w,eventIds])).rows;
 need(rows.length===eventIds.length,"BO_INDEPENDENT_SALE_MISSING");
 const related=(await db.query("SELECT to_jsonb(e) event,to_jsonb(v) evidence FROM vd_ops.business_event e JOIN vd_ops.bo_evidence v ON (v.workspace_id,v.evidence_id)=(e.workspace_id,e.source_evidence_id) WHERE e.workspace_id=$1 AND e.original_event_id=ANY($2::text[]) ORDER BY e.event_id",[w,eventIds])).rows;
 const owners=(await db.query("SELECT l.event_id,l.claim_id,c.case_id,c.origin,c.state FROM vd_ops.bo_claim_line l JOIN vd_ops.bo_claim c USING(workspace_id,claim_id) WHERE l.workspace_id=$1 AND l.event_id=ANY($2::text[]) AND c.state<>'CANCELLED' ORDER BY l.claim_id,l.line_id",[w,eventIds])).rows;
 return {rows,related,owners};
}
function validateSales({rows,related,owners},{programmeId,entityId,currency,reportingRequired,claimId=null,commercialId=null,commercialRevision=null}){
 need(rows.length>0&&rows.length<=200&&typeof reportingRequired==="boolean","BO_SALE_SCOPE_INVALID");
 const lines=[],seen=new Set();
 for(const r of rows){
  const {event:e,invoice:s,sales_order:o,order_line:ol,commercial_line:l,commercial_revision:cr,commercial:c,mapping:m,programme:p,entity:en,evidence:ev}=r;
  need(e.event_type==="SALE"&&e.state==="OBSERVED"&&e.programme_id===programmeId&&p.programme_id===programmeId&&c.programme_id===programmeId&&e.entity_id===entityId&&en.entity_id===entityId&&en.country_code===p.country_code&&e.currency===currency&&s.currency===currency&&ol.currency===currency&&l.currency===currency&&p.currency===currency,"BO_SALE_SCOPE_MISMATCH");
  need(ev.kind==="INVOICE"&&validId(ev.source_ref)&&(s.source_ref===ev.source_ref||s.source_ref===ev.evidence_id),"BO_INVOICE_EVIDENCE_MISMATCH");
  need(e.invoice_number===s.invoice_id&&e.invoice_line_id===s.invoice_line_id&&e.event_date===s.invoice_date&&e.commercial_id===s.commercial_id&&e.commercial_revision===s.commercial_revision&&e.commercial_line_id===s.commercial_line_id&&o.commercial_id===s.commercial_id&&o.commercial_revision===s.commercial_revision&&o.reseller_id===c.reseller_id&&o.end_user_id===c.end_user_id&&l.commercial_id===s.commercial_id&&l.commercial_revision===s.commercial_revision&&l.line_id===s.commercial_line_id&&(!commercialId||s.commercial_id===commercialId)&&(!commercialRevision||s.commercial_revision===commercialRevision),"BO_AGREEMENT_SCOPE_MISMATCH");
  need(e.mapping_id===m.mapping_id&&e.sku===m.sku&&ol.mapping_id===m.mapping_id&&ol.sku===m.sku&&l.mapping_id===m.mapping_id&&l.sku===m.sku&&m.vendor_id===p.vendor_id&&m.country_code===p.country_code&&within(e.event_date,cr.valid_from,cr.valid_to)&&within(e.event_date,m.valid_from,m.valid_to),"BO_PRODUCT_OR_DATE_MISMATCH");
  const gross=amount(s.quantity),rate=amount(l.funding_minor);
  need(gross>0&&gross===amount(e.quantity)&&gross===amount(ol.quantity)&&gross<=amount(l.quantity)&&rate>=0&&rate===amount(e.funding_minor)&&rate===amount(ol.funding_minor)&&amount(ol.base_minor)===amount(l.base_minor),"BO_SALE_TERMS_MISMATCH");
  need(!seen.has(e.event_id)&&!owners.some(q=>q.event_id===e.event_id&&q.claim_id!==claimId),"BO_DUPLICATE_CLAIM_ENTITLEMENT");seen.add(e.event_id);
  const children=related.filter(q=>q.event.original_event_id===e.event_id);
  const returns=children.filter(q=>q.event.event_type==="RETURN"),reports=children.filter(q=>q.event.event_type==="POS_REPORT");
  for(const q of [...returns,...reports]){
   const x=q.event;need(x.state==="OBSERVED"&&x.programme_id===programmeId&&x.entity_id===entityId&&x.invoice_number===s.invoice_id&&x.currency===currency&&x.mapping_id===m.mapping_id&&x.sku===m.sku&&x.event_date>=e.event_date&&q.evidence.kind===(x.event_type==="RETURN"?"RETURN":"POS_EDI"),"BO_RELATED_EVIDENCE_MISMATCH");
  }
  const returned=sum(returns.map(q=>amount(q.event.quantity)));
  need(returned>=0&&returned<=gross,"BO_RETURN_QUANTITY_INVALID");
  if(reportingRequired)need(e.pos_status==="REPORTED"&&validId(e.edi_ref)&&reports.length===1&&reports[0].event.pos_status==="REPORTED"&&reports[0].event.edi_ref===e.edi_ref&&amount(reports[0].event.quantity)===gross,"BO_REPORTING_NOT_CONFIRMED");
  const net=gross-returned,expectedMinor=net*rate;need(Number.isSafeInteger(expectedMinor),"BO_AMOUNT_OVERFLOW");
  lines.push({eventId:e.event_id,invoice:s.invoice_id,invoiceLine:s.invoice_line_id,vpn:m.vpn,sku:m.sku,commercialId:s.commercial_id,commercialRevision:s.commercial_revision,date:s.invoice_date,grossQuantity:gross,returnQuantity:returned,quantity:net,unitMinor:rate,amountMinor:expectedMinor,currency,sourceIds:[ev.evidence_id,...returns.map(q=>q.evidence.evidence_id),...reports.map(q=>q.evidence.evidence_id)]});
 }
 return {lines,quantity:sum(lines.map(l=>l.quantity)),amountMinor:sum(lines.map(l=>l.amountMinor)),currency};
}
async function loadClaim(db,{workspace:w,claimId,reportingRequired,routePolicy=null}){
 need(validId(w)&&validId(claimId)&&typeof reportingRequired==="boolean","BO_CLAIM_SCOPE_INVALID");
 const h=one(await db.query("SELECT to_jsonb(c) claim,to_jsonb(p) programme,to_jsonb(en) entity,to_jsonb(ev) evidence FROM vd_ops.bo_claim c JOIN vd_ops.programme p USING(workspace_id,programme_id) JOIN vd_ops.business_entity en USING(workspace_id,entity_id) JOIN vd_ops.bo_evidence ev ON (ev.workspace_id,ev.evidence_id)=(c.workspace_id,c.source_evidence_id) JOIN vd_ops.workspace w ON w.workspace_id=c.workspace_id AND w.synthetic_only WHERE c.workspace_id=$1 AND c.claim_id=$2",[w,claimId]),"BO_CLAIM_NOT_FOUND");
 const c=h.claim;
 if(c.claim_type!=='DEBIT')return require('./bo-special-claims').load(db,{workspace:w,claimId,routePolicy});
 need(c.claim_type==="DEBIT"&&c.state==="OPEN"&&h.evidence.kind==="CLAIM_EXPORT"&&h.programme.currency===c.currency&&h.entity.country_code===h.programme.country_code,"BO_CLAIM_NOT_ELIGIBLE_FOR_SALE_ROUTE");
 const lines=(await db.query("SELECT l.*,ev.kind evidence_kind FROM vd_ops.bo_claim_line l JOIN vd_ops.bo_evidence ev ON (ev.workspace_id,ev.evidence_id)=(l.workspace_id,l.source_evidence_id) WHERE l.workspace_id=$1 AND l.claim_id=$2 ORDER BY l.line_id",[w,claimId])).rows;
 need(lines.length>0&&lines.length<=200&&lines.every(l=>validId(l.event_id))&&new Set(lines.map(l=>l.event_id)).size===lines.length,"BO_CLAIM_LINE_IDENTITY_INVALID");
 const sales=validateSales(await salesContext(db,w,lines.map(l=>l.event_id)),{programmeId:c.programme_id,entityId:c.entity_id,currency:c.currency,reportingRequired,claimId});
 const checked=lines.map(l=>{
  const s=sales.lines.find(x=>x.eventId===l.event_id);
  need(s&&l.evidence_kind==="CLAIM_EXPORT"&&l.invoice_number===s.invoice&&l.vpn===s.vpn&&amount(l.quantity)===s.quantity&&amount(l.unit_value_minor)===s.unitMinor&&amount(l.amount_minor)===s.amountMinor&&(!c.period_start||s.date>=c.period_start)&&(!c.period_end||s.date<=c.period_end),"BO_CLAIM_ENTITLEMENT_MISMATCH");
  return {...s,claimLineId:l.line_id,claimEvidenceId:l.source_evidence_id};
 });
 return {claim:c,vendorId:h.programme.vendor_id,evidence:h.evidence,lines:checked,quantity:sales.quantity,amountMinor:sales.amountMinor,currency:c.currency};
}
function reconcileCountryAmount(claim,paymentRows){
 const c=claim.claim,issues=[],matches=[],l=claim.lines[0];
 const scoped=paymentRows.filter(x=>x.report.vendor_id===claim.vendorId&&x.report.entity_id===c.entity_id);
 for(const x of scoped){
  const {payment:p,report:r,credit:k,reportEvidence:re,creditEvidence:ce}=x;
  if(r.status!=="COMPLETE"||re?.kind!=="PAYMENT_REPORT"||k?.state!=="RECEIVED"||ce?.kind!=="CREDIT_NOTE"){issues.push("BO_PAYMENT_EVIDENCE_PENDING");continue;}
  if(p.vendor_reference!==c.vendor_reference||k.vendor_reference!==c.vendor_reference||k.vendor_id!==claim.vendorId||k.entity_id!==c.entity_id||p.currency!==c.currency||k.currency!==c.currency||p.invoice_number!==l.invoice||p.vpn!==l.vpn||p.paid_quantity!==null||p.is_return||!integer(p.paid_minor)||Number(p.paid_minor)!==claim.amountMinor||Number(k.amount_minor)!==claim.amountMinor){issues.push("BO_COUNTRY_EXACT_AMOUNT_MISMATCH");continue;}
  matches.push({claimLineId:l.claimLineId,reportId:p.report_id,paymentLineId:p.line_id,creditId:k.credit_id,quantity:null,amountMinor:amount(p.paid_minor),creditMinor:amount(k.amount_minor)});
 }
 if(matches.length>1)issues.push("BO_COUNTRY_MULTIPLE_PAYMENT_REVIEW");
 const ok=matches.length===1&&!issues.length,paid=ok?matches[0].amountMinor:null;
 return {status:issues.length?"REVIEW":ok?"OBSERVED_MATCHING":"WAIT_PAYMENT_EVIDENCE",claimMinor:claim.amountMinor,claimQuantity:null,observedPaidMinor:paid,observedPaidQuantity:null,amountDifferenceMinor:ok?paid-claim.amountMinor:null,quantityDifference:null,lines:[{claimLineId:l.claimLineId,invoice:l.invoice,vpn:l.vpn,claimQuantity:null,claimMinor:l.amountMinor,observedPaidQuantity:null,observedPaidMinor:paid,quantityDifference:null,amountDifferenceMinor:ok?paid-l.amountMinor:null}],matches:ok?matches:[],issues:[...new Set(issues)],canAllocate:false,canDispute:false};
}
function reconcile(claim,paymentRows){
 if(claim.matchGrain==='EXACT_COUNTRY_AMOUNT')return reconcileCountryAmount(claim,paymentRows);
 const c=claim.claim,issues=[],matches=[],seen=new Set(),used=new Set();
 const scoped=paymentRows.filter(x=>x.report.vendor_id===claim.vendorId&&x.report.entity_id===c.entity_id);
 for(const x of scoped){
  const {payment:p,report:r,credit:k,reportEvidence:re,creditEvidence:ce}=x;
  const line=claim.lines.filter(l=>l.invoice===p.invoice_number&&l.vpn===p.vpn);
  const key=JSON.stringify([p.credit_id,p.invoice_number,p.vpn]);
  if(r.status!=="COMPLETE"||re?.kind!=="PAYMENT_REPORT"||!k||k.state!=="RECEIVED"||ce?.kind!=="CREDIT_NOTE"){issues.push("BO_PAYMENT_EVIDENCE_PENDING");continue;}
  if(k.vendor_id!==claim.vendorId||k.entity_id!==c.entity_id||k.currency!==c.currency||p.currency!==c.currency||p.vendor_reference!==c.vendor_reference||k.vendor_reference!==c.vendor_reference||line.length!==1){issues.push("BO_PAYMENT_SCOPE_OR_LINE_AMBIGUOUS");continue;}
  if(!integer(p.paid_minor)||!integer(p.paid_quantity)||p.is_return||Number(p.paid_minor)<0||Number(p.paid_quantity)<0){issues.push("BO_SIGNED_OR_INVALID_PAYMENT_REVIEW");continue;}
  if(seen.has(key)||used.has(p.report_id+":"+p.line_id)){issues.push("BO_DUPLICATE_PAYMENT_REVIEW");continue;}
  seen.add(key);used.add(p.report_id+":"+p.line_id);
  matches.push({claimLineId:line[0].claimLineId,reportId:p.report_id,paymentLineId:p.line_id,creditId:k.credit_id,quantity:amount(p.paid_quantity),amountMinor:amount(p.paid_minor),creditMinor:amount(k.amount_minor)});
 }
 for(const id of new Set(matches.map(m=>m.creditId))){const ms=matches.filter(m=>m.creditId===id);if(sum(ms.map(m=>m.amountMinor))>ms[0].creditMinor)issues.push("BO_CREDIT_OVERDRAW_REVIEW");}
 const lines=claim.lines.map(l=>{const ms=matches.filter(m=>m.claimLineId===l.claimLineId);return {claimLineId:l.claimLineId,invoice:l.invoice,vpn:l.vpn,claimQuantity:l.quantity,claimMinor:l.amountMinor,observedPaidQuantity:ms.length?sum(ms.map(m=>m.quantity)):null,observedPaidMinor:ms.length?sum(ms.map(m=>m.amountMinor)):null,quantityDifference:ms.length?sum(ms.map(m=>m.quantity))-l.quantity:null,amountDifferenceMinor:ms.length?sum(ms.map(m=>m.amountMinor))-l.amountMinor:null};});
 const known=matches.length>0,complete=known&&lines.every(l=>l.observedPaidMinor!==null),paid=known?sum(matches.map(m=>m.amountMinor)):null,qty=known?sum(matches.map(m=>m.quantity)):null;
 return {status:issues.length?"REVIEW":!known||lines.some(l=>l.observedPaidMinor===null)?"WAIT_PAYMENT_EVIDENCE":"OBSERVED_MATCHING",claimMinor:claim.amountMinor,claimQuantity:claim.quantity,observedPaidMinor:paid,observedPaidQuantity:qty,amountDifferenceMinor:complete?paid-claim.amountMinor:null,quantityDifference:complete?qty-claim.quantity:null,lines,matches,issues:[...new Set(issues)],canAllocate:false,canDispute:false};
}
async function loadPayments(db,{workspace:w,claim}){
 const rows=(await db.query("SELECT to_jsonb(l) payment,to_jsonb(r) report,to_jsonb(c) credit,to_jsonb(re) \"reportEvidence\",to_jsonb(ce) \"creditEvidence\" FROM vd_ops.bo_payment_line l JOIN vd_ops.bo_payment_report r USING(workspace_id,report_id) JOIN vd_ops.bo_evidence re ON (re.workspace_id,re.evidence_id)=(r.workspace_id,r.source_evidence_id) LEFT JOIN vd_ops.bo_credit_note c ON (c.workspace_id,c.credit_id)=(l.workspace_id,l.credit_id) LEFT JOIN vd_ops.bo_evidence ce ON (ce.workspace_id,ce.evidence_id)=(c.workspace_id,c.source_evidence_id) WHERE l.workspace_id=$1 AND l.vendor_reference=$2 ORDER BY l.report_id,l.line_id",[w,claim.claim.vendor_reference])).rows;
 return reconcile(claim,rows);
}
async function loadCreditFirst(db,{workspace:w,creditId}){
 need(validId(w)&&validId(creditId),"BO_CREDIT_SCOPE_INVALID");
 const r=one(await db.query("SELECT to_jsonb(c) credit,to_jsonb(e) evidence,to_jsonb(f) balance FROM vd_ops.bo_credit_note c JOIN vd_ops.bo_fund_balance f USING(workspace_id,credit_id) JOIN vd_ops.bo_evidence e ON (e.workspace_id,e.evidence_id)=(c.workspace_id,c.source_evidence_id) JOIN vd_ops.workspace w ON w.workspace_id=c.workspace_id AND w.synthetic_only WHERE c.workspace_id=$1 AND c.credit_id=$2",[w,creditId]),"BO_CREDIT_NOT_FOUND");
 const c=r.credit;
 const candidates=(await db.query("SELECT k.claim_id,k.origin,k.claim_type FROM vd_ops.bo_claim k JOIN vd_ops.programme p USING(workspace_id,programme_id) WHERE k.workspace_id=$1 AND k.vendor_reference=$2 AND k.entity_id=$3 AND k.currency=$4 AND p.vendor_id=$5 AND k.state='OPEN' ORDER BY k.claim_id",[w,c.vendor_reference,c.entity_id,c.currency,c.vendor_id])).rows;
 const status=c.state!=="RECEIVED"||r.evidence.kind!=="CREDIT_NOTE"?"WAIT_CREDIT_EVIDENCE":!candidates.length?"WAIT_CLAIM":candidates.length===1?"CLAIM_CANDIDATE_REVIEW":"AMBIGUOUS_CLAIM_REVIEW";
 return {...r,candidates,status,canAllocate:false};
}
async function prepareConnected(db,{workspace:w,caseId,actionId,mode,receipt}){
 const {ctx,recipe}=await activity.context(db,{workspace:w,caseId,actionId,mode,receipt});
 need(ctx.transaction.action_id===receipt.foActionId&&ctx.verification.verification_id===receipt.foVerificationId&&ctx.verification.status==="PASS"&&ctx.transaction.status==="SUCCESS"&&ctx.commercial.current_revision===receipt.commercialRevision&&ctx.request.current_revision===ctx.transaction.result.requestRevision&&ctx.target.state===ctx.verification.observed.terminalState&&ctx.request.state===ctx.target.state&&ctx.programme.active&&ctx.authorization.status==="APPROVED"&&Number(ctx.authorization.revision)===Number(ctx.latestApproval)&&ctx.reseller.active&&(!ctx.request.end_user_id||ctx.customer?.active)&&within(receipt.date,ctx.authorization.valid_from,ctx.authorization.valid_to)&&(!ctx.targetRevision.end_date||receipt.date<=ctx.targetRevision.end_date)&&(!ctx.policy.effective_from||receipt.date>=ctx.policy.effective_from)&&(!ctx.policy.effective_to||receipt.date<=ctx.policy.effective_to)&&fingerprint(recipe)===receipt.recipeDigest,"BO_ACTIVITY_REFERENCE_CHANGED");
 const verified=await activity.verify(db,{workspace:w,receipt});
 need(verified.verified,"BO_ACTIVITY_READBACK_FAILED");
 if(verified.status==="WAIT_REPORTING")return {status:"WAIT_REPORTING",verified};
 const config=ctx.policy.config.bo_claim_policy;
 need(config?.enabled===true&&config.claimType==="DEBIT"&&config.origin===receipt.claimOrigin&&typeof config.reportingRequired==="boolean"&&config.reportingRequired===receipt.reportingRequired&&ctx.policy.status==="APPROVED_DEMO","BO_CLAIM_POLICY_NOT_REGISTERED");
 permitMode(ctx.policy.config,mode);
 const ids=receipt.lines.map(l=>receipt.id+"-SALE-"+l.lineId);
 const source=await salesContext(db,w,ids);
 const owners=[...new Set(source.owners.map(x=>x.claim_id))];
 if(config.origin==="SYSTEM"){
  if(!owners.length)return {status:"WAIT_SYSTEM_CLAIM",verified};
  need(owners.length===1,"BO_SYSTEM_CLAIM_AMBIGUOUS");
  const claim=await loadClaim(db,{workspace:w,claimId:owners[0],reportingRequired:config.reportingRequired});
  need(claim.claim.origin==="SYSTEM"&&(!claim.claim.case_id||claim.claim.case_id===caseId)&&claim.lines.length===ids.length&&claim.lines.every(l=>ids.includes(l.eventId)),"BO_SYSTEM_CLAIM_SCOPE_MISMATCH");
  return {status:"EXISTING_SYSTEM_CLAIM_VERIFIED",claim,reconciliation:await loadPayments(db,{workspace:w,claim}),canCreateClaim:false};
 }
 need(config.origin==="BACK_OFFICE"&&!owners.length,"BO_DUPLICATE_CLAIM_ENTITLEMENT");
 const sale=validateSales(source,{programmeId:receipt.programmeId,entityId:receipt.entityId,currency:receipt.currency,reportingRequired:config.reportingRequired,commercialId:receipt.commercialId,commercialRevision:receipt.commercialRevision});
 need(sale.quantity===verified.observed.netQuantity&&sale.amountMinor===verified.observed.fundingMinor&&sale.quantity>0&&sale.amountMinor>0,"BO_CLAIM_NET_ENTITLEMENT_INVALID");
 const prepared={status:"READY_FOR_BO_SUBMIT",activityId:receipt.id,programmeId:receipt.programmeId,entityId:receipt.entityId,claimOrigin:"BACK_OFFICE",reportingRequired:config.reportingRequired,policyRevision:ctx.policy.revision,policyDigest:fingerprint(config),...sale,canCreateClaim:true};
 return {...prepared,digest:fingerprint(prepared)};
}
async function createClaim(db,args,prior){
 const {workspace:w,caseId,receipt,actor}=args;
 need(validId(actor)&&prior?.status==="READY_FOR_BO_SUBMIT","BO_CLAIM_REVIEW_REQUIRED");
 const fresh=await prepareConnected(db,args);
 need(fresh.status==="READY_FOR_BO_SUBMIT"&&fresh.digest===prior.digest,"BO_CLAIM_PREPARATION_CHANGED");
 const claimId="BO-"+fingerprint([w,caseId,receipt.id]).slice(0,32),ev=claimId+"-EVIDENCE",reference=claimId+"-DN";
 const dates=fresh.lines.map(l=>l.date).sort();
 await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'CLAIM_EXPORT',$3,1,$4,now())",[w,ev,"SIMULATED-BO-CLAIM-"+claimId,fresh.digest]);
 await db.query("INSERT INTO vd_ops.bo_claim(workspace_id,claim_id,claim_reference,vendor_reference,claim_type,origin,programme_id,entity_id,case_id,period_start,period_end,currency,source_evidence_id,state) VALUES($1,$2,$3,$3,'DEBIT','BACK_OFFICE',$4,$5,$6,$7,$8,$9,$10,'OPEN')",[w,claimId,reference,fresh.programmeId,fresh.entityId,caseId,dates[0],dates[dates.length-1],fresh.currency,ev]);
 for(let i=0;i<fresh.lines.length;i++){const l=fresh.lines[i];await db.query("INSERT INTO vd_ops.bo_claim_line(workspace_id,claim_id,line_id,event_id,invoice_number,vpn,quantity,amount_minor,unit_value_minor,source_evidence_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",[w,claimId,"L"+(i+1),l.eventId,l.invoice,l.vpn,l.quantity,l.amountMinor,l.unitMinor,ev]);}
 return {claimId,reference,activityId:receipt.id,preparationDigest:fresh.digest,amountMinor:fresh.amountMinor,quantity:fresh.quantity,currency:fresh.currency,reportingRequired:fresh.reportingRequired,actor,status:"COMMITTED_AWAITING_READBACK",origin:"SIMULATED_BACK_OFFICE",at:new Date().toISOString()};
}
async function verifyClaim(db,{workspace:w,caseId,receipt}){
 const c=await loadClaim(db,{workspace:w,claimId:receipt.claimId,reportingRequired:receipt.reportingRequired});
 const ok=c.claim.case_id===caseId&&c.claim.origin==="BACK_OFFICE"&&c.claim.claim_reference===receipt.reference&&c.evidence.sha256===receipt.preparationDigest&&c.amountMinor===receipt.amountMinor&&c.quantity===receipt.quantity&&c.currency===receipt.currency;
 return {claimId:receipt.claimId,status:ok?"VERIFIED_CLAIM":"FAIL",verified:ok,observed:{amountMinor:c.amountMinor,quantity:c.quantity,currency:c.currency,lineCount:c.lines.length},at:new Date().toISOString(),canPost:false};
}
module.exports={salesContext,validateSales,loadClaim,reconcile,loadPayments,loadCreditFirst,prepareConnected,createClaim,verifyClaim};
