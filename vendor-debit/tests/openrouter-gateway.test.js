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
