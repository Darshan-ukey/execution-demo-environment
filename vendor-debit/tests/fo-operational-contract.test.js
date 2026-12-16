"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {loadContext,CONTEXT_SQL}=require("../core/fo-operational-reference");
const {validateCommercial}=require("../core/fo-operational-validation");

function sample(){
 const ctx={asOf:"2026-12-18",policy:{revision:1,status:"APPROVED_DEMO",route:"SO_COP_SUBMIT",entry_queue:"SO_COP",config:{fictional_config:true,eu_rule:"BLANK"}},request:{request_id:"REQ",programme_id:"P",commercial_id:"B",reseller_id:"R",queue:"SO_COP",state:"PENDING_VALIDATION",current_revision:1,commercial_revision:1,end_user_id:null},request_revision:{eu_number:null},programme:{programme_id:"P",vendor_id:"V",country_code:"GB",active:true,currency:"GBP"},authorization:{approval_ref:"A",revision:1,programme_id:"P",commercial_id:"B",reseller_id:"R",currency:"GBP",valid_from:"2026-12-01",valid_to:"2027-01-31",status:"APPROVED"},commercial:{commercial_id:"B",current_revision:1},commercial_revision:{consumed_quantity:0,reserved_quantity:0},reseller:{active:true},entitlements:[{programme_id:"P",reseller_id:"R"}],authorization_lines:[{line_id:"L1",vpn:"V1",sku:"S1",quantity:2,base_minor:10000,funding_minor:1000,currency:"GBP",mapping:{active:true,sku:"S1",vendor_id:"V",country_code:"GB",valid_from:"2026-12-01",valid_to:"2027-01-31"},price_candidates:[{base_minor:10000}]}],promotions:[]};
 const facts={...ctx.authorization,approval_revision:1,vendor_id:"V",country_code:"GB",request_id:"REQ",lines:[{line_id:"L1",vpn:"V1",quantity:2,base_minor:10000,funding_minor:1000,currency:"GBP"}]};
 ctx.request.order_id="ORDER";ctx.sales_order={order_id:"ORDER",commercial_id:"B",commercial_revision:1,reseller_id:"R"};
 ctx.authorization_lines[0].mapping_id="MAP1";ctx.order_lines=structuredClone(ctx.authorization_lines);ctx.request_lines=structuredClone(ctx.authorization_lines);facts.order_id="ORDER";
 return {ctx,input:{email:structuredClone(facts),document:structuredClone(facts),authorizedSender:true,documentContentRead:true}};
}
test("valid independent reference resolves using parameterized query",async()=>{
 const {ctx}=sample(),args={workspace:"W",requestRef:"REQ",approvalRef:"A",approvalRevision:1,asOf:"2026-12-18"};
 const db={query:async(sql,params)=>{assert.equal(sql,CONTEXT_SQL);assert.deepEqual(params,["W","REQ","A",1,"2026-12-18"]);return {rows:[ctx]};}};
 assert.equal((await loadContext(db,args)).source,"FICTIONAL_OPERATIONAL_DATABASE");
});
test("unknown reference and unrelated approval fail closed",async()=>{
 const {ctx}=sample(),args={workspace:"W",requestRef:"REQ",approvalRef:"A",approvalRevision:1,asOf:"2026-12-18"};
 await assert.rejects(loadContext({query:async()=>({rows:[]})},args),/NOT_FOUND/);
 ctx.authorization.commercial_id="OTHER";
 await assert.rejects(loadContext({query:async()=>({rows:[ctx]})},args),/SCOPE_MISMATCH/);
});
test("valid commercial check returns action and exact total",()=>{
 const {ctx,input}=sample();const result=validateCommercial(ctx,input);
 assert.equal(result.ready,true);assert.deepEqual(result.actions,["SUBMIT_REQUEST"]);assert.equal(result.control.fundingMinor,2000);
});
for(const [name,mutate] of [
 ["draft policy",c=>{c.ctx.policy.status="DRAFT";}],
 ["missing document",c=>{c.input.documentContentRead=false;}],
 ["wrong funding",c=>{c.input.email.lines[0].funding_minor=2000;}],
 ["prohibited end user",c=>{c.ctx.request_revision.eu_number="UNEXPECTED";}],
 ["stale revision",c=>{c.ctx.request.commercial_revision=2;}],
 ["duplicate lines",c=>{c.input.email.lines.push(c.input.email.lines[0]);}],
 ["expired authorization",c=>{c.ctx.asOf="2027-02-01";}],
 ["wrong customer",c=>{c.input.document.reseller_id="OTHER";}],
 ["missing product price",c=>{c.ctx.authorization_lines[0].price_candidates=[];}],
 ["unknown EU applicability",c=>{c.ctx.policy.config.eu_rule="UNKNOWN";}]
])test("blocks "+name,()=>{const c=sample();mutate(c);const result=validateCommercial(c.ctx,c.input);assert.equal(result.ready,false);assert.deepEqual(result.actions,[]);});

