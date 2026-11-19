"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const workbench=require("../../api/workbench");
const {manifest}=require("../core/agent-personas");
const decision={type:"SUPERVISOR",approved:true,rationale:"Synthetic evidence reviewed by supervisor"};
const response=(outcome,reference,acceptedMinor)=>({type:"VENDOR",outcome,reference,acceptedMinor});
const correction=(mode)=>({type:"CORRECT",mode,rationale:"Verified synthetic source data correction"});
function run(key,actions=[]){return workbench.result(key,actions);}
test("API overview exposes seven source-backed synthetic cases and named agents",()=>{
 const all=workbench.overview();assert.equal(all.cases.length,7);assert.deepEqual(all.personas.map(x=>x.name),manifest().map(x=>x.name));assert.equal(all.nonPersistent,true);
 const c=all.cases.find(x=>x.key==="S1");assert.equal(c.status,"AWAIT_VENDOR");assert.equal(c.hasHumanTask,false);assert.equal(c.availableActions.includes("VENDOR"),true);
 assert.equal(c.documents.length,3);assert.ok(c.events.some(e=>e.type==="ISSUE_MOCK_DEBIT"));assert.equal(c.source,"EXECUTED_FROM_CANONICAL_ENGINE");
});
test("S2 starts in HITL and remains read-only until supervisor approval",()=>{
 const x=run("S2");assert.equal(x.status,"ESCALATED_HITL");assert.equal(x.states.human,"PENDING");assert.ok(x.advisory.some(a=>a.key==="evidence"));assert.ok(x.events.every(e=>e.mock===true));
 assert.throws(()=>run("S2",[response("ACCEPT","VEND-1")]),/VENDOR_RESPONSE_NOT_EXPECTED/);
});
test("S1 automatic path → vendor accept → AP export, with no routine HITL",()=>{
 const s=run("S1",[response("ACCEPT","VEN-S1-ACCEPT")]);assert.equal(s.status,"AP_HANDED_OVER");assert.equal(s.money.claimMinor,60000);assert.equal(s.money.acceptedMinor,60000);assert.equal(s.money.openMinor,0);assert.equal(s.hasHumanTask,false);assert.equal(s.settlement,"EXTERNAL_UNCONFIRMED");assert.equal(s.apPacket.postingStatus,"NOT_POSTED");assert.equal(s.events.filter(e=>e.type==="ISSUE_MOCK_DEBIT").length,1);assert.equal(s.stages.at(-1).status,"DONE");
});
test("S3 partial vendor acceptance leaves open exposure, without duplicate financial settlement",()=>{
 const x=run("S3",[response("PARTIAL","VEN-S3-PART",60000)]);assert.equal(x.status,"AP_PARTIAL_HANDOVER_OPEN_BALANCE");assert.equal(x.money.acceptedMinor,60000);assert.equal(x.money.openMinor,90000);assert.equal(x.apPacket.balances.open,90000);assert.equal(x.tasks[0].kind,"OUTSTANDING_VENDOR_BALANCE");assert.equal(x.tasks[0].requiresApproval,false);assert.equal(x.stages.at(-1).status,"DONE");
});
test("S4 missing vendor confirmation holds, correction then approval resumes",()=>{
 const actions=[correction("ADD_CONFIRMATION"),decision],a=run("S4",actions);
 assert.equal(run("S4").status,"SOURCE_OR_RULE_HOLD");
 assert.equal(a.status,"AWAIT_VENDOR");assert.equal(a.documents.find(d=>d.type==="VENDOR_CONFIRMATION").present,true);assert.equal(a.documents.find(d=>d.type==="VENDOR_CONFIRMATION").provenance,"SYNTHETIC_CORRECTION");assert.equal(a.events.filter(e=>e.type==="RECORD_CORRECTION").length,1);assert.equal(a.events.some(e=>e.type==="APPROVE_REVIEW"),true);
});
test("S5 blocked agreement can be corrected without inventing an approval task",()=>{
 const x=run("S5",[correction("FIX_AGREEMENT")]);assert.equal(x.status,"AWAIT_VENDOR");assert.equal(x.ruleId,"SG-ALPHA-1");assert.equal(x.hasHumanTask,false);assert.equal(x.agreement,"A-1");
});
test("P1 high price variance escalates, R1 return is automatic",()=>{
 assert.equal(run("P1").status,"ESCALATED_HITL");assert.equal(run("R1").status,"AWAIT_VENDOR");assert.equal(run("R1").money.claimMinor,40000);
});
test("S2 full dispute path: review → reject → source correction → review → vendor accepts",()=>{
 const actions=[decision,response("REJECT","VEN-S2-REJECT"),correction("RECONCILE_IMEI"),decision,response("ACCEPT","VEN-S2-RESOLVED")];
 const x=run("S2",actions);assert.equal(x.status,"AP_HANDED_OVER");assert.equal(x.disputeCycles,1);assert.equal(x.documents.find(d=>d.type==="IMEI").fields.vendorIMEI,"WRONG");assert.equal(x.documents.find(d=>d.type==="IMEI").currentFields.vendorIMEI,"MATCH");assert.equal(x.events.filter(e=>e.type==="ISSUE_MOCK_DEBIT").length,1);assert.equal(x.events.filter(e=>e.type==="RESUBMIT_MOCK").length,1);assert.ok(x.events.some(e=>e.type==="OPEN_DISPUTE"));assert.equal(x.stages.find(s=>s.id==="resolution").status,"DONE");
});
test("repeated rejection requires supervisor then correction and revalidation",()=>{
 const steps=[
 response("REJECT","VEN-S1-REJ-1"),correction("ADD_CONFIRMATION"),
 response("REJECT","VEN-S1-REJ-2")
 ];
 const stage=run("S1",steps);assert.equal(stage.status,"ESCALATED_HITL");assert.ok(stage.events.some(e=>e.type==="ESCALATE_DISPUTE"));
 const reviewed=run("S1",[...steps,decision]);assert.equal(reviewed.status,"ESCALATION_APPROVED_REQUIRES_RESOLUTION");
 // The S1 fixture has no IMEI, and its confirmation has already been added; no second supported correction can be invented.
 assert.equal(reviewed.availableActions.includes("RECONCILE_IMEI"),false);
 assert.throws(()=>run("S1",[...steps,decision,correction("ADD_CONFIRMATION")]),/CONFIRMATION_ALREADY_PRESENT/);
});
test("supervisor reassign changes owner with journal reason, not financial balance",()=>{
 const a=run("S1"),b=run("S1",[{type:"REASSIGN",owner:"Demo Vendor Specialist",rationale:"Rebalance illustrative processing queue"}]);
 assert.equal(b.owner,"Demo Vendor Specialist");assert.equal(b.money.claimMinor,a.money.claimMinor);assert.equal(b.events.at(-1).type,"REASSIGN_CASE");assert.equal(b.events.at(-1).reason,"Rebalance illustrative processing queue");
});
test("unsupported actions and malicious direct event requests fail closed",()=>{
 assert.throws(()=>run("S1",[{type:"ISSUE_MOCK_DEBIT",authorized:true}]),/UNSUPPORTED_ACTION/);
 assert.throws(()=>run("S1",[response("ACCEPT","VEN-1"),response("ACCEPT","VEN-2")]),/VENDOR_RESPONSE_NOT_EXPECTED/);
 assert.throws(()=>run("S1",[decision]),/NO_ESCALATED_HITL/);
 assert.throws(()=>run("S1",Array.from({length:25},()=>({type:"HACK"}))),/ACTION_LIMIT/);
 assert.throws(()=>workbench.execute("DOES_NOT_EXIST",[]),/UNKNOWN_SCENARIO/);
});
test("intake includes explicit source refs in the actual event twin",()=>{
 const s=run("R1");assert.ok(s.events.find(e=>e.type==="INTAKE").evidenceRefs.includes("R1-DOC/RETURN"));
});
test("custom case intake is synthetic-only and stateless",()=>{
 const batch=workbench.fixture("S1");batch.caseId="CUSTOM-XX";const s=workbench.result("CUSTOM",[],batch);assert.equal(s.id,"CUSTOM-XX");assert.equal(s.status,"AWAIT_VENDOR");assert.equal(s.nonPersistent,true);
 assert.throws(()=>workbench.result("CUSTOM",[],{bad:true}),/INVALID_/);
});
test("HTTP GET/POST invoke the canonical engine, reject unsafe actions and support forecast",async()=>{
 const makeRes=()=>{let result={code:null,body:null,headers:{}};return {result,bridge:{setHeader(k,v){result.headers[k]=v;},status(code){result.code=code;return this;},json(body){result.body=body;return this;}}};};
 let x=makeRes();await workbench({method:"GET"},x.bridge);assert.equal(x.result.code,200);assert.equal(x.result.body.cases.length,7);
 x=makeRes();await workbench({method:"POST",body:{key:"S1",actions:[responseEvent()]}},x.bridge);assert.equal(x.result.code,200);assert.equal(x.result.body.status,"AP_HANDED_OVER");
 x=makeRes();await workbench({method:"POST",body:{key:"S1",actions:[{type:"HACK"}]}},x.bridge);assert.equal(x.result.code,422);assert.equal(x.result.body.error,"UNSUPPORTED_ACTION");
 x=makeRes();await workbench({method:"POST",body:{mode:"FORECAST",segments:[{region:"APAC",vendor:"Alpha",type:"SHORTAGE",volume:10,baseline:{intake:35},residual:{intake:20}}]}},x.bridge);assert.equal(x.result.code,200);assert.equal(x.result.body.apExcluded,true);assert.equal(x.result.body.volume,10);
 function responseEvent(){return response("ACCEPT","VEND-S1-ACCEPT");}
});
