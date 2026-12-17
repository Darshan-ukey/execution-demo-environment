"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const vr=require("../core/bo-vendor-response");
const claim={currency:"GBP"};
const line=(id,q,unit,paid=0)=>({claimLineId:id,invoice:"INV-"+id,vpn:"VPN-"+id,unitMinor:unit,claimQuantity:q,claimMinor:q*unit,respondedQuantity:paid,respondedMinor:paid*unit,outstandingQuantity:q-paid,outstandingMinor:(q-paid)*unit,pending:false});
const total=p=>p.credits.reduce((s,k)=>s+k.amountMinor,0);

test("VR plans stay within the submitted claim's outstanding balance across seeds",()=>{
 const lines=[line("L1",3,1500),line("L2",5,700,1)];
 const outstanding=3*1500+4*700;
 for(let i=0;i<64;i++){
  const seed="seed-"+i;
  const full=vr.planResponse({scenario:"FULL_CREDIT",seed,claim,lines});assert.equal(total(full),outstanding);assert.equal(full.kind,"NORMAL");
  const part=vr.planResponse({scenario:"PARTIAL_CREDIT",seed,claim,lines});const t=total(part);
  assert.ok(t>0&&t<outstanding,"partial strictly between zero and outstanding");
  for(const l of part.credits[0].lines)assert.equal(l.paidMinor,l.paidQuantity*lines.find(x=>x.claimLineId===l.claimLineId).unitMinor,"unit aligned");
  assert.equal(part.credits[0].lines.length,2,"every claim line reported so the match is not left waiting");
  const split=vr.planResponse({scenario:"SPLIT_CREDIT",seed,claim,lines});assert.equal(split.credits.length,2);assert.equal(total(split),outstanding);
  assert.deepEqual(vr.planResponse({scenario:"SPLIT_CREDIT",seed,claim,lines}),split,"same seed, same plan");
 }
});

test("VR exception inputs are labelled and kept apart from normal responses",()=>{
 const lines=[line("L1",2,1000)];
 const over=vr.planResponse({scenario:"OVERPAYMENT",seed:"s",claim,lines});
 assert.equal(over.kind,"EXCEPTION_INPUT");assert.ok(total(over)>2000);assert.deepEqual(over.exceptions,["PAID_ABOVE_CLAIMED_QUANTITY"]);
 const wrong=vr.planResponse({scenario:"WRONG_REFERENCE",seed:"s",claim,lines});
 assert.equal(wrong.kind,"EXCEPTION_INPUT");assert.notEqual(wrong.credits[0].lines[0].invoice,"INV-L1");
 for(const s of vr.NORMAL)assert.equal(vr.kindOf(s),"NORMAL");
});

test("VR refuses plans that cannot be honest",()=>{
 assert.throws(()=>vr.planResponse({scenario:"PARTIAL_CREDIT",seed:"s",claim,lines:[line("L1",1,1000)]}),/VR_PARTIAL_NEEDS_TWO_OUTSTANDING_UNITS/);
 assert.throws(()=>vr.planResponse({scenario:"FULL_CREDIT",seed:"s",claim,lines:[line("L1",2,1000,2)]}),/VR_NOTHING_OUTSTANDING/);
 assert.throws(()=>vr.planResponse({scenario:"FULL_CREDIT",seed:"s",claim,lines:[{...line("L1",2,1000,1),pending:true}]}),/VR_PENDING_RESPONSE_EXISTS/);
 assert.throws(()=>vr.planResponse({scenario:"RECOVERY_ACCEPT",seed:"s",claim,lines:[line("L1",2,1000)]}),/VR_OPEN_RECOVERY_REQUIRED/);
 assert.throws(()=>vr.planResponse({scenario:"RECOVERY_ACCEPT",seed:"s",claim,lines:[line("L1",2,1000)],recovery:{recoveryId:"R",kind:"DISPUTE",amountMinor:1500,scopeDigest:"a".repeat(64),lines:[{claimLineId:"L1",amountMinor:1500}]}}),/VR_RECOVERY_LINE_NOT_UNIT_ALIGNED/);
 assert.throws(()=>vr.planResponse({scenario:"FINAL_REMITTANCE",seed:"s",claim,lines:[line("L1",2,1000)]}),/VR_FINAL_REMITTANCE_SCOPE_REQUIRED/);
 assert.throws(()=>vr.planResponse({scenario:"MADE_UP",seed:"s",claim,lines:[]}),/VR_SCENARIO_UNKNOWN/);
 const rej=vr.planResponse({scenario:"VENDOR_REJECTION",seed:"s",claim,lines:[line("L1",2,1000)]});assert.equal(rej.credits.length,0);assert.equal(rej.decision.decision,"REJECTED");
});
