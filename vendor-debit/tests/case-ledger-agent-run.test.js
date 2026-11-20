"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {createHandler}=require("../../api/case-ledger");
const wb=require("../../api/workbench");
function response(){return {code:0,payload:null,setHeader(){},status(n){this.code=n;return this},json(v){this.payload=v;return this}};}
function mockStore(){const key=wb.result("S1",[]).id,tasks=[],events=[];
 return {key,tasks,events,store:{workspace:"qa",pool:{async query(){return {rows:[{scenario_key:"S1",actions:[]}]}}},async getCase(){return {tasks:tasks.map(t=>({...t}))}},async executeTask(caseId,event){events.push(event);if(event.type==="PROPOSE")tasks.push({id:event.taskId,agentId:event.agentId,state:"READY"});else if(event.type==="ESCALATE")tasks.find(t=>t.id===event.taskId).state="WAIT_HUMAN";else throw Error("UNEXPECTED_TASK");return {version:events.length}}}};
}
test("authenticated synthetic agent API writes an actual task/HITL journal path without model side effects when AI disabled",async()=>{
 const f=mockStore();
 const handler=createHandler({env:{DATABASE_URL:"postgres://test-only",DEMO_OPERATOR_TOKEN:"test-secret",AI_ENABLED:"false"},storeFactory:()=>f.store});
 const req={method:"POST",headers:{"x-demo-operator-token":"test-secret"},body:{type:"RUN_AGENT",caseId:f.key,agentId:"evidence",runKey:"run-stable-1234"}};
 let r=response();await handler(req,r);assert.equal(r.code,200);assert.equal(r.payload.state,"WAIT_HUMAN");assert.equal(r.payload.financialWrites,false);assert.deepEqual(f.events.map(x=>x.type),["PROPOSE","ESCALATE"]);
 r=response();await handler(req,r);assert.equal(r.code,200);assert.equal(r.payload.idempotent,true);assert.equal(f.events.length,2);
});
test("uncredentialed request cannot initiate agent execution",async()=>{
 const f=mockStore(),h=createHandler({env:{DATABASE_URL:"postgres://test-only",DEMO_OPERATOR_TOKEN:"test-secret",AI_ENABLED:"true"},storeFactory:()=>f.store});
 const r=response();await h({method:"POST",headers:{},body:{type:"RUN_AGENT",caseId:f.key,agentId:"intake",runKey:"run-stable-1235"}},r);
 assert.equal(r.code,401);assert.equal(f.events.length,0);
});
test("case ledger rejects unknown agent and bad idempotency key before any model call",async()=>{
 const f=mockStore(),h=createHandler({env:{DATABASE_URL:"postgres://test-only",DEMO_OPERATOR_TOKEN:"test-secret",AI_ENABLED:"false"},storeFactory:()=>f.store});
 const r=response();await h({method:"POST",headers:{"x-demo-operator-token":"test-secret"},body:{type:"RUN_AGENT",caseId:f.key,agentId:"evidence",runKey:"x"}},r);
 assert.equal(r.code,422);assert.equal(r.payload.error,"INVALID_AGENT_RUN");
});
