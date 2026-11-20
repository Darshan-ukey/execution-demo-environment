"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {create,dispatch,inspection}=require("../core/agent-task-runtime");
const proposed={type:"PROPOSE",key:"k1",taskId:"T-1",agentId:"evidence",actor:"ORCHESTRATOR",inputRefs:["INV-1"]};
const step=(s,e)=>dispatch(s,e);
test("agent handoff waits for explicit human review and resumes from task",()=>{
 let s=step(create("VD-100"),proposed);
 s=step(s,{type:"ESCALATE",key:"k2",taskId:"T-1",actor:"evidence",reason:"IMEI mismatch"});
 assert.equal(s.tasks[0].state,"WAIT_HUMAN");
 assert.throws(()=>step(s,{type:"COMPLETE",key:"bad",taskId:"T-1",actor:"evidence",output:{ok:true}}),/INVALID_TASK_TRANSITION/);
 s=step(s,{type:"REVIEW_APPROVE",key:"k3",taskId:"T-1",actor:"HUMAN",rationale:"Reviewed source files"});
 s=step(s,{type:"RESUME",key:"k4",taskId:"T-1",actor:"ORCHESTRATOR"});
 s=step(s,{type:"COMPLETE",key:"k5",taskId:"T-1",actor:"evidence",output:{conclusion:"match"}});
 assert.equal(inspection(s).completed,1);assert.equal(s.events.length,5);
});
test("idempotent keys prevent duplicate work",()=>{let s=step(create("VD-100"),proposed);assert.equal(step(s,proposed),s);});
test("agent cannot execute prohibited action",()=>assert.throws(()=>step(create("VD-100"),{...proposed,permission:"APPROVE_CLAIM"}),/PROHIBITED_AGENT_ACTION/));
test("review requires recorded actor and rationale",()=>{let s=step(create("VD-100"),proposed);s=step(s,{type:"ESCALATE",key:"k2",taskId:"T-1",actor:"evidence"});assert.throws(()=>step(s,{type:"REVIEW_APPROVE",key:"k3",taskId:"T-1",actor:"evidence",rationale:"yes"}),/HUMAN_RATIONALE_REQUIRED/);});
test("unknown task actions are rejected",()=>assert.throws(()=>step(create("VD-100"),{type:"COMPLETE",key:"k2",taskId:"NOT-FOUND",actor:"HUMAN",output:{}}),/UNKNOWN_TASK/));
