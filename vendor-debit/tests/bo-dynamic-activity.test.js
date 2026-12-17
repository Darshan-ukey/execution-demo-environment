"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),{generateRecipe}=require("../core/bo-commercial-activity");
function fixture(){
 const dates={valid_from:"2026-12-01",valid_to:"2027-01-31"};
 return {workspace:"test",transaction:{action_id:"a"},request:{request_id:"new",reseller_id:"r",end_user_id:null},programme:{programme_id:"p",vendor_id:"v",country_code:"GB",currency:"GBP"},entity:{entity_id:"e"},policy:{config:{commercial_activity_dynamic:{enabled:true,revision:1},bo_claim_policy:{enabled:true,origin:"BACK_OFFICE",claimType:"DEBIT",reportingRequired:true}}},revision:{...dates,cap_quantity:100,consumed_quantity:35,reserved_quantity:10},authorization:dates,targetRevision:{end_date:"2027-01-15"},priorQuantity:40,lines:[{line_id:"A",quantity:70,prior_quantity:25,currency:"GBP",funding_minor:2000,product_active:true,mapping_count:1,mapping:{...dates,active:true,vendor_id:"v",country_code:"GB",vpn:"VPN-A"}},{line_id:"B",quantity:30,prior_quantity:15,currency:"GBP",funding_minor:1000,product_active:true,mapping_count:1,mapping:{...dates,active:true,vendor_id:"v",country_code:"GB",vpn:"VPN-B"}},{line_id:"C",quantity:50,prior_quantity:0,currency:"GBP",funding_minor:1000,product_active:false,mapping_count:1,mapping:{...dates,active:true,vendor_id:"v",country_code:"GB",vpn:"VPN-C"}}]};
}
const opts=n=>({seed:n.toString(16).padStart(32,"0"),today:"2026-12-17"});
test("dynamic commercial inputs vary by seed and preserve remaining programme and line entitlement",()=>{
 const c=fixture(),results=new Set();
 for(let n=1;n<=64;n++){
  const p=generateRecipe(c,opts(n));assert.deepEqual(generateRecipe(c,opts(n)),p);
  assert.equal(p.date,"2026-12-17");assert.equal(p.requestRef,"new");assert.equal(p.currency,"GBP");
  assert.ok(p.lines.every(l=>["A","B"].includes(l.lineId)&&l.quantity>0&&l.quantity<=(l.lineId==="A"?45:15)&&l.returnQuantity>=0&&l.returnQuantity<l.quantity&&l.reported&&l.ediRef));
  assert.ok(p.lines.reduce((s,l)=>s+l.quantity,0)<=50);
  results.add(JSON.stringify(p.lines.map(l=>[l.lineId,l.quantity,l.returnQuantity])));
 }
 assert.ok(results.size>10);
});
test("dynamic commercial simulation holds exhausted, expired, missing policy and ineligible product contexts",()=>{
 const c=fixture();c.revision.consumed_quantity=90;assert.throws(()=>generateRecipe(c,opts(1)),/ACTIVITY_NO_REMAINING_ENTITLEMENT/);
 const e=fixture();assert.throws(()=>generateRecipe(e,{...opts(1),today:"2027-01-16"}),/ACTIVITY_OUTSIDE_VALIDITY/);
 const p=fixture();delete p.policy.config.commercial_activity_dynamic;assert.throws(()=>generateRecipe(p,opts(1)),/ACTIVITY_DYNAMIC_POLICY_NOT_REGISTERED/);
 const l=fixture();l.lines.forEach(x=>x.product_active=false);assert.throws(()=>generateRecipe(l,opts(1)),/ACTIVITY_NO_ELIGIBLE_LINES/);
});
