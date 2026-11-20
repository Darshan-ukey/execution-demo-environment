"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {run}=require("../core/durable-agent-coordinator");
function fixture(){
 const tasks=[],events=[],ledger={workspace:"qa",pool:{async query(){return {rows:[{scenario_key:"S1",actions:[]}]}}},async getCase(){return {tasks:tasks.map(x=>({...x}))}},async executeTask(caseId,e){
  events.push(e);const t=tasks.find(x=>x.id===e.taskId);
  if(e.type==="PROPOSE")tasks.push({id:e.taskId,agentId:e.agentId,state:"READY"});
  if(e.type==="ESCALATE")t.state="WAIT_HUMAN";
  if(e.type==="COMPLETE"){t.state="COMPLETED";t.output=e.output;}
  return {version:events.length};
 }};
 const workbench={result:()=>({synthetic:true,id:"VD-DEMO-01",status:"AWAIT_VENDOR",ruleId:"QA",documents:[{ref:"SYNTH-INV-001",present:true}]})};
 return {ledger,workbench,events};
}
test("agent task uses canonical synthetic case and is idempotent after completion",async()=>{
 const f=fixture();let invokes=0;
 const invoke=async()=>{invokes++;return {mode:"AI_PROPOSAL",proposal:{summary:"Review only",findings:[],nextActions:["Human check"]},appliedActions:[]}};
 const params={caseId:"VD-DEMO-01",agentId:"evidence",runKey:"replay00001"};
 const first=await run(params,{...f,invoke});assert.equal(first.state,"COMPLETED");assert.equal(first.financialWrites,false);
 assert.deepEqual(f.events.map(x=>x.type),["PROPOSE","COMPLETE"]);
 const repeat=await run(params,{...f,invoke});assert.equal(repeat.idempotent,true);assert.equal(invokes,1);
});
test("AI outage escalates to persistent HITL without autonomous business change",async()=>{
 const f=fixture();
 const r=await run({caseId:"VD-DEMO-01",agentId:"dispute",runKey:"replay00002"},{...f,invoke:async()=>{throw Error("MODEL_TIMEOUT")}});
 assert.equal(r.state,"WAIT_HUMAN");assert.equal(r.financialWrites,false);assert.deepEqual(f.events.map(x=>x.type),["PROPOSE","ESCALATE"]);
});
test("non-replay Gmail case cannot be submitted to external model",async()=>{
 const f=fixture();let calls=0;f.ledger.pool.query=async()=>({rows:[]});
 await assert.rejects(run({caseId:"VD-DEMO-01",agentId:"intake",runKey:"replay00003"},{...f,invoke:async()=>{calls++}}),/SYNTHETIC_REPLAY_REQUIRED/);
 assert.equal(calls,0);
});
test("unknown persona and missing idempotency key are rejected",async()=>{
 const f=fixture();
 await assert.rejects(run({caseId:"VD-DEMO-01",agentId:"unknown",runKey:"replay00004"},{...f,invoke:async()=>({})}),/UNKNOWN_AGENT/);
 await assert.rejects(run({caseId:"VD-DEMO-01",agentId:"intake",runKey:"x"},{...f,invoke:async()=>({})}),/INVALID_AGENT_RUN/);
});

test("schema-invalid model advice is captured as human-review task, not executed",async()=>{
 const f=fixture();
 const r=await run({caseId:"VD-DEMO-01",agentId:"intake",runKey:"replay00005"},{...f,invoke:async()=>({mode:"AI_PROPOSAL",proposal:{summary:"Invalid",findings:"not-array",nextActions:[]},appliedActions:[]})});
 assert.equal(r.state,"WAIT_HUMAN");assert.equal(r.reason,"AGENT_OUTPUT_SCHEMA_INVALID");
 assert.deepEqual(f.events.map(x=>x.type),["PROPOSE","ESCALATE"]);
});
