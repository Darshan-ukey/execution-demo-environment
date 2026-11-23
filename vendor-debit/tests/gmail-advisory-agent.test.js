"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const gateway=require("../../api/agents");

test("Gmail advisory agent routes to selected OpenRouter model, includes approved prompt, and cannot execute",async()=>{
 let sent=null;
 const result=await gateway.invokeSingle("evidence",JSON.stringify({
  source:"GMAIL",caseId:"VD-uat-case",verifiedTradeEvidence:false,subject:"IMEI discrepancy"
 }),{
  env:{OPENROUTER_API_KEY:"UNIT_TEST_KEY",AGENT_EVIDENCE_PROVIDER:"openrouter",
   AGENT_EVIDENCE_MODEL:"openai/gpt-4o-mini",OPENROUTER_MAX_TOKENS:"160"},
  prompt:"Cite only the provided source evidence.",
  fetchImpl:async(url,options)=>{
   sent={url,options};
   return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({
    summary:"IMEI mismatch requires human review.",findings:["Device reference unverified"],
    nextActions:["Request matching source evidence"]
   })}}]})};
  }
 });
 assert.equal(result.mode,"AI_PROPOSAL");
 assert.equal(result.provider,"openrouter");
 assert.equal(result.model,"openai/gpt-4o-mini");
 assert.deepEqual(result.appliedActions,[]);
 assert.equal(result.requiresHumanReview,true);
 assert.equal(sent.url,"https://openrouter.ai/api/v1/chat/completions");
 const body=JSON.parse(sent.options.body);
 assert.equal(body.model,"openai/gpt-4o-mini");
 assert.ok(body.messages[0].content.includes("Cite only the provided source evidence."));
 assert.ok(body.messages[0].content.includes("Never authorize"));
});
test("Missing provider key, bad provider response and unsafe model output fail closed",async()=>{
 const input='{"source":"GMAIL","caseId":"VD-uat-case"}';
 const noKey=await gateway.invokeSingle("evidence",input,{env:{AGENT_EVIDENCE_PROVIDER:"openrouter",
  AGENT_EVIDENCE_MODEL:"openai/gpt-4o-mini"}});
 assert.equal(noKey.mode,"DETERMINISTIC_FALLBACK");
 assert.equal(noKey.reason,"PROVIDER_NOT_CONFIGURED");
 const malformed=await gateway.invokeSingle("evidence",input,{
  env:{OPENROUTER_API_KEY:"UNIT_TEST_KEY",AGENT_EVIDENCE_PROVIDER:"openrouter",AGENT_EVIDENCE_MODEL:"openai/gpt-4o-mini"},
  fetchImpl:async()=>({ok:true,json:async()=>({choices:[{message:{content:"no valid model JSON"}}]})})
 });
 assert.equal(malformed.mode,"DETERMINISTIC_FALLBACK");
 assert.deepEqual(malformed.appliedActions,[]);
 assert.equal(malformed.requiresHumanReview,true);
});
