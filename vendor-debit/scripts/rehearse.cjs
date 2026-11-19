"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const wf=require("../core/workflow-runtime"),ops=require("../core/demo-orchestrator");
const suite=JSON.parse(fs.readFileSync(path.join(__dirname,"../fixtures/structured-synthetic-cases.json"),"utf8"));
function human(r,why){if(r.status!=="ESCALATED_HITL")return r;return wf.supervisorDecision(r,{approved:true,rationale:why||"Synthetic supervisor reviewed evidence and policy"});}
function outcome(r,decision,ref,acceptedMinor){return wf.vendorResponse(r,{outcome:decision,reference:ref,acceptedMinor});}
function corrected(r,patch,why){return wf.progress({...r,snapshot:ops.correct(r.snapshot,patch,why)});}
function verify(r){
 assert.ok(r.snapshot,"Case must exist");const s=r.snapshot;
 assert.equal(s.record.balances.accepted+s.record.balances.rejected+s.record.balances.open,s.record.amount);
 assert.equal(s.record.state.settlement,"EXTERNAL_UNCONFIRMED");
 assert.ok(s.record.events.every(e=>e.mock===true));assert.equal(s.record.events.filter(e=>e.type==="ISSUE_MOCK_DEBIT").length,1);
 assert.equal(s.record.state.ap,"HANDED_OVER");
 return {caseId:s.case.id,type:s.case.type,country:s.case.country,rule:s.resolution.rule.id,claimMinor:s.record.amount,openMinor:s.record.balances.open,humanEscalations:s.record.events.filter(e=>e.type==="OPEN_REVIEW"||e.type==="REOPEN_REVIEW").length,events:s.record.events.length,result:r.status,synthetic:true};
}
function run(){
 assert.equal(suite.source,"SYNTHETIC_DEMO_ONLY");
 const report=[];
 let r=wf.start(suite.cases.S1);assert.equal(r.status,"AWAIT_VENDOR");assert.deepEqual(r.tasks,[]);r=outcome(r,"ACCEPT","VEND/S1/ACCEPT");report.push(verify(r));
 r=wf.start(suite.cases.S2);assert.equal(r.status,"ESCALATED_HITL");r=human(r,"IMEI source reviewed");r=outcome(r,"REJECT","VEND/S2/REJECT");assert.equal(r.status,"DISPUTE_INVESTIGATION");
 r=wf.correctAndResubmit(r,{identifiers:{vendorIMEI:"MATCH",returnIMEI:"MATCH",deviceIMEI:"MATCH"}},"Corrected source identity and independently reconciled");r=human(r,"Corrected identifiers verified");assert.equal(r.status,"AWAIT_VENDOR");r=outcome(r,"ACCEPT","VEND/S2/ACCEPT");report.push(verify(r));
 r=wf.start(suite.cases.S3);r=outcome(r,"PARTIAL","VEND/S3/PARTIAL",60000);assert.equal(r.snapshot.record.balances.open,90000);report.push(verify(r));
 r=wf.start(suite.cases.S4);assert.equal(r.status,"SOURCE_OR_RULE_HOLD");assert.match(r.detail,/VENDOR_CONFIRMATION/);r=corrected(r,{evidence:[...r.snapshot.case.evidence,"VENDOR_CONFIRMATION"]},"Synthetic vendor confirmation received");r=human(r,"Vendor threshold review");r=outcome(r,"ACCEPT","VEND/S4/ACCEPT");report.push(verify(r));
 r=wf.start(suite.cases.S5);assert.equal(r.status,"SOURCE_OR_RULE_HOLD");assert.equal(r.detail,"MISSING_AGREEMENT");r=corrected(r,{country:"SG",vendor:"Vendor Alpha",agreement:"A-1"},"Corrected unsupported agreement mapping using synthetic reference");r=human(r,"Agreement exception review");r=outcome(r,"ACCEPT","VEND/S5/ACCEPT");report.push(verify(r));
 r=wf.start(suite.cases.P1);assert.equal(r.status,"ESCALATED_HITL");r=human(r,"Price variance threshold reviewed");r=outcome(r,"ACCEPT","VEND/P1/ACCEPT");report.push(verify(r));
 r=wf.start(suite.cases.R1);assert.equal(r.status,"AWAIT_VENDOR");r=outcome(r,"ACCEPT","VEND/R1/ACCEPT");report.push(verify(r));
 assert.equal(report.length,7);console.log(JSON.stringify({status:"PASS",scope:"HEADLESS_SYNTHETIC_REHEARSAL",scenarioCount:report.length,scenarios:report,realVendorCalls:0,realERPPosts:0,apReconciliationIncluded:false},null,2));
}
try{run();}catch(e){console.error("REHEARSAL_FAILED: "+e.stack);process.exitCode=1;}
