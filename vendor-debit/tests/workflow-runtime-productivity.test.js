"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const wf=require("../core/workflow-runtime"),metrics=require("../core/weighted-productivity");
function doc(type,ref,fields={}){return {type,ref,fields};}
function batch(type="SHORTAGE"){
 const docs=[doc("PO","po-200",{quantity:100,unitPriceMinor:10000}),doc("INVOICE","inv-200",{quantity:100,unitPriceMinor:type==="PRICE_VARIANCE"?11000:10000}),doc("RECEIPT","gr-200",{quantity:95})];
 if(type==="RETURN"){docs.splice(2,1);docs.push(doc("RETURN","ret-200",{quantity:4}));}
 if(type==="IMEI_DISPUTE"){docs.push(doc("RETURN","ret-200",{quantity:2}));docs.push(doc("IMEI","imei-200",{vendorIMEI:"X",returnIMEI:"Y",deviceIMEI:"Y"}));}
 return {caseId:"VD-200",country:type==="RETURN"?"FR":type==="IMEI_DISPUTE"?"DE":"SG",vendor:type==="RETURN"?"Vendor Gamma":type==="IMEI_DISPUTE"?"Vendor Beta":"Vendor Alpha",claimType:type,agreement:type==="RETURN"?"C-3":type==="IMEI_DISPUTE"?"B-2":"A-1",date:"2026-11-19",documents:docs};
}
test("routine shortage: source → rule → issue → submit → acceptance → AP handover without HITL",()=>{
 const run=wf.start(batch());assert.equal(run.status,"AWAIT_VENDOR");assert.equal(run.tasks.length,0);assert.deepEqual(run.snapshot.record.events.map(e=>e.type),["INTAKE","VALIDATE","ISSUE_MOCK_DEBIT","SUBMIT_MOCK_VENDOR"]);
 const done=wf.vendorResponse(run,{outcome:"ACCEPT",reference:"VEND-ACK-1"});
 assert.equal(done.status,"AP_HANDED_OVER");assert.equal(done.tasks.length,0);assert.equal(done.snapshot.record.state.ap,"HANDED_OVER");assert.equal(done.snapshot.record.state.settlement,"EXTERNAL_UNCONFIRMED");assert.equal(done.snapshot.record.balances.open,0);assert.ok(wf.inspect(done).events.some(e=>e.evidenceRefs.includes("VEND-ACK-1")));
});
test("missing receipt stops intake before any financial action",()=>{const b=batch();b.documents.pop();const r=wf.start(b);assert.equal(r.status,"INTAKE_HOLD");assert.equal(r.snapshot,null);assert.equal(wf.inspect(r).events.length,0);});
test("policy threshold routes HITL and reviewer must authorize",()=>{const b=batch();b.documents[0].fields.unitPriceMinor=100000;b.documents[1].fields.unitPriceMinor=100000;const r=wf.start(b);assert.equal(r.status,"ESCALATED_HITL");assert.equal(r.tasks[0].requiresApproval,true);assert.equal(r.snapshot.record.state.debit,"VALIDATED");const p=wf.supervisorDecision(r,{approved:true,rationale:"Synthetic threshold approval"});assert.equal(p.status,"AWAIT_VENDOR");assert.ok(p.snapshot.record.events.some(e=>e.type==="APPROVE_REVIEW"));});
test("rejecting escalation prevents debit issuance",()=>{const b=batch();b.documents[0].fields.unitPriceMinor=100000;b.documents[1].fields.unitPriceMinor=100000;const r=wf.start(b),d=wf.supervisorDecision(r,{approved:false,rationale:"Insufficient basis"});assert.equal(d.status,"ESCALATION_REJECTED");assert.equal(d.snapshot.record.state.debit,"VALIDATED");assert.throws(()=>wf.vendorResponse(d,{outcome:"ACCEPT",reference:"VEND-ACK-1"}),/VENDOR_RESPONSE_NOT_EXPECTED/);});
test("IMEI mismatch triggers review; investigation is a work item, not approval bypass",()=>{
 const r=wf.start(batch("IMEI_DISPUTE"));assert.equal(r.status,"ESCALATED_HITL");assert.ok(r.snapshot.findings.includes("IMEI_MISMATCH"));
 const approved=wf.supervisorDecision(r,{approved:true,rationale:"Source comparison reviewed"});assert.equal(approved.status,"AWAIT_VENDOR");
 const rejected=wf.vendorResponse(approved,{outcome:"REJECT",reference:"VEND-REJECT-1"});assert.equal(rejected.status,"DISPUTE_INVESTIGATION");assert.equal(rejected.tasks[0].requiresApproval,false);assert.equal(rejected.snapshot.record.state.vendor,"DISPUTED");
 const corrected=wf.correctAndResubmit(rejected,{identifiers:{vendorIMEI:"Y",returnIMEI:"Y",deviceIMEI:"Y"}},"Verified source correction");
 assert.equal(corrected.status,"ESCALATED_HITL");assert.ok(corrected.snapshot.record.events.some(e=>e.type==="RECORD_CORRECTION"));assert.equal(corrected.snapshot.record.events.at(-1).type,"REOPEN_REVIEW");
 const resubmitted=wf.supervisorDecision(corrected,{approved:true,rationale:"Revision reviewed"});assert.equal(resubmitted.status,"AWAIT_VENDOR");assert.equal(resubmitted.snapshot.record.events.at(-1).type,"RESUBMIT_MOCK");
});
test("second vendor rejection creates an escalated HITL task, not auto-acceptance",()=>{
 const first=wf.vendorResponse(wf.start(batch()),{outcome:"REJECT",reference:"REJ-ONE"});
 const second=wf.vendorResponse(wf.correctAndResubmit(first,{evidence:["PO","INVOICE","RECEIPT","VENDOR_CONFIRMATION"]},"Added response evidence"),{outcome:"REJECT",reference:"REJ-TWO"});
 assert.equal(second.status,"ESCALATED_HITL");assert.equal(second.snapshot.record.state.vendor,"ESCALATED");assert.equal(second.tasks[0].requiresApproval,true);
 assert.equal(wf.supervisorDecision(second,{approved:true,rationale:"Review completed"}).status,"ESCALATION_APPROVED_REQUIRES_RESOLUTION");
});
test("partial vendor acceptance retains exact outstanding value and separates financial settlement",()=>{
 let r=wf.start(batch("PRICE_VARIANCE"));assert.equal(r.status,"ESCALATED_HITL");r=wf.supervisorDecision(r,{approved:true,rationale:"Synthetic price threshold reviewed"});const d=wf.vendorResponse(r,{outcome:"PARTIAL",reference:"VEND-PARTIAL",acceptedMinor:40000});assert.equal(d.status,"AP_PARTIAL_HANDOVER_OPEN_BALANCE");assert.equal(d.snapshot.record.balances.open,60000);assert.equal(d.snapshot.record.state.ap,"HANDED_OVER");assert.equal(d.snapshot.record.state.settlement,"EXTERNAL_UNCONFIRMED");
});
test("return debit can complete from return source without receipt",()=>{const r=wf.start(batch("RETURN"));assert.equal(r.status,"AWAIT_VENDOR");assert.equal(r.snapshot.record.amount,40000);});
test("vendor response provenance and boundary validation",()=>{const r=wf.start(batch());assert.throws(()=>wf.vendorResponse(r,{outcome:"ACCEPT"}),/SOURCE_REQUIRED/);assert.throws(()=>wf.vendorResponse(r,{outcome:"PARTIAL",reference:"PART-1",acceptedMinor:50000}),/INVALID_PARTIAL_ACCEPTANCE/);assert.throws(()=>wf.vendorResponse(r,{outcome:"SETTLED",reference:"VEND-1"}),/INVALID_VENDOR_OUTCOME/);});
test("duplicate vendor outcome cannot be applied",()=>{const r=wf.vendorResponse(wf.start(batch()),{outcome:"ACCEPT",reference:"VEND-1"});assert.throws(()=>wf.vendorResponse(r,{outcome:"ACCEPT",reference:"VEND-1"}),/VENDOR_RESPONSE_NOT_EXPECTED/);});
test("identical correction rejected, avoiding fabricated rework cycle",()=>{const r=wf.vendorResponse(wf.start(batch()),{outcome:"REJECT",reference:"VEND-1"});assert.throws(()=>wf.correctAndResubmit(r,{agreement:"A-1"},"No effective change"),/Correction has no changes/);});
test("rule hold appears in event journal and twin without issuance",()=>{const b=batch();b.agreement="NON-EXISTENT";const r=wf.start(b);assert.equal(r.status,"SOURCE_OR_RULE_HOLD");assert.equal(wf.inspect(r).events.at(-1).type,"RULE_HOLD");assert.equal(r.snapshot.record.state.debit,"NEW");});
test("weighted effort model distinguishes 52% uplift from labor reduction",()=>{
 const r=metrics.project([
 {region:"APAC",vendor:"Vendor Alpha",type:"SHORTAGE",volume:80,baseline:{intake:10,validation:20},residual:{intake:3,validation:10},reviewRate:0.1,reviewMinutes:10,reworkRate:0.05,reworkMinutes:10},
 {region:"EMEA",vendor:"Vendor Beta",type:"IMEI_DISPUTE",volume:20,baseline:{intake:15,validation:20,dispute:45},residual:{intake:5,validation:10,dispute:25},reviewRate:0.5,reviewMinutes:10}
 ]);
 assert.equal(r.volume,100);assert.equal(r.byRegion.APAC.volume,80);assert.equal(r.byRegion.EMEA.volume,20);assert.equal(r.apExcluded,true);assert.equal(r.forecast,true);assert.ok(Math.abs(r.targetEquivalentEffortReduction-(1-1/1.52))<1e-9);assert.notEqual(r.productivityUplift,r.effortReduction);
});
test("weighted effort rejects invalid or invented rates, zero baseline and AP stage",()=>{
 const base={region:"APAC",vendor:"Alpha",type:"SHORTAGE",volume:1,baseline:{intake:10},residual:{intake:4}};
 assert.throws(()=>metrics.project([{...base,reviewRate:1.5}]),/INVALID_REVIEW_RATE/);
 assert.throws(()=>metrics.project([{...base,baseline:{ap:10}}]),/UNKNOWN_STAGE/);
 assert.throws(()=>metrics.project([{...base,volume:0}]),/ZERO_BASELINE/);
});
