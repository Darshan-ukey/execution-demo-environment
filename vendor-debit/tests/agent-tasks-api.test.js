"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),api=require("../../api/agent-tasks");
const events=[{type:"PROPOSE",key:"k1",taskId:"T1",agentId:"evidence",actor:"ORCHESTRATOR"},{type:"ESCALATE",key:"k2",taskId:"T1",actor:"evidence",reason:"IMEI mismatch"},{type:"REVIEW_APPROVE",key:"k3",taskId:"T1",actor:"HUMAN",rationale:"Verified source documents"},{type:"RESUME",key:"k4",taskId:"T1",actor:"ORCHESTRATOR"},{type:"COMPLETE",key:"k5",taskId:"T1",actor:"evidence",output:{status:"verified"}}];
async function run(body){let result;const res={setHeader(){},status(code){this.code=code;return this},json(data){result=data;return this}};await api({method:"POST",body},res);return {code:res.code,result};}
test("API resumes after human review and completes bounded task",async()=>{const r=await run({caseId:"VD-100",events});assert.equal(r.code,200);assert.equal(r.result.completed,1);assert.equal(r.result.history.length,5);assert.equal(r.result.externalWrites,false);});
test("API rejects unauthorized approval and invalid states",async()=>{assert.equal((await run({caseId:"VD-100",events:[{...events[0],permission:"APPROVE_CLAIM"}]})).code,422);assert.equal((await run({caseId:"VD-100",events:[events[0],events[2]]})).code,422);});

test("public personas route is preserved after consolidation to existing task function",async()=>{
 let response;const res={setHeader(){},status(code){this.code=code;return this},json(data){response=data;return this}};
 await api({method:"GET",query:{view:"personas"}},res);
 assert.equal(res.code,200);assert.equal(response.agents.length,13);assert.equal(response.synthetic,true);
 assert.equal(response.financialAuthority,"DETERMINISTIC_WORKFLOW_ONLY");
 assert.equal(response.contracts.length,13);
 let denied;const out={setHeader(){},status(code){this.code=code;return this},json(data){denied=data;return this}};
 await api({method:"GET",query:{view:"unknown"}},out);assert.equal(out.code,405);
});