test("blocks inconsistent existing order lines",()=>{const {ctx,input}=sample();ctx.order_lines[0].quantity=1;assert.equal(validateCommercial(ctx,input).ready,false);});
test("blocks missing operational request line",()=>{const {ctx,input}=sample();ctx.request_lines=[];assert.equal(validateCommercial(ctx,input).ready,false);});

const {localDate}=require("../core/fo-operational-clock");
const outcome=(c,id)=>validateCommercial(c.ctx,c.input).checks.find(x=>x.id===id)?.result;
test("document identity and latest approval are independently verified",()=>{
 const c=sample();c.ctx.latest_approval_revision=2;
 assert.equal(outcome(c,"LATEST_APPROVAL_REVISION"),"FAIL");
 c.ctx.latest_approval_revision=1;
 c.input.document.request_id="WRONG";c.input.document.vendor_id="OTHER";c.input.document.country_code="XX";
 for(const id of ["DOCUMENT_REQUEST_REF","DOCUMENT_VENDOR","DOCUMENT_COUNTRY"])assert.equal(outcome(c,id),"FAIL");
});
test("ambiguous effective product mapping holds even if selected mapping itself matches",()=>{
 const c=sample();c.ctx.authorization_lines[0].effective_mapping_count=2;
 assert.equal(outcome(c,"MAPPING_UNIQUE:L1"),"FAIL");assert.equal(validateCommercial(c.ctx,c.input).ready,false);
});
test("null amount cannot be treated as a valid zero",()=>{
 const c=sample();c.ctx.authorization_lines[0].funding_minor=null;c.input.email.lines[0].funding_minor=0;c.input.document.lines[0].funding_minor=0;
 assert.equal(outcome(c,"FUNDING:L1"),"FAIL");
});
test("blank-only route does not accept a conflicting source end-user number",()=>{
 const c=sample();c.input.document.end_user_number="EU-OTHER";assert.equal(outcome(c,"EU_SOURCE_BLANK"),"FAIL");
});
function amendment(){
 const c=sample(),{ctx,input}=c;ctx.policy.route="AMEND_CREATE_ACOP";ctx.policy.entry_queue="BID";ctx.request.queue="BID";
 Object.assign(ctx.policy.config,{eu_rule:"MANDATORY",check_eu_name:true,pricing_source:"Configured amount",cop_config:{type:"TEST",scope:"FULL",combinability:"STANDARD",priority:false,final_load_required:true,auto_approve_preload:true}});
 ctx.request.end_user_id="EU";ctx.request_revision.eu_number="EU";ctx.request_revision.end_user_name="Example End Customer";ctx.end_user={name:"Example End Customer",active:true};ctx.authorization.end_user_id="EU";
 ctx.authorization_lines[0].source_values_minor={"Configured amount":1000,"Other amount":2000};
 for(const s of [input.email,input.document]){s.end_user_number="EU";s.end_user_name="Example End Customer";s.lines[0].source_values_minor={"Configured amount":1000,"Other amount":2000};}
 return c;
}
test("mandatory end user in both sources and independent current request",()=>{
 const c=amendment();assert.equal(validateCommercial(c.ctx,c.input).ready,true);
 delete c.input.document.end_user_number;assert.equal(outcome(c,"EU_DOCUMENT_NUMBER"),"FAIL");
 c.input.document.end_user_number="EU";c.input.email.end_user_number="OTHER";assert.equal(outcome(c,"EU_EMAIL_NUMBER"),"FAIL");
 c.input.email.end_user_number="EU";c.ctx.authorization.end_user_id="OTHER";assert.equal(outcome(c,"EU_REQUIRED"),"FAIL");
});
test("amendment pricing must select explicitly configured source column",()=>{
 const c=amendment();delete c.ctx.policy.config.pricing_source;assert.equal(outcome(c,"PRICING_SOURCE_CONFIG"),"FAIL");
 c.ctx.policy.config.pricing_source="Other amount";assert.equal(outcome(c,"FUNDING:L1"),"FAIL");
});
test("preload source must reference the existing pending promotion and mandatory customer",()=>{
 const c=amendment(),{ctx,input}=c;ctx.policy.route="APPROVE_UPLOAD";ctx.policy.entry_queue="PRELOAD";ctx.request.queue="PRELOAD";
 delete ctx.policy.config.pricing_source;Object.assign(ctx.policy.config,{warning_percent:50,background_line_limit:100});
 ctx.commercial_revision.auto_bid=true;ctx.promotions=[{promotion_id:"PROMO",state:"EXISTING_NOT_FINAL_LOADED",lines:ctx.authorization_lines}];ctx.request_lines=ctx.authorization_lines;
 input.email.promotion_id="PROMO";input.document.promotion_id="PROMO";
 assert.equal(validateCommercial(ctx,input).ready,true);
 input.email.promotion_id="WRONG";assert.equal(outcome(c,"PROMOTION_REF"),"FAIL");
 input.email.promotion_id="PROMO";ctx.promotions[0].state="LOADED";assert.equal(outcome(c,"PROMOTION_REF"),"FAIL");
});
test("expiry policy requires explicit configuration and uses calendar dates",()=>{
 const c=sample();Object.assign(c.ctx.policy.config,{expiry_required:true,expiry_days:2,weekend_forward:true});
 c.ctx.asOf="2026-12-16";assert.equal(validateCommercial(c.ctx,c.input).patch.end_date,"2026-12-18");
 c.ctx.asOf="2026-12-18";assert.equal(validateCommercial(c.ctx,c.input).patch.end_date,"2026-12-21");
 delete c.ctx.policy.config.expiry_days;assert.equal(outcome(c,"EXPIRY_RULE"),"REVIEW");
});
test("local calendar rollover is not UTC rollover",()=>{
 assert.equal(localDate("2026-12-18T23:30:00Z","Europe/Paris"),"2026-12-19");
 assert.equal(localDate("2026-12-18T23:30:00Z","Europe/London"),"2026-12-18");
 assert.throws(()=>localDate("not-a-date","Europe/Paris"),/CLOCK_INVALID/);
});
test("TAT 59/60/61 minute boundary is explicit; lateness does not waive failed checks",()=>{
 const c=sample();c.ctx.policy.config.tat_minutes=60;c.ctx.request.received_at="2026-12-18T09:00:00Z";
 for(const [minute,expected] of [[59,"WITHIN_TAT"],[60,"WITHIN_TAT"],[61,"LATE"]]){
  c.input.processingAt=new Date(Date.parse(c.ctx.request.received_at)+minute*60000).toISOString();
  const v=validateCommercial(c.ctx,c.input);assert.equal(v.control.tat.status,expected);assert.equal(v.ready,true);
 }
 c.input.email.reseller_id="WRONG";assert.equal(validateCommercial(c.ctx,c.input).ready,false);
 c.input.processingAt="invalid";assert.equal(outcome(c,"TAT_CLOCK"),"FAIL");
});

