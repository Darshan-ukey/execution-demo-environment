"use strict";
// Fictional commercial event bridge. Caller owns transaction and case lock.
// Runtime inputs are generated from the verified agreement; fixed recipes are isolated-test fixtures.
const {fingerprint,permitMode}=require("./fo-operational-actions");
const {randomBytes,createHash}=require("node:crypto");
const assert=(v,code)=>{if(!v)throw Error(code);};
const int=v=>Number.isSafeInteger(Number(v))&&v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean";
const date=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const between=(d,a,b)=>date(d)&&date(a)&&date(b)&&d>=a&&d<=b;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const text=v=>typeof v==="string"&&v.length>0&&v.length<=160&&v.trim()===v;
const one=(r,code)=>{assert(r.rows.length===1,code);return r.rows[0];};
function plan(ctx,recipe){
 const {transaction:t,verification:v,request:r,target,commercial:c,revision:b,programme:p,policy,authorization:a,entity,lines,entitlements,reseller,customer}=ctx;
 const x=t.result;
 assert(t.status==="SUCCESS"&&v.status==="PASS"&&v.action_id===t.action_id&&v.observed.terminalState===target.state&&["VERIFIED_LOADED","VERIFIED_APPROVED"].includes(target.state)&&r.state===target.state,"ACTIVITY_FO_NOT_VERIFIED");
 assert(Number(r.current_revision)===x.requestRevision&&Number(r.commercial_revision)===x.commercialRevision&&Number(c.current_revision)===x.commercialRevision&&Number(target.commercial_revision)===x.commercialRevision,"ACTIVITY_STALE_AGREEMENT");
 assert(r.programme_id===p.programme_id&&c.programme_id===p.programme_id&&p.active&&policy.status==="APPROVED_DEMO"&&a.status==="APPROVED"&&a.programme_id===p.programme_id&&a.commercial_id===c.commercial_id&&Number(a.revision)===Number(ctx.latestApproval)&&a.reseller_id===r.reseller_id&&c.reseller_id===r.reseller_id&&reseller?.active&&r.end_user_id===a.end_user_id&&c.end_user_id===r.end_user_id&&(!r.end_user_id||customer?.active),"ACTIVITY_SCOPE_CHANGED");
 assert(recipe?.enabled===true&&text(recipe.id)&&int(recipe.revision)&&Number(recipe.revision)>0&&recipe.kind==="SALE"&&["SYSTEM","BACK_OFFICE"].includes(recipe.claimOrigin)&&Array.isArray(recipe.lines)&&recipe.lines.length>0&&recipe.lines.length<=200&&typeof recipe.reportingRequired==="boolean","ACTIVITY_RECIPE_NOT_REGISTERED");
 assert(recipe.requestRef===r.request_id&&recipe.programmeId===p.programme_id&&recipe.resellerId===r.reseller_id&&recipe.endUserId===r.end_user_id&&recipe.currency===p.currency&&recipe.currency===a.currency&&entity?.entity_id===recipe.entityId&&entity.country_code===p.country_code,"ACTIVITY_RECIPE_SCOPE_MISMATCH");
 const d=recipe.date;
 assert(between(d,b.valid_from,b.valid_to)&&between(d,a.valid_from,a.valid_to)&&(!ctx.targetRevision.end_date||d<=ctx.targetRevision.end_date)&&(!policy.effective_from||d>=policy.effective_from)&&(!policy.effective_to||d<=policy.effective_to),"ACTIVITY_OUTSIDE_VALIDITY");
 assert(entitlements.filter(e=>e.active&&between(d,e.valid_from,e.valid_to)&&(e.end_user_id===null||e.end_user_id===r.end_user_id)&&(e.distributor_id===null||e.distributor_id===a.distributor_id)).length===1,"ACTIVITY_ENTITLEMENT_NOT_UNIQUE");
 assert(x.route!=="APPROVE_SOCOP"||recipe.allowAmendmentOnly===true,"ACTIVITY_ROUTE_NOT_ENABLED");
 assert(new Set(recipe.lines.map(l=>l.lineId)).size===recipe.lines.length,"ACTIVITY_DUPLICATE_LINE");
 const id="ACT-"+fingerprint([ctx.workspace,t.action_id]).slice(0,32);
 const output=[];
 let gross=0,net=0,funding=0;
 for(const q of recipe.lines){
  const l=lines.find(l=>l.line_id===q.lineId),m=l?.mapping,approved=x.expectedLines.find(l=>l[0]===q.lineId);
  assert(l&&approved&&same([l.line_id,l.mapping_id,l.sku,Number(l.quantity),l.currency,Number(l.base_minor),Number(l.funding_minor)],approved)&&l.currency===p.currency&&q.vpn===m?.vpn&&m.active&&l.product_active&&Number(l.mapping_count)===1&&m.vendor_id===p.vendor_id&&m.country_code===p.country_code&&m.sku===l.sku&&between(d,m.valid_from,m.valid_to),"ACTIVITY_LINE_SCOPE_MISMATCH");
  assert(int(l.base_minor)&&int(l.funding_minor)&&Number(l.base_minor)>=0&&Number(l.funding_minor)>=0,"ACTIVITY_INVALID_PRICE");
  assert(int(q.quantity)&&Number(q.quantity)>0&&int(q.returnQuantity)&&Number(q.returnQuantity)>=0&&Number(q.returnQuantity)<=Number(q.quantity)&&typeof q.reported==="boolean"&&(!q.reported||text(q.ediRef))&&(!q.returnQuantity||date(q.returnDate)&&q.returnDate>=d),"ACTIVITY_INVALID_QUANTITY_OR_REPORTING");
  const qty=Number(q.quantity),ret=Number(q.returnQuantity);
  assert(qty+Number(l.prior_quantity)<=Number(l.quantity),"ACTIVITY_LINE_CAP_EXCEEDED");
  gross+=qty;net+=qty-ret;funding+=(qty-ret)*Number(l.funding_minor);
  assert(Number.isSafeInteger(funding)&&Number.isSafeInteger(gross),"ACTIVITY_TOTAL_OVERFLOW");
  output.push({lineId:l.line_id,mappingId:l.mapping_id,sku:l.sku,vpn:m.vpn,quantity:qty,returnQuantity:ret,returnDate:ret?q.returnDate:null,baseMinor:Number(l.base_minor),fundingMinor:Number(l.funding_minor),reported:q.reported,ediRef:q.reported?q.ediRef:null,currency:l.currency});
 }
 assert(gross+Math.max(Number(b.consumed_quantity),Number(ctx.priorQuantity))+Number(b.reserved_quantity)<=Number(b.cap_quantity),"ACTIVITY_AGREEMENT_CAP_EXCEEDED");
 return {id,origin:"SIMULATED_COMMERCIAL_ACTIVITY",foActionId:t.action_id,foVerificationId:v.verification_id,recipeId:recipe.id,recipeRevision:Number(recipe.revision),recipeDigest:fingerprint(recipe),commercialId:c.commercial_id,commercialRevision:x.commercialRevision,requestId:r.request_id,programmeId:p.programme_id,entityId:entity.entity_id,resellerId:r.reseller_id,endUserId:r.end_user_id,date:d,currency:p.currency,claimOrigin:recipe.claimOrigin,reportingRequired:recipe.reportingRequired,orderId:id+"-SO",invoiceId:id+"-INV",grossQuantity:gross,netQuantity:net,expectedFundingMinor:funding,lines:output};
}
function dynamicDate({revision:b,authorization:a,policy,targetRevision:tr},today){
 const start=[today,b.valid_from,a.valid_from,policy.effective_from].filter(Boolean).sort().at(-1);
 const end=[b.valid_to,a.valid_to,policy.effective_to,tr.end_date].filter(Boolean).sort()[0];
 assert(date(start)&&date(end)&&start<=end,"ACTIVITY_OUTSIDE_VALIDITY");return start;
}
function generateRecipe(ctx,{seed=randomBytes(16).toString("hex"),today=new Date().toISOString().slice(0,10)}={}){
 const {request:r,programme:p,policy,revision:b,authorization:a,entity,lines,transaction:t}=ctx;
 const cfg=policy.config.commercial_activity_dynamic,claim=policy.config.bo_claim_policy;
 assert(cfg?.enabled===true&&cfg.revision===1&&claim?.enabled===true&&claim.claimType==="DEBIT"&&["BACK_OFFICE","SYSTEM"].includes(claim.origin)&&typeof claim.reportingRequired==="boolean","ACTIVITY_DYNAMIC_POLICY_NOT_REGISTERED");
 assert(/^[a-f0-9]{32}$/.test(seed),"ACTIVITY_SEED_INVALID");
 const d=dynamicDate(ctx,today);
 let counter=0;
 const draw=max=>{assert(Number.isSafeInteger(max)&&max>0,"ACTIVITY_RANDOM_RANGE");const n=createHash("sha256").update(seed+":"+counter++).digest().readBigUInt64BE();return Number(n%BigInt(max));};
 let remaining=Number(b.cap_quantity)-Math.max(Number(b.consumed_quantity),Number(ctx.priorQuantity))-Number(b.reserved_quantity);
 assert(Number.isSafeInteger(remaining)&&remaining>0,"ACTIVITY_NO_REMAINING_ENTITLEMENT");
 const eligible=lines.filter(l=>l.mapping?.active&&l.product_active&&Number(l.mapping_count)===1&&l.mapping.vendor_id===p.vendor_id&&l.mapping.country_code===p.country_code&&l.currency===p.currency&&between(d,l.mapping.valid_from,l.mapping.valid_to)&&Number(l.quantity)>Number(l.prior_quantity)&&Number(l.funding_minor)>0);
 assert(eligible.length>0,"ACTIVITY_NO_ELIGIBLE_LINES");
 // Shuffle the eligible line set; sample positive quantities without exceeding any line or agreement cap.
 for(let i=eligible.length-1;i>0;i--){const j=draw(i+1);[eligible[i],eligible[j]]=[eligible[j],eligible[i]];}
 const selected=[];const limit=Math.min(200,eligible.length,1+draw(eligible.length));
 for(const l of eligible.slice(0,limit)){
  const max=Math.min(remaining,Number(l.quantity)-Number(l.prior_quantity));if(max<=0)break;
  const quantity=1+draw(max),returnQuantity=draw(Math.min(quantity-1,Math.floor(quantity/4))+1);
  selected.push({lineId:l.line_id,vpn:l.mapping.vpn,quantity,returnQuantity,...(returnQuantity?{returnDate:d}:{}),reported:claim.reportingRequired,...(claim.reportingRequired?{ediRef:"EDI-"+fingerprint([ctx.workspace,t.action_id,seed,l.line_id]).slice(0,24)}:{})});remaining-=quantity;
 }
 assert(selected.length>0,"ACTIVITY_NO_REMAINING_ENTITLEMENT");
 return {id:"DYNAMIC-"+fingerprint([ctx.workspace,t.action_id,seed]).slice(0,32),revision:1,enabled:true,kind:"SALE",claimOrigin:claim.origin,reportingRequired:claim.reportingRequired,requestRef:r.request_id,programmeId:p.programme_id,entityId:entity.entity_id,resellerId:r.reseller_id,endUserId:r.end_user_id,currency:p.currency,date:d,allowAmendmentOnly:cfg.allowAmendmentOnly===true,lines:selected,simulationSeed:seed,generationMode:"DYNAMIC_V1"};
}
async function context(db,{workspace:w,caseId,actionId,mode,receipt=null}){
 const base=one(await db.query("SELECT to_jsonb(t) transaction,to_jsonb(i) intent FROM vd_ops.operational_transaction t JOIN vd_ops.action_intent i USING(workspace_id,intent_id) JOIN vd_ops.workspace w USING(workspace_id) JOIN public.vd_cases c ON (c.workspace_id,c.case_id)=(i.workspace_id,i.case_id) WHERE t.workspace_id=$1 AND t.action_id=$2 AND i.case_id=$3 AND w.synthetic_only AND c.status='OPEN'",[w,actionId,caseId]),"ACTIVITY_FO_SCOPE_MISSING");
 const t=base.transaction,x=t.result;
 const v=one(await db.query("SELECT * FROM vd_ops.verification_receipt WHERE workspace_id=$1 AND action_id=$2 ORDER BY verified_at DESC,verification_id DESC LIMIT 1",[w,actionId]),"ACTIVITY_FO_NOT_VERIFIED");
 const r=one(await db.query("SELECT * FROM vd_ops.operational_request WHERE workspace_id=$1 AND request_id=$2 FOR UPDATE",[w,x.requestId]),"ACTIVITY_REQUEST_MISSING");
 const target=one(await db.query("SELECT * FROM vd_ops.operational_request WHERE workspace_id=$1 AND request_id=$2 FOR UPDATE",[w,x.targetId]),"ACTIVITY_TARGET_MISSING");
 const c=one(await db.query("SELECT * FROM vd_ops.commercial_record WHERE workspace_id=$1 AND commercial_id=$2 FOR UPDATE",[w,x.commercialId]),"ACTIVITY_AGREEMENT_MISSING");
 const b=one(await db.query("SELECT * FROM vd_ops.commercial_revision WHERE workspace_id=$1 AND commercial_id=$2 AND revision=$3 FOR UPDATE",[w,c.commercial_id,x.commercialRevision]),"ACTIVITY_REVISION_MISSING");
 const policy=one(await db.query("SELECT * FROM vd_ops.programme_policy WHERE workspace_id=$1 AND programme_id=$2 AND revision=$3 FOR SHARE",[w,r.programme_id,r.policy_revision]),"ACTIVITY_POLICY_MISSING");
 permitMode(policy.config,mode);
 const dynamic=policy.config.commercial_activity_dynamic?.enabled===true;
 let recipe=dynamic?receipt?.generatedRecipe:policy.config.commercial_activity_recipes?.[r.request_id];
 if(!dynamic){assert(mode==="ISOLATED_TEST"&&recipe?.enabled===true,"ACTIVITY_RECIPE_NOT_REGISTERED");}
 else if(receipt){assert(recipe?.generationMode==="DYNAMIC_V1"&&receipt.simulationPolicyDigest===fingerprint(policy.config.commercial_activity_dynamic)&&fingerprint(recipe)===receipt.recipeDigest,"ACTIVITY_DYNAMIC_REFERENCE_CHANGED");}
 const p=one(await db.query("SELECT * FROM vd_ops.programme WHERE workspace_id=$1 AND programme_id=$2 FOR SHARE",[w,r.programme_id]),"ACTIVITY_PROGRAMME_MISSING");
 const a=one(await db.query("SELECT *, (SELECT max(z.revision) FROM vd_ops.authorization z WHERE z.workspace_id=a.workspace_id AND z.approval_ref=a.approval_ref) latest FROM vd_ops.authorization a WHERE workspace_id=$1 AND approval_ref=$2 AND revision=$3 FOR SHARE",[w,base.intent.validated_payload.approval_ref,base.intent.validated_payload.approval_revision]),"ACTIVITY_APPROVAL_MISSING");
 const tr=one(await db.query("SELECT * FROM vd_ops.request_revision WHERE workspace_id=$1 AND request_id=$2 AND revision=$3",[w,target.request_id,target.current_revision]),"ACTIVITY_TARGET_REVISION_MISSING");
 const normalize=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v instanceof Date?v.toISOString().slice(0,10):v]));
 const d=recipe?.date||dynamicDate({revision:normalize(b),authorization:normalize(a),policy:normalize(policy),targetRevision:normalize(tr)},new Date().toISOString().slice(0,10));
 const entity=recipe?one(await db.query("SELECT * FROM vd_ops.business_entity WHERE workspace_id=$1 AND entity_id=$2",[w,recipe.entityId]),"ACTIVITY_ENTITY_MISSING"):one(await db.query("SELECT * FROM vd_ops.business_entity WHERE workspace_id=$1 AND country_code=$2 AND ($3::text IS NULL OR entity_id=$3)",[w,p.country_code,policy.config.commercial_activity_dynamic.entityId||null]),"ACTIVITY_ENTITY_NOT_UNIQUE");
 const reseller=one(await db.query("SELECT * FROM vd_ops.reseller WHERE workspace_id=$1 AND reseller_id=$2",[w,r.reseller_id]),"ACTIVITY_CUSTOMER_MISSING");
 const customer=r.end_user_id?one(await db.query("SELECT * FROM vd_ops.end_user WHERE workspace_id=$1 AND end_user_id=$2",[w,r.end_user_id]),"ACTIVITY_CUSTOMER_MISSING"):null;
 const entitlements=(await db.query("SELECT * FROM vd_ops.entitlement WHERE workspace_id=$1 AND programme_id=$2 AND reseller_id=$3",[w,r.programme_id,r.reseller_id])).rows;
 const lines=(await db.query("SELECT l.*,to_jsonb(m) mapping,s.active product_active,(SELECT count(*) FROM vd_ops.product_mapping z WHERE z.workspace_id=m.workspace_id AND z.vendor_id=m.vendor_id AND z.country_code=m.country_code AND z.vpn=m.vpn AND z.active AND $4::date BETWEEN z.valid_from AND z.valid_to) mapping_count,COALESCE((SELECT sum(e.quantity) FROM vd_ops.eligible_sale e WHERE e.workspace_id=l.workspace_id AND e.commercial_id=l.commercial_id AND e.commercial_line_id=l.line_id),0) prior_quantity FROM vd_ops.commercial_line l JOIN vd_ops.product_mapping m USING(workspace_id,mapping_id,sku) JOIN vd_ops.product s USING(workspace_id,sku) WHERE l.workspace_id=$1 AND l.commercial_id=$2 AND l.commercial_revision=$3 ORDER BY l.line_id",[w,c.commercial_id,x.commercialRevision,d])).rows;
 const priorQuantity=one(await db.query("SELECT COALESCE(sum(quantity),0) quantity FROM vd_ops.eligible_sale WHERE workspace_id=$1 AND commercial_id=$2",[w,c.commercial_id]),"ACTIVITY_CAP_LOOKUP_FAILED").quantity;
 // JSON and scalar dates are normalized explicitly (pg date parser may return Date).
 const ctx={workspace:w,transaction:t,verification:v,request:r,target,commercial:c,revision:normalize(b),programme:p,policy:normalize(policy),authorization:normalize(a),latestApproval:a.latest,entity,lines,entitlements:entitlements.map(normalize),reseller,customer,targetRevision:normalize(tr),priorQuantity};
 if(dynamic&&!receipt)recipe=generateRecipe(ctx);
 return {recipe,ctx};
}
async function create(db,args){
 const {workspace:w,actor,key}=args;
 assert(text(actor)&&text(key),"ACTIVITY_OPERATOR_REQUIRED");
 const {ctx,recipe}=await context(db,args),p=plan(ctx,recipe);
 const receipt={...p,...(recipe.generationMode==="DYNAMIC_V1"?{generationMode:recipe.generationMode,generatedRecipe:recipe,simulationSeed:recipe.simulationSeed,simulationPolicyDigest:fingerprint(ctx.policy.config.commercial_activity_dynamic)}:{}),actor,key,status:"COMMITTED_AWAITING_READBACK",createdAt:new Date().toISOString()};
 const evidenceId=p.id+"-INVOICE";
 await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'INVOICE',$3,$4,$5,now())",[w,evidenceId,p.invoiceId,p.recipeRevision,p.recipeDigest]);
 await db.query("INSERT INTO vd_ops.sales_order(workspace_id,order_id,commercial_id,commercial_revision,reseller_id,end_user_id,state,order_date) VALUES($1,$2,$3,$4,$5,$6,'SIMULATED_INVOICED',$7)",[w,p.orderId,p.commercialId,p.commercialRevision,p.resellerId,p.endUserId,p.date]);
 for(const l of p.lines){
  const saleId=p.id+"-SALE-"+l.lineId;
  await db.query("INSERT INTO vd_ops.sales_order_line(workspace_id,order_id,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",[w,p.orderId,l.lineId,l.mappingId,l.sku,l.quantity,l.currency,l.baseMinor,l.fundingMinor]);
  await db.query("INSERT INTO vd_ops.eligible_sale(workspace_id,invoice_id,invoice_line_id,order_id,order_line_id,commercial_id,commercial_revision,commercial_line_id,invoice_date,quantity,currency,source_ref) VALUES($1,$2,$3,$4,$3,$5,$6,$3,$7,$8,$9,$10)",[w,p.invoiceId,l.lineId,p.orderId,p.commercialId,p.commercialRevision,p.date,l.quantity,l.currency,evidenceId]);
  await db.query("INSERT INTO vd_ops.business_event(workspace_id,event_id,event_type,entity_id,programme_id,event_date,invoice_number,invoice_line_id,eligible_invoice_id,eligible_invoice_line_id,mapping_id,sku,commercial_id,commercial_revision,commercial_line_id,quantity,currency,funding_minor,source_evidence_id,pos_status,edi_ref,state) VALUES($1,$2,'SALE',$3,$4,$5,$6,$7,$6,$7,$8,$9,$10,$11,$7,$12,$13,$14,$15,$16,$17,'OBSERVED')",[w,saleId,p.entityId,p.programmeId,p.date,p.invoiceId,l.lineId,l.mappingId,l.sku,p.commercialId,p.commercialRevision,l.quantity,l.currency,l.fundingMinor,evidenceId,l.reported?"REPORTED":p.reportingRequired?"PENDING":"NOT_APPLICABLE",l.ediRef]);
  if(l.returnQuantity){
   const ev=p.id+"-RET-EV-"+l.lineId;
   await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'RETURN',$2,$3,$4,now())",[w,ev,p.recipeRevision,p.recipeDigest]);
   await db.query("INSERT INTO vd_ops.business_event(workspace_id,event_id,event_type,entity_id,programme_id,event_date,invoice_number,original_event_id,mapping_id,sku,quantity,currency,source_evidence_id,state) VALUES($1,$2,'RETURN',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'OBSERVED')",[w,p.id+"-RET-"+l.lineId,p.entityId,p.programmeId,l.returnDate,p.invoiceId,saleId,l.mappingId,l.sku,l.returnQuantity,l.currency,ev]);
  }
  if(l.reported){
   const ev=p.id+"-POS-EV-"+l.lineId;
   await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'POS_EDI',$2,$3,$4,now())",[w,ev,p.recipeRevision,p.recipeDigest]);
   await db.query("INSERT INTO vd_ops.business_event(workspace_id,event_id,event_type,entity_id,programme_id,event_date,invoice_number,original_event_id,mapping_id,sku,quantity,currency,source_evidence_id,pos_status,edi_ref,state) VALUES($1,$2,'POS_REPORT',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'REPORTED',$13,'OBSERVED')",[w,p.id+"-POS-"+l.lineId,p.entityId,p.programmeId,p.date,p.invoiceId,saleId,l.mappingId,l.sku,l.quantity,l.currency,ev,l.ediRef]);
  }
 }
 const changed=await db.query("UPDATE vd_ops.commercial_revision SET consumed_quantity=GREATEST(consumed_quantity,$4::bigint)+$5::bigint WHERE workspace_id=$1 AND commercial_id=$2 AND revision=$3 RETURNING consumed_quantity",[w,p.commercialId,p.commercialRevision,ctx.priorQuantity,p.grossQuantity]);
 receipt.consumedQuantity=Number(one(changed,"ACTIVITY_CONSUMPTION_WRITE_FAILED").consumed_quantity);
 return receipt;
}
async function verify(db,{workspace:w,receipt:p}){
 const rows=(await db.query("SELECT s.invoice_line_id,s.quantity,s.currency,s.commercial_id,s.commercial_revision,s.commercial_line_id,s.invoice_date::text invoice_date,s.source_ref,o.reseller_id,o.end_user_id,o.commercial_id order_commercial,o.commercial_revision order_revision,l.mapping_id,l.sku,l.base_minor,l.funding_minor,l.quantity order_quantity,e.event_id,e.entity_id,e.programme_id,e.quantity event_quantity,e.funding_minor event_funding,e.pos_status,e.edi_ref,e.state,e.source_evidence_id,ev.sha256,ev.kind evidence_kind,(SELECT COALESCE(sum(r.quantity),0) FROM vd_ops.business_event r JOIN vd_ops.bo_evidence re ON (re.workspace_id,re.evidence_id)=(r.workspace_id,r.source_evidence_id) WHERE r.workspace_id=e.workspace_id AND r.original_event_id=e.event_id AND r.event_type='RETURN' AND r.state='OBSERVED' AND r.entity_id=e.entity_id AND r.programme_id=e.programme_id AND r.mapping_id=e.mapping_id AND r.currency=e.currency AND re.kind='RETURN' AND re.sha256=ev.sha256) returned,(SELECT count(*) FROM vd_ops.business_event pr JOIN vd_ops.bo_evidence pe ON (pe.workspace_id,pe.evidence_id)=(pr.workspace_id,pr.source_evidence_id) WHERE pr.workspace_id=e.workspace_id AND pr.original_event_id=e.event_id AND pr.event_type='POS_REPORT' AND pr.state='OBSERVED' AND pr.entity_id=e.entity_id AND pr.programme_id=e.programme_id AND pr.edi_ref=e.edi_ref AND pr.pos_status='REPORTED' AND pe.kind='POS_EDI' AND pe.sha256=ev.sha256) reported FROM vd_ops.eligible_sale s JOIN vd_ops.sales_order o USING(workspace_id,order_id) JOIN vd_ops.sales_order_line l ON (l.workspace_id,l.order_id,l.line_id)=(s.workspace_id,s.order_id,s.order_line_id) JOIN vd_ops.business_event e ON (e.workspace_id,e.eligible_invoice_id,e.eligible_invoice_line_id)=(s.workspace_id,s.invoice_id,s.invoice_line_id) AND e.event_type='SALE' JOIN vd_ops.bo_evidence ev ON (ev.workspace_id,ev.evidence_id)=(e.workspace_id,e.source_evidence_id) WHERE s.workspace_id=$1 AND s.invoice_id=$2 AND s.order_id=$3 ORDER BY s.invoice_line_id",[w,p.invoiceId,p.orderId])).rows;
 let ok=rows.length===p.lines.length,net=0,funding=0;
 const seen=new Set();
 for(const r of rows){
  const l=p.lines.find(q=>q.lineId===r.invoice_line_id);
  if(!l||seen.has(r.invoice_line_id)){ok=false;continue;}seen.add(r.invoice_line_id);
  ok=ok&&r.commercial_id===p.commercialId&&Number(r.commercial_revision)===p.commercialRevision&&r.commercial_line_id===l.lineId&&r.order_commercial===p.commercialId&&Number(r.order_revision)===p.commercialRevision&&r.reseller_id===p.resellerId&&r.end_user_id===p.endUserId&&r.invoice_date===p.date&&r.entity_id===p.entityId&&r.programme_id===p.programmeId&&r.mapping_id===l.mappingId&&r.sku===l.sku&&r.currency===l.currency&&Number(r.quantity)===l.quantity&&Number(r.order_quantity)===l.quantity&&Number(r.event_quantity)===l.quantity&&Number(r.base_minor)===l.baseMinor&&Number(r.funding_minor)===l.fundingMinor&&Number(r.event_funding)===l.fundingMinor&&r.state==="OBSERVED"&&r.evidence_kind==="INVOICE"&&r.sha256===p.recipeDigest&&r.source_ref===p.id+"-INVOICE"&&r.source_evidence_id===r.source_ref&&Number(r.returned)===l.returnQuantity&&r.pos_status===(l.reported?"REPORTED":p.reportingRequired?"PENDING":"NOT_APPLICABLE")&&r.edi_ref===l.ediRef&&Number(r.reported)===(l.reported?1:0);
  net+=Number(r.quantity)-Number(r.returned);funding+=(Number(r.quantity)-Number(r.returned))*Number(r.funding_minor);
 }
 const cap=one(await db.query("SELECT consumed_quantity,reserved_quantity,cap_quantity FROM vd_ops.commercial_revision WHERE workspace_id=$1 AND commercial_id=$2 AND revision=$3",[w,p.commercialId,p.commercialRevision]),"ACTIVITY_CAP_LOOKUP_FAILED");
 ok=ok&&net===p.netQuantity&&funding===p.expectedFundingMinor&&Number(cap.consumed_quantity)>=p.consumedQuantity&&Number(cap.consumed_quantity)+Number(cap.reserved_quantity)<=Number(cap.cap_quantity);
 const status=!ok?"FAIL":p.reportingRequired&&p.lines.some(l=>!l.reported)?"WAIT_REPORTING":p.claimOrigin==="SYSTEM"?"WAIT_SYSTEM_CLAIM":"EVIDENCE_READY_FOR_BO";
 return {id:p.id+"-READBACK",status,verified:!!ok,observed:{lineCount:rows.length,netQuantity:net,fundingMinor:funding,consumedQuantity:Number(cap.consumed_quantity)},at:new Date().toISOString(),canPrepareClaim:false};
}
module.exports={plan,context,create,verify,generateRecipe};
