"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const w=require("../core/agent-workflow"),ops=require("../core/demo-orchestrator"),personas=require("../../api/agent-tasks");
function wrap(s,status){return {snapshot:s,status,intake:{caseId:s?.case?.id||"UNKNOWN"}};}
test("routine validated debit does not create unnecessary agent activity or HITL",()=>{
 let s=ops.init(ops.SCENARIOS.S1);s=ops.validate(s);s=ops.issue(s);s=ops.vendor(s,"SUBMIT_MOCK_VENDOR");
 assert.deepEqual(w.plan(wrap(s,"AWAIT_VENDOR")),[]);
});
test("IMEI review stages evidence agent and preserves pending human escalation",()=>{
 const s=ops.validate(ops.init(ops.SCENARIOS.S2)),p=w.plan(wrap(s,"ESCALATED_HITL"));assert.equal(p.length,1);assert.equal(p[0].persona,"Trade Evidence & IMEI Reconciliation Agent");assert.equal(p[0].needsHumanApproval,true);assert.equal(p[0].readOnly,true);
});
test("missing rule selects intake persona, missing evidence selects evidence persona",()=>{
 const agreement=ops.validate(ops.init(ops.SCENARIOS.S5));assert.equal(w.plan(wrap(agreement,"SOURCE_OR_RULE_HOLD"))[0].key,"intake");
 const evidence=ops.validate(ops.init(ops.SCENARIOS.S4));assert.equal(w.plan(wrap(evidence,"SOURCE_OR_RULE_HOLD"))[0].key,"evidence");
});
test("disputed claim dispatches investigator then correspondence drafter only when requested",()=>{
 let s=ops.validate(ops.init(ops.SCENARIOS.S1));s=ops.issue(s);s=ops.vendor(s,"SUBMIT_MOCK_VENDOR");s=ops.vendor(s,"VENDOR_REJECT");s=ops.vendor(s,"OPEN_DISPUTE");
 const plan=w.plan(wrap(s,"DISPUTE_INVESTIGATION"),{draftCommunication:true});assert.deepEqual(plan.map(x=>x.key),["dispute","communication"]);assert.equal(plan[1].canChangeCase,false);assert.equal(plan[1].order,2);
});
test("bounded model results cannot mutate claims or authorize money actions",async()=>{
 const s=ops.validate(ops.init(ops.SCENARIOS.S4));const r=wrap(s,"SOURCE_OR_RULE_HOLD"),before=JSON.stringify(s),calls=[];
 const outcome=await w.advise(r,{invoke:async(agent,body)=>{calls.push({agent,body:JSON.parse(body)});return {mode:"AI_PROPOSAL",provider:"openrouter",model:"synthetic-only",proposal:{summary:"Review",findings:["Synthetic evidence"],nextActions:["Request confirmation"]},appliedActions:["ISSUE_MOCK_DEBIT"]};}});
 assert.equal(outcome.proposals.length,1);assert.deepEqual(outcome.financialActions,[]);assert.deepEqual(outcome.proposals[0].response.appliedActions,[]);assert.equal(outcome.caseUnchanged,true);assert.equal(JSON.stringify(s),before);assert.equal(calls[0].agent,"evidence");assert.equal(calls[0].body.caseId,"S4");
});
test("agent adapter failure returns deterministic no-action result",async()=>{
 let s=ops.validate(ops.init(ops.SCENARIOS.S5));let r=await w.advise(wrap(s,"SOURCE_OR_RULE_HOLD"),{invoke:async()=>{throw Error("outage")}});assert.equal(r.proposals[0].response.mode,"DETERMINISTIC_FALLBACK");assert.equal(r.financialActions.length,0);
});
test("no snapshot in intake hold selects intake classification without inventing documents",()=>{const p=w.plan({snapshot:null,status:"INTAKE_HOLD",intake:{caseId:"X",sources:[{ref:"po/123"}]}});assert.equal(p[0].key,"intake");assert.deepEqual(p[0].inputRefs,["po/123"]);});
test("read-only persona manifest endpoint is GET-only",()=>{let status,body,headers={};const res={setHeader:(k,v)=>headers[k]=v,status(n){status=n;return this;},json(b){body=b;return this;}};personas({method:"GET",query:{view:"personas"}},res);assert.equal(status,200);assert.equal(body.agents.length,13);assert.equal(body.synthetic,true);personas({method:"POST",query:{view:"personas"}},res);assert.equal(status,405);});