test("T02/03/06: wrong queue holds, copy mapping requires active customer, name-only never copies",()=>{
 const c=sample();c.ctx.request.queue="BID";assert.equal(outcome(c,"START_STATE"),"FAIL");c.ctx.request.queue="SO_COP";
 const {ctx,input}=c;ctx.policy.config.eu_rule="COPY_MAP";ctx.policy.config.check_eu_name=true;
 ctx.request.end_user_id="EU";ctx.authorization.end_user_id="EU";ctx.end_user={name:"End Customer",active:true};
 ctx.request_revision.cop_end_user_source_number="EU";ctx.request_revision.eu_number="OLD";ctx.sales_order.end_user_id="EU";ctx.sales_order_end_user={end_user_id:"EU",name:"End Customer",active:true};
 input.email.end_user_name="End Customer";input.document.end_user_name="End Customer";
 let result=validateCommercial(ctx,input);assert.equal(result.ready,true);assert.equal(result.patch.eu_number,"EU");
 ctx.end_user.active=false;assert.equal(outcome(c,"EU_COPY_TARGET"),"FAIL");ctx.end_user.active=true;
 ctx.request_revision.cop_end_user_source_number="OTHER";assert.equal(outcome(c,"EU_SOURCE_NUMBER"),"FAIL");
 ctx.policy.config.eu_rule="NAME_ONLY";ctx.request_revision.end_user_name="End Customer";
 result=validateCommercial(ctx,input);assert.equal(result.ready,true);assert.equal("eu_number" in result.patch,false);
 input.document.end_user_name="Mismatch";assert.equal(outcome(c,"EU_NAME"),"FAIL");
});
test("T10/12/15: country-specific bundle, kit and combinability checks are conditional",()=>{
 const c=sample();const {ctx,input}=c;Object.assign(ctx.policy.config,{require_bundle_blank:true,require_kit_blank:true,combinability_if_applies:"Configured scope"});
 ctx.request_revision.applies_cop=true;assert.equal(validateCommercial(ctx,input).patch.combinability,"Configured scope");
 ctx.request_revision.applies_cop=false;assert.equal("combinability" in validateCommercial(ctx,input).patch,false);
 ctx.request_revision.applies_cop=null;assert.equal(outcome(c,"APPLIES_COP"),"FAIL");
 ctx.request_revision.applies_cop=true;ctx.request_revision.bundle_flag="Y";assert.equal(outcome(c,"BUNDLE_BLANK"),"FAIL");
 ctx.request_revision.bundle_flag=null;ctx.request_revision.kit_sku="OTHER";assert.equal(outcome(c,"KIT_BLANK"),"FAIL");
 delete ctx.policy.config.require_bundle_blank;delete ctx.policy.config.require_kit_blank;delete ctx.policy.config.combinability_if_applies;
 assert.equal(outcome(c,"KIT_BLANK"),"NA");assert.equal(outcome(c,"APPLIES_COP"),"NA");assert.equal(validateCommercial(ctx,input).ready,true);
});
test("T21/22/32: distributor and mapping must exist; disabled child approval holds",()=>{
 const c=amendment();c.ctx.policy.config.check_distributor=true;
 assert.equal(outcome(c,"DISTRIBUTOR_REGISTERED"),"FAIL");
 c.ctx.authorization.distributor_id="DIST";c.ctx.distributor={distributor_id:"DIST"};c.input.email.distributor_id="DIST";c.input.document.distributor_id="DIST";
 assert.equal(validateCommercial(c.ctx,c.input).ready,true);
 c.input.document.distributor_id="OTHER";assert.equal(outcome(c,"DISTRIBUTOR_DOCUMENT"),"FAIL");c.input.document.distributor_id="DIST";
 c.ctx.authorization_lines[0].mapping.active=false;assert.equal(outcome(c,"MAPPING:L1"),"FAIL");c.ctx.authorization_lines[0].mapping.active=true;
 c.ctx.policy.config.cop_config.auto_approve_preload=false;assert.equal(outcome(c,"CHILD_PRELOAD_APPROVAL"),"REVIEW");
 assert.deepEqual(validateCommercial(c.ctx,c.input).actions,[]);
});
test("T22: absent zero-valued source amounts and currency do not pass through coercion",()=>{
 const c=sample(),l=c.ctx.authorization_lines[0];l.funding_minor=0;
 for(const ls of [c.ctx.order_lines,c.ctx.request_lines])ls[0].funding_minor=0;
 c.input.email.lines[0].funding_minor=null;c.input.document.lines[0].funding_minor=0;
 assert.equal(outcome(c,"EMAIL_LINES"),"FAIL");
 c.input.email.lines[0].funding_minor=0;delete c.input.email.lines[0].currency;
 assert.equal(outcome(c,"EMAIL_LINES"),"FAIL");
});
function preloadFixture(n=1,funding=5000){
 const c=amendment(),{ctx,input}=c;ctx.policy.route="APPROVE_UPLOAD";ctx.policy.entry_queue="PRELOAD";ctx.request.queue="PRELOAD";
 delete ctx.policy.config.pricing_source;Object.assign(ctx.policy.config,{warning_percent:50,background_line_limit:100});
 ctx.commercial_revision.auto_bid=true;ctx.authorization_lines=Array.from({length:n},(_,i)=>({...structuredClone(ctx.authorization_lines[0]),line_id:"L"+(i+1),vpn:"V"+(i+1),funding_minor:funding}));
 ctx.request_lines=structuredClone(ctx.authorization_lines);
 ctx.promotions=[{promotion_id:"PROMO",state:"EXISTING_NOT_FINAL_LOADED",lines:structuredClone(ctx.authorization_lines)}];
 for(const s of [input.email,input.document]){s.promotion_id="PROMO";s.lines=ctx.authorization_lines.map(l=>({line_id:l.line_id,vpn:l.vpn,quantity:l.quantity,base_minor:l.base_minor,funding_minor:l.funding_minor,currency:l.currency}));}
 return c;
}
test("T35/36: unknown AutoBid holds, discount threshold exact, acknowledgement cannot waive other failure",()=>{
 const c=preloadFixture(1,5000);assert.equal(validateCommercial(c.ctx,c.input).ready,true);
 c.ctx.commercial_revision.auto_bid=null;assert.equal(outcome(c,"AUTO_BID"),"FAIL");
 const hi=preloadFixture(1,5500);assert.equal(outcome(hi,"HIGH_DISCOUNT"),"WARNING");
 hi.input.warningAcknowledged=true;assert.equal(validateCommercial(hi.ctx,hi.input).ready,true);
 hi.input.document.reseller_id="WRONG";assert.equal(validateCommercial(hi.ctx,hi.input).ready,false);
});
test("T37: configured line-count boundaries 99/100 foreground, 101 background",()=>{
 for(const [n,mode] of [[99,"FOREGROUND"],[100,"FOREGROUND"],[101,"BACKGROUND"]]){
  const c=preloadFixture(n,1000),r=validateCommercial(c.ctx,c.input);
  assert.equal(r.ready,true);assert.equal(r.control.lineCount,n);assert.equal(r.control.uploadMode,mode);
 }
});

