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
