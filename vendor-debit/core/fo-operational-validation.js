"use strict";
// Deterministic demo-only commercial validation. No provider claims or write operations.
function validateCommercial(ctx,input){
 const checks=[], patch={}, actions=[];
 const add=(id,stage,expected,observed,ok,reason,applicability="REQUIRED",status)=>checks.push({id,stage,expected,observed,result:status||(ok?"PASS":"FAIL"),reason,applicability,policyVersion:ctx.policy.revision});
 const eq=(id,stage,a,b)=>add(id,stage,a,b,a===b,"Compare extracted and independent reference");
 const na=(id,stage)=>add(id,stage,null,null,false,"Not applicable by registered policy","NOT_APPLICABLE","NA");
 const {request:r,request_revision:rr,programme:p,policy,authorization:a,commercial:b,commercial_revision:br}=ctx;
 const cfg=policy.config||{},e=input.email||{},d=input.document||{},sourceLines=Array.isArray(e.lines)?e.lines:[],docLines=Array.isArray(d.lines)?d.lines:[];
 const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
 const validMinor=x=>x!==null&&x!==undefined&&x!==""&&Number.isSafeInteger(Number(x))&&Number(x)>=0;
 const isDate=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 const supplied=x=>typeof x==="string"&&x.trim().length>0;
 const canon=l=>[l.line_id,l.vpn,Number(l.quantity),Number(l.base_minor),Number(l.funding_minor),l.currency||p.currency];
 const compareLines=(l,m)=>l.length===m.length&&new Set(l.map(x=>x.line_id)).size===l.length&&l.every(x=>{const y=m.find(z=>z.line_id===x.line_id);return y&&supplied(x.line_id)&&supplied(x.vpn)&&Number.isSafeInteger(Number(x.quantity))&&Number(x.quantity)>0&&validMinor(x.base_minor)&&validMinor(x.funding_minor)&&x.currency===p.currency&&same(canon(x),canon(y))});
 const storedLinesMatch=(stored,authorized)=>Array.isArray(stored)&&stored.length===authorized.length&&new Set(stored.map(l=>l.line_id)).size===stored.length&&stored.every(l=>{const a=authorized.find(x=>x.line_id===l.line_id);return a&&same([l.mapping_id,l.sku,Number(l.quantity),Number(l.base_minor),Number(l.funding_minor),l.currency],[a.mapping_id,a.sku,Number(a.quantity),Number(a.base_minor),Number(a.funding_minor),a.currency]);});
 add("POLICY_ACTIVE","approval","APPROVED_DEMO",policy.status,policy.status==="APPROVED_DEMO"&&p.active&&cfg.fictional_config===true,"Demo policy only; no production authority");
 add("SOURCE_EVIDENCE","approval",true,input.authorizedSender===true&&input.documentContentRead===true,input.authorizedSender===true&&input.documentContentRead===true,"Authorized indexed source and actual document content must be provided by trusted intake");
 for(const [field,expected] of Object.entries({approval_ref:a.approval_ref,approval_revision:a.revision,programme_id:p.programme_id,commercial_id:b.commercial_id,reseller_id:a.reseller_id,currency:a.currency,valid_from:a.valid_from,valid_to:a.valid_to})){
  eq("EMAIL_"+field,"approval",expected,e[field]);eq("DOCUMENT_"+field,"approval",expected,d[field]);
 }
 eq("APPROVAL_STATUS","approval","APPROVED",a.status);
 eq("APPROVAL_SCOPE","approval",r.programme_id,a.programme_id);
 eq("APPROVAL_COMMERCIAL","approval",r.commercial_id,a.commercial_id);
 eq("REQUEST_REF","approval",r.request_id,e.request_id);
 eq("DOCUMENT_REQUEST_REF","approval",r.request_id,d.request_id);
 eq("VENDOR","approval",p.vendor_id,e.vendor_id);
 eq("DOCUMENT_VENDOR","approval",p.vendor_id,d.vendor_id);
 eq("COUNTRY","approval",p.country_code,e.country_code);
 eq("DOCUMENT_COUNTRY","approval",p.country_code,d.country_code);
 if(ctx.latest_approval_revision!=null)eq("LATEST_APPROVAL_REVISION","approval",Number(ctx.latest_approval_revision),Number(a.revision));
 const entitlement=ctx.entitlements.filter(x=>x.programme_id===r.programme_id&&x.reseller_id===r.reseller_id&&(x.end_user_id==null||x.end_user_id===r.end_user_id)&&(x.distributor_id==null||x.distributor_id===a.distributor_id));
 add("RESELLER_ENTITLEMENT","customer",1,entitlement.length,entitlement.length===1&&ctx.reseller.active&&a.reseller_id===r.reseller_id,"Exactly one effective entitlement");
 if(cfg.eu_rule==="BLANK"||cfg.eu_rule==="DEMO_BLANK"){
  add("EU_BLANK","customer",null,rr.eu_number,rr.eu_number===null||rr.eu_number==="","Target number must be blank","BLANK");
  add("EU_SOURCE_BLANK","customer",null,[e.end_user_number??null,d.end_user_number??null],!supplied(e.end_user_number)&&!supplied(d.end_user_number),"Source number must not contradict blank-only route","BLANK");
 }
 else if(cfg.eu_rule==="COPY_MAP"){eq("EU_SOURCE_NUMBER","customer",r.end_user_id,rr.cop_end_user_source_number);add("EU_COPY_TARGET","customer",r.end_user_id,rr.eu_number,!!r.end_user_id&&ctx.end_user?.active===true&&a.end_user_id===r.end_user_id,"Permitted demo correction from independently registered active mapping");patch.eu_number=r.end_user_id;}
 else if(cfg.eu_rule==="MANDATORY"){
  add("EU_REQUIRED","customer",r.end_user_id,rr.eu_number,!!r.end_user_id&&rr.eu_number===r.end_user_id&&ctx.end_user?.active!==false&&a.end_user_id===r.end_user_id,"Mandatory registered end-user number");
  eq("EU_EMAIL_NUMBER","customer",r.end_user_id,e.end_user_number);
  eq("EU_DOCUMENT_NUMBER","customer",r.end_user_id,d.end_user_number);
 }
 else if(cfg.eu_rule==="NAME_ONLY")na("EU_NUMBER_COPY","customer");
 else add("EU_RULE","customer","configured",cfg.eu_rule,false,"Unknown applicability","UNRESOLVED","REVIEW");
 if(cfg.check_eu_name){const name=ctx.end_user?.name;add("EU_NAME","customer",name,e.end_user_name,!!name&&e.end_user_name===name&&d.end_user_name===name&&(rr.end_user_name===name||cfg.eu_rule==="COPY_MAP"),"Match registered end-user name");}else na("EU_NAME","customer");
 if(cfg.check_distributor){add("DISTRIBUTOR_REGISTERED","customer","registered distributor",a.distributor_id,supplied(a.distributor_id)&&ctx.distributor?.distributor_id===a.distributor_id&&ctx.distributor.active===true,"Required distributor identity");eq("DISTRIBUTOR_EMAIL","customer",a.distributor_id,e.distributor_id);eq("DISTRIBUTOR_DOCUMENT","customer",a.distributor_id,d.distributor_id);}else na("DISTRIBUTOR","customer");
 if(cfg.require_bundle_blank)eq("BUNDLE_BLANK","customer",null,rr.bundle_flag||null);else na("BUNDLE_BLANK","customer");
 if(cfg.require_kit_blank)eq("KIT_BLANK","customer",null,rr.kit_sku||null);else na("KIT_BLANK","customer");
 const authorized=ctx.authorization_lines;
 if(policy.route==="SO_COP_SUBMIT"){
  const order=ctx.sales_order;
  add("ORDER_CONTEXT","products",r.order_id,order?.order_id,!!r.order_id&&!!order&&order.order_id===r.order_id&&order.commercial_id===r.commercial_id&&order.commercial_revision===r.commercial_revision&&order.reseller_id===r.reseller_id&&e.order_id===r.order_id&&(!d.order_id||d.order_id===r.order_id),"Existing sales-order scope");
  if(cfg.check_eu_name||cfg.eu_rule==="COPY_MAP"){
   const customer=ctx.sales_order_end_user;
   add("ORDER_CUSTOMER","customer",r.end_user_id,order?.end_user_id,!!r.end_user_id&&order?.end_user_id===r.end_user_id&&customer?.end_user_id===r.end_user_id&&customer.active===true&&customer.name===ctx.end_user?.name,"Independent sales-order customer identity and name");
  }else na("ORDER_CUSTOMER","customer");
  add("ORDER_LINES","products",authorized.length,ctx.order_lines?.length,storedLinesMatch(ctx.order_lines,authorized),"Existing order line scope and terms");
  add("REQUEST_LINES","products",authorized.length,ctx.request_lines?.length,storedLinesMatch(ctx.request_lines,authorized),"Existing request matches approved lines");
 }
 if(policy.route==="APPROVE_UPLOAD"){
  const promo=ctx.promotions?.[0];
  add("PROMOTION_LINES","products",authorized.length,promo?.lines?.length,ctx.promotions?.length===1&&storedLinesMatch(promo.lines,authorized),"Existing promotion exact line match");
  add("PROMOTION_REF","execution",promo?.promotion_id,[e.promotion_id,d.promotion_id],ctx.promotions?.length===1&&supplied(promo?.promotion_id)&&e.promotion_id===promo.promotion_id&&d.promotion_id===promo.promotion_id&&promo.state==="EXISTING_NOT_FINAL_LOADED","Existing promotion reference and pending load state");
  add("REQUEST_LINES","products",authorized.length,ctx.request_lines?.length,storedLinesMatch(ctx.request_lines,authorized),"Preload request matches approved lines");
 }

 add("EMAIL_LINES","products",authorized.length,sourceLines.length,compareLines(sourceLines,authorized),"Exact line identity, VPN, qty, base, funding, currency");
 add("PDF_LINES","products",authorized.length,docLines.length,compareLines(docLines,authorized),"Exact document lines; no hash-only approval");
 for(const l of authorized){
  const m=l.mapping||{},pc=l.price_candidates||[],n=Number(l.quantity),base=Number(l.base_minor),fund=Number(l.funding_minor);
  add("MAPPING:"+l.line_id,"products",l.sku,m.sku,m.active===true&&m.sku===l.sku&&m.vendor_id===p.vendor_id&&m.country_code===p.country_code&&ctx.asOf>=m.valid_from&&ctx.asOf<=m.valid_to,"Active in-scope VPN/SKU mapping");
  if(l.effective_mapping_count!=null)add("MAPPING_UNIQUE:"+l.line_id,"products",1,Number(l.effective_mapping_count),Number(l.effective_mapping_count)===1,"Exactly one active effective mapping for vendor, country and part");
  add("QUANTITY:"+l.line_id,"products","positive integer",n,Number.isSafeInteger(n)&&n>0,"Authorized quantity");
  add("BASE_PRICE:"+l.line_id,"pricing",base,pc.length===1?Number(pc[0].base_minor):pc.length,pc.length===1&&validMinor(l.base_minor)&&validMinor(pc[0].base_minor)&&Number(pc[0].base_minor)===base,"Independent effective price");
  const field=cfg.pricing_source,sl=sourceLines.find(x=>x.line_id===l.line_id),dl=docLines.find(x=>x.line_id===l.line_id),value=field?l.source_values_minor?.[field]:fund;
  add("FUNDING:"+l.line_id,"pricing",value,fund,validMinor(l.funding_minor)&&Number.isSafeInteger(n*fund)&&value===fund&&(!field||(sl?.source_values_minor?.[field]===value&&dl?.source_values_minor?.[field]===value)),"Configured source column; minor-unit arithmetic");
 }
 if(["APPROVE_SOCOP","AMEND_CREATE_ACOP"].includes(policy.route))add("PRICING_SOURCE_CONFIG","pricing","explicit approved column",cfg.pricing_source,supplied(cfg.pricing_source),"Amendment pricing source must be configured; never infer competing column");
 const qty=authorized.reduce((s,l)=>s+Number(l.quantity),0),total=authorized.reduce((s,l)=>s+Number(l.quantity)*Number(l.funding_minor),0);
 add("CONTROL_TOTAL","pricing","safe integer total",total,Number.isSafeInteger(total)&&Number.isSafeInteger(qty)&&authorized.length>0,"Exact authorized control totals");
 add("CAP","products",Number(br.consumed_quantity)+Number(br.reserved_quantity),qty,Number.isSafeInteger(qty)&&qty>=Number(br.consumed_quantity)+Number(br.reserved_quantity),"Preserve consumed and reserved entitlement");
 add("VALIDITY","validity",[a.valid_from,a.valid_to],ctx.asOf,isDate(ctx.asOf)&&isDate(a.valid_from)&&isDate(a.valid_to)&&ctx.asOf>=a.valid_from&&ctx.asOf<=a.valid_to&&(!policy.effective_from||ctx.asOf>=policy.effective_from)&&(!policy.effective_to||ctx.asOf<=policy.effective_to),"Within authorization and policy dates");
 if(cfg.expiry_days!==undefined||cfg.expiry_required===true){
  const ok=isDate(ctx.asOf)&&Number.isSafeInteger(cfg.expiry_days)&&cfg.expiry_days>=0&&cfg.expiry_days<=365&&typeof cfg.weekend_forward==="boolean";
  if(!ok)add("EXPIRY_RULE","validity","explicit valid date policy",cfg.expiry_days,false,"Unresolved date policy","UNRESOLVED","REVIEW");
  else{
   const t=new Date(ctx.asOf+"T00:00:00Z");t.setUTCDate(t.getUTCDate()+cfg.expiry_days);
   if(cfg.weekend_forward===true&&t.getUTCDay()===6)t.setUTCDate(t.getUTCDate()+2);else if(cfg.weekend_forward===true&&t.getUTCDay()===0)t.setUTCDate(t.getUTCDate()+1);
   patch.end_date=t.toISOString().slice(0,10);
   add("EXPIRY_RULE","validity",patch.end_date,rr.end_date,patch.end_date<=a.valid_to,"Configured local-date correction must not exceed approval validity","CONDITIONAL");
  }
 }else na("EXPIRY_RULE","validity");
 let tat=null;
 if(cfg.tat_minutes!==undefined){
  const start=Date.parse(r.received_at),end=Date.parse(input.processingAt),limit=cfg.tat_minutes;
  const ok=Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&Number.isSafeInteger(limit)&&limit>0;
  tat={status:!ok?"CLOCK_REVIEW":end-start>limit*60000?"LATE":"WITHIN_TAT",limitMinutes:limit,elapsedMinutes:ok?(end-start)/60000:null,receivedAt:r.received_at??null,assessedAt:input.processingAt??null,advisory:true};
  add("TAT_CLOCK","validity","valid chronological timestamps",tat.assessedAt,ok,"TAT clock check; lateness is an operational advisory, never a waiver of commercial validation","CONDITIONAL");
 }
 if(cfg.combinability_if_applies){add("APPLIES_COP","execution","known boolean",rr.applies_cop,typeof rr.applies_cop==="boolean","Conditional applicability");if(rr.applies_cop===true)patch.combinability=cfg.combinability_if_applies;}else na("APPLIES_COP","execution");
 add("START_STATE","execution",policy.entry_queue,r.queue,policy.entry_queue===r.queue&&r.state==="PENDING_VALIDATION"&&r.commercial_revision===b.current_revision,"Registered route and current revision");
 const routes={SO_COP_SUBMIT:["SUBMIT_REQUEST"],APPROVE_SOCOP:["APPROVE_AMENDMENT"],AMEND_CREATE_ACOP:["AMEND_AND_CREATE_CHILD","APPROVE_PRELOAD","UPLOAD"],APPROVE_UPLOAD:["APPROVE_PRELOAD","UPLOAD"]};
 if(routes[policy.route])actions.push(...routes[policy.route]);else add("ROUTE","execution","supported route",policy.route,false,"Unresolved route");
 if(policy.route==="AMEND_CREATE_ACOP"){
  add("CHILD_CONFIG","execution","complete configuration",cfg.cop_config,!!cfg.cop_config?.type&&!!cfg.cop_config?.scope&&!!cfg.cop_config?.combinability&&typeof cfg.cop_config?.priority==="boolean"&&cfg.cop_config?.final_load_required===true,"Explicit child policy");
  add("CHILD_PRELOAD_APPROVAL","execution",true,cfg.cop_config?.auto_approve_preload,cfg.cop_config?.auto_approve_preload===true,"Current atomic demo route requires configured child preload approval; disabled or unknown policy remains held","CONDITIONAL",cfg.cop_config?.auto_approve_preload===true?"PASS":"REVIEW");
 }
 if(policy.route==="APPROVE_UPLOAD"){add("AUTO_BID","execution",true,br.auto_bid,br.auto_bid===true,"Registered AutoBid required");add("PROMOTION","execution",1,ctx.promotions.length,ctx.promotions.length===1,"Existing promotion, not a new bid");if(Number.isFinite(cfg.warning_percent)){const warnings=authorized.filter(l=>Number(l.base_minor)>0&&Number(l.funding_minor)*100>Number(l.base_minor)*cfg.warning_percent);if(warnings.length)add("HIGH_DISCOUNT","pricing","acknowledged",input.warningAcknowledged===true,input.warningAcknowledged===true,"Configured discount warning","CONDITIONAL",input.warningAcknowledged===true?"PASS":"WARNING");}else add("WARNING_POLICY","pricing","configured",null,false,"Unknown warning rule","UNRESOLVED","REVIEW");}
 if(policy.route==="APPROVE_UPLOAD")add("UPLOAD_THRESHOLD","execution","configured positive integer",cfg.background_line_limit,Number.isSafeInteger(cfg.background_line_limit)&&cfg.background_line_limit>0,"Explicit background mode threshold");
 const uploadMode=policy.route==="APPROVE_UPLOAD"&&Number.isInteger(cfg.background_line_limit)?(authorized.length>cfg.background_line_limit?"BACKGROUND":"FOREGROUND"):null;
 const ready=checks.every(x=>["PASS","NA"].includes(x.result));
 return {ready,route:policy.route,policyRevision:policy.revision,checks,patch,actions:ready?actions:[],control:{lineCount:authorized.length,quantity:qty,fundingMinor:total,currency:p.currency,uploadMode,tat},requestRevision:r.current_revision,commercialRevision:b.current_revision};
}
module.exports={validateCommercial};
