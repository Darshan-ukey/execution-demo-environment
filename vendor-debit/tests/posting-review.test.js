"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {postingPacket,approvalReason,tokenEquals}=require("../core/posting-review");
function sample(){
 const money={claimMinor:12000,acceptedMinor:12000,openMinor:0,currency:"USD"};
 return {synthetic:true,states:{ap:"HANDED_OVER"},money,apPacket:{synthetic:true,caseId:"S1-DOC",claimMinor:12000,currency:"USD",postingStatus:"NOT_POSTED",agreement:"A-1",ruleId:"R1",events:[{type:"VALIDATE"}]}};
}
test("prepared synthetic packet is deterministic and revision bound",()=>{
 const p=postingPacket("S1-DOC",2,sample());
 assert.equal(p.acceptedMinor,12000);assert.equal(p.postingTarget,"SYNTHETIC_MOCK_ERP_ONLY");
 assert.equal(p.digest,postingPacket("S1-DOC",2,sample()).digest);
 assert.notEqual(p.digest,postingPacket("S1-DOC",3,sample()).digest);
});
test("no posting on unprepared, mismatched or invalid financial evidence",()=>{
 const cases=[()=>{const s=sample();delete s.apPacket;return s;},()=>{const s=sample();s.money.openMinor=1;return s;},()=>{const s=sample();s.apPacket.caseId="WRONG";return s;},()=>{const s=sample();s.apPacket.postingStatus="POSTED";return s;},()=>{const s=sample();s.states.ap="NOT_READY";return s;},()=>{const s=sample();s.money.acceptedMinor=0;s.money.openMinor=12000;return s;}];
 for(const make of cases)assert.throws(()=>postingPacket("S1-DOC",2,make()),/POSTING_/);
 assert.throws(()=>postingPacket("S1-DOC",0,sample()),/POSTING_/);
});
test("meaningful human rationale and separate reviewer secret required",()=>{
 assert.equal(approvalReason("Verified invoice and accepted balance"),"Verified invoice and accepted balance");
 assert.throws(()=>approvalReason("ok"),/POSTING_REVIEW_REASON_REQUIRED/);
 assert.equal(tokenEquals("mock-secret","mock-secret"),true);
 for(const candidate of ["","mock-secre","MOCK-secret",null])assert.equal(tokenEquals(candidate,"mock-secret"),false);
 assert.equal(tokenEquals("anything",undefined),false);
});
