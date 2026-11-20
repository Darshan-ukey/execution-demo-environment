"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const agent=require("../../api/agents");
test("OpenRouter configured key selects bounded default model for all personas",()=>{
 const env={OPENROUTER_API_KEY:"synthetic-key"};
 for(const name of Object.keys(agent.AGENTS)){const x=agent.select(name,env);assert.equal(x.provider,"openrouter");assert.equal(x.model,"openai/gpt-4o-mini");}
});
test("OpenRouter rejects unapproved model overrides",()=>assert.throws(()=>agent.select("intake",{OPENROUTER_API_KEY:"synthetic-key",OPENROUTER_MODEL:"unknown/expensive",OPENROUTER_ENFORCE_MODEL_ALLOWLIST:"true"}),/MODEL_NOT_ALLOWLISTED/));
test("OpenRouter request is bounded and always advisory",async()=>{
 let called=0;
 const env={OPENROUTER_API_KEY:"synthetic-key",OPENROUTER_MAX_TOKENS:"500"};
 const result=await agent.invokeSingle("evidence","Synthetic receipt discrepancy",{env,fetchImpl:async(url,options)=>{
  called++;assert.match(url,/openrouter.ai/);
  const b=JSON.parse(options.body);assert.equal(b.max_tokens,500);assert.equal(b.model,"openai/gpt-4o-mini");
  return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({summary:"Review",findings:["Missing proof"],nextActions:["Request human review"]})}}]})};
 }});
 assert.equal(called,1);assert.equal(result.mode,"AI_PROPOSAL");assert.deepEqual(result.appliedActions,[]);assert.equal(result.requiresHumanReview,true);
});
test("OpenRouter errors fail closed without financial action",async()=>{
 const r=await agent.invokeSingle("dispute","Synthetic",{env:{OPENROUTER_API_KEY:"synthetic-key"},fetchImpl:async()=>({ok:false})});
 assert.equal(r.mode,"DETERMINISTIC_FALLBACK");assert.deepEqual(r.appliedActions,[]);
});
test("public agent endpoint rejects requests without operator authentication",async()=>{
 const old=process.env.DEMO_OPERATOR_TOKEN;process.env.DEMO_OPERATOR_TOKEN="synthetic-demo-token";
 try{const res={setHeader(){},status(c){this.code=c;return this},json(d){this.data=d;return this}};
 await agent({method:"POST",headers:{},body:{agent:"intake",input:"synthetic"}},res);
 assert.equal(res.code,401);
 }finally{if(old===undefined)delete process.env.DEMO_OPERATOR_TOKEN;else process.env.DEMO_OPERATOR_TOKEN=old;}
});

test("public model gateway rejects arbitrary text, mail bodies and non-synthetic payloads",()=>{
 const agent=require("../../api/agents");
 assert.equal(agent.isSafeSyntheticContext("Hello vendor, the bank account is ..."),false);
 assert.equal(agent.isSafeSyntheticContext(JSON.stringify({caseId:"VD-DEMO-1",subject:"Private invoice",body:"Confidential vendor email"})),false);
 assert.equal(agent.isSafeSyntheticContext(JSON.stringify({synthetic:true,caseId:"VD-DEMO-1",body:"raw email"})),false);
 assert.equal(agent.isSafeSyntheticContext(JSON.stringify({synthetic:true,caseId:"VD-DEMO-1",sourceRefs:["DOC-001"],financialAuthority:"NONE"})),true);
});
test("authenticated operator still cannot forward arbitrary live message content through model endpoint",async()=>{
 const gateway=require("../../api/agents"),old=process.env.DEMO_OPERATOR_TOKEN;
 process.env.DEMO_OPERATOR_TOKEN="qa-synthetic-only-token";
 const res={status(n){this.code=n;return this},json(v){this.data=v;return this},setHeader(){}};
 try{
 await gateway({method:"POST",headers:{authorization:"Bearer qa-synthetic-only-token"},body:{agent:"intake",input:JSON.stringify({synthetic:false,caseId:"VD-REAL-1",body:"Confidential"})}},res);
 assert.equal(res.code,422);assert.equal(res.data.error,"SYNTHETIC_CASE_CONTEXT_REQUIRED");
 }finally{if(old===undefined)delete process.env.DEMO_OPERATOR_TOKEN;else process.env.DEMO_OPERATOR_TOKEN=old;}
});