test("T06 independent order customer mismatch blocks otherwise valid name-only request",()=>{
 const c=sample(),{ctx,input}=c;ctx.policy.config.eu_rule="NAME_ONLY";ctx.policy.config.check_eu_name=true;ctx.request.end_user_id="EU";ctx.end_user={name:"Customer",active:true};ctx.request_revision.end_user_name="Customer";ctx.sales_order.end_user_id="EU";ctx.sales_order_end_user={end_user_id:"EU",name:"Customer",active:true};input.email.end_user_name="Customer";input.document.end_user_name="Customer";assert.equal(validateCommercial(ctx,input).ready,true);ctx.sales_order_end_user.name="Wrong";assert.equal(outcome(c,"ORDER_CUSTOMER"),"FAIL");ctx.sales_order_end_user.name="Customer";ctx.sales_order.end_user_id="OTHER";assert.equal(outcome(c,"ORDER_CUSTOMER"),"FAIL");
});

test("Final catalogue T02/T39: every registered route rejects an incorrect queue, unknown state or country",()=>{
 const cases=[sample(),amendment(),amendment(),preloadFixture(1,1000)];
 cases[1].ctx.policy.route="APPROVE_SOCOP";
 for(const base of cases){
  assert.equal(validateCommercial(base.ctx,base.input).ready,true);
  for(const [id,mutate] of [
   ["START_STATE",x=>x.ctx.request.queue="REFERENCE"],
   ["START_STATE",x=>x.ctx.request.state="UNKNOWN"],
   ["COUNTRY",x=>x.input.email.country_code="XX"],
   ["DOCUMENT_COUNTRY",x=>x.input.document.country_code="XX"],
   ["EMAIL_programme_id",x=>x.input.email.programme_id="OTHER"]
  ]){
   const c=structuredClone(base);mutate(c);
   const r=validateCommercial(c.ctx,c.input);assert.equal(r.ready,false);assert.deepEqual(r.actions,[]);assert.equal(r.checks.find(x=>x.id===id).result,"FAIL");
  }
 }
});
test("Final catalogue T16/T27/T28/T31/T34: individual missing or mismatched facts hold",()=>{
 const cases=[
  [amendment(),"DOCUMENT_valid_from",x=>x.input.document.valid_from="2026-12-02"],
  [amendment(),"DOCUMENT_valid_to",x=>x.input.document.valid_to="2027-01-30"],
  [amendment(),"EMAIL_reseller_id",x=>x.input.email.reseller_id="OTHER"],
  [amendment(),"DOCUMENT_reseller_id",x=>x.input.document.reseller_id="OTHER"],
  [amendment(),"EU_REQUIRED",x=>x.ctx.request.end_user_id="OTHER"],
  [amendment(),"EMAIL_LINES",x=>x.input.email.lines.pop()],
  [amendment(),"PDF_LINES",x=>x.input.document.lines.push(structuredClone(x.input.document.lines[0]))],
  [preloadFixture(1,1000),"DOCUMENT_reseller_id",x=>x.input.document.reseller_id="OTHER"]
 ];
 for(const [c,id,mutate] of cases){
  assert.equal(validateCommercial(c.ctx,c.input).ready,true);mutate(c);
  const r=validateCommercial(c.ctx,c.input);assert.equal(r.ready,false);assert.deepEqual(r.actions,[]);assert.equal(r.checks.find(x=>x.id===id).result,"FAIL");
 }
 const late=sample();late.ctx.policy.config.tat_minutes=60;late.ctx.request.received_at="2026-12-18T09:00:00Z";late.input.processingAt="2026-12-18T10:01:00Z";
 assert.equal(validateCommercial(late.ctx,late.input).control.tat.status,"LATE");late.input.document.reseller_id="OTHER";
 const r=validateCommercial(late.ctx,late.input);assert.equal(r.control.tat.status,"LATE");assert.equal(r.ready,false);assert.deepEqual(r.actions,[]);
});
