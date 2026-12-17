"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const api=require("../../api/agents");
const response=(body)=>({ok:true,status:200,json:async()=>body,text:async()=>JSON.stringify(body)});
// Stored assignment says OpenRouter; LIFECYCLE_AI_PROVIDER=gemini must win for every specialist agent.
const stored={revision:3,agents:{policy_analysis:{enabled:true,primary:{provider:"openrouter",model:"openai/gpt-4o-mini"},fallback:{provider:"openrouter",model:"openai/gpt-4o-mini"},prompt:"Keep it short."}}};
function fetchWith(calls){return async(url,opts)=>{const u=String(url);
 if(u.startsWith("https://redis.test")){const body=JSON.parse(opts.body);if(body[0]==="GET")return response({result:JSON.stringify(stored)});return response({result:"OK"});}
 calls.push({url:u,opts});if(u.includes("generativelanguage"))return response({candidates:[{content:{parts:[{text:JSON.stringify({summary:"Program checks pass",findings:["Dates valid"],nextActions:["Load to SAP"]})}]}}]});
 return response({},false);};}
const base={UPSTASH_REDIS_REST_URL:"https://redis.test",UPSTASH_REDIS_REST_TOKEN:"t",OPENROUTER_API_KEY:"or",GEMINI_API_KEY:"gm"};
test("LIFECYCLE_AI_PROVIDER=gemini overrides a stored OpenRouter assignment",async()=>{
 const calls=[];const r=await api.invoke("policy_analysis","synthetic handoff",{env:{...base,LIFECYCLE_AI_PROVIDER:"gemini"},fetchImpl:fetchWith(calls)});
 assert.equal(r.mode,"AI_PROPOSAL");assert.equal(calls.length,1);assert.match(calls[0].url,/generativelanguage/);assert.match(calls[0].url,/gemini-2\.5-flash/);
 assert.match(JSON.stringify(JSON.parse(calls[0].opts.body)),/Keep it short\./,"stored prompt still applies");
});
test("GEMINI_MODEL picks the Gemini model under the switch",async()=>{
 const calls=[];await api.invoke("policy_analysis","synthetic handoff",{env:{...base,LIFECYCLE_AI_PROVIDER:"gemini",GEMINI_MODEL:"gemini-2.0-flash"},fetchImpl:fetchWith(calls)});
 assert.match(calls[0].url,/gemini-2\.0-flash/);
});
test("without the switch the stored assignment still decides",async()=>{
 const calls=[];const r=await api.invoke("policy_analysis","synthetic handoff",{env:base,fetchImpl:fetchWith(calls)});
 assert.ok(calls.every(c=>!c.url.includes("generativelanguage")));assert.equal(r.mode,"DETERMINISTIC_FALLBACK");
});
test("a disabled agent stays disabled under the switch",async()=>{
 const off={...stored,agents:{policy_analysis:{...stored.agents.policy_analysis,enabled:false}}};
 const calls=[];const f=async(u,o)=>String(u).startsWith("https://redis.test")?response({result:JSON.stringify(off)}):(calls.push(u),response({},false));
 const r=await api.invoke("policy_analysis","x",{env:{...base,LIFECYCLE_AI_PROVIDER:"gemini"},fetchImpl:f});assert.equal(r.reason,"AGENT_DISABLED");assert.equal(calls.length,0);
});
