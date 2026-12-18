'use strict';
// Newer Gemini models think before answering. The app asks for the lowest thinking level, leaves room for the answer and waits long enough.
const test=require('node:test'),assert=require('node:assert/strict');
const {geminiThinking,GEMINI_TIMEOUT_MS}=require('../core/ai-provider-setting');
const api=require('../../api/agents'),{callModel}=require('../core/lifecycle-extraction'),steps=require('../core/lifecycle-steps');
const env={LIFECYCLE_AI_PROVIDER:'gemini',GEMINI_MODEL:'gemini-3.8-flash',GEMINI_API_KEY:'test-key',AI_ENABLED:'true'};
const answer=(text,extra={})=>({ok:true,status:200,json:async()=>({candidates:[{content:{parts:[{text}]},finishReason:'STOP'}],usageMetadata:{thoughtsTokenCount:120,candidatesTokenCount:80},...extra})});
const good=JSON.stringify({summary:'Programme checks pass',findings:['Dates valid'],nextActions:['Load to SAP']});

test('each Gemini model gets the lowest thinking setting it accepts',()=>{
 assert.deepEqual(geminiThinking('gemini-3.8-flash'),{thinkingLevel:'low'});
 assert.deepEqual(geminiThinking('gemini-3.7-flash'),{thinkingLevel:'low'});
 assert.deepEqual(geminiThinking('gemini-3.5-flash'),{thinkingLevel:'minimal'});
 assert.deepEqual(geminiThinking('gemini-3-flash-preview'),{thinkingLevel:'minimal'});
 assert.deepEqual(geminiThinking('gemini-3.5-flash-lite'),{thinkingLevel:'minimal'});
 assert.deepEqual(geminiThinking('gemini-3.1-pro-preview'),{thinkingLevel:'low'});
 assert.deepEqual(geminiThinking('gemini-2.5-flash'),{thinkingBudget:0});
 assert.deepEqual(geminiThinking('gemini-2.5-pro'),{thinkingBudget:128});
 assert.equal(geminiThinking('gemini-2.0-flash'),null);
});

test('an agent call on Gemini 3.8 Flash asks for low thinking, enough room for a short answer and a capped wait',async()=>{
 const sent=[];const out=await api.invokeSingle('policy_analysis',JSON.stringify({programme:'PRG-AST-1'}),{env,fetchImpl:async(url,o)=>{sent.push(JSON.parse(o.body));return answer(good);}});
 assert.equal(out.mode,'AI_PROPOSAL',JSON.stringify(out));
 assert.equal(sent.length,1);
 assert.deepEqual(sent[0].generationConfig.thinkingConfig,{thinkingLevel:'low'});
 assert.ok(sent[0].generationConfig.maxOutputTokens>=1024&&sent[0].generationConfig.maxOutputTokens<=2048,'a step answer is short, so a smaller cap keeps the call fast');
 assert.ok(GEMINI_TIMEOUT_MS>12000&&GEMINI_TIMEOUT_MS<60000,'inside the 60 second function limit');
 assert.equal(require('../core/ai-provider-setting').GEMINI_AGENT_TIMEOUT_MS,20000,'an agent step waits at most 20 s per call');
});

test('if Gemini rejects the thinking setting, the same request goes once more without it',async()=>{
 const sent=[];const out=await api.invokeSingle('policy_analysis',JSON.stringify({programme:'PRG-AST-1'}),{env,fetchImpl:async(url,o)=>{const b=JSON.parse(o.body);sent.push(b);return b.generationConfig.thinkingConfig?{ok:false,status:400,json:async()=>({error:{code:400}})}:answer(good);}});
 assert.equal(out.mode,'AI_PROPOSAL');
 assert.equal(sent.length,2);
 assert.equal(sent[1].generationConfig.thinkingConfig,undefined);
});

test('a cut-off Gemini answer is named in plain words',async()=>{
 const out=await api.invokeSingle('policy_analysis',JSON.stringify({programme:'PRG-AST-1'}),{env,fetchImpl:async()=>answer('{"summary":"Programme che',{candidates:[{content:{parts:[{text:'{"summary":"Programme che'}]},finishReason:'MAX_TOKENS'}]})});
 assert.equal(out.reason,'PROVIDER_OR_SCHEMA_ERROR');
 assert.equal(out.diagnostic.finishReason,'MAX_TOKENS');
 assert.match(steps.fixText('PROVIDER_OR_SCHEMA_ERROR',out.diagnostic),/ran out of room/);
 assert.match(steps.whyText({error:'AGENT_PROVIDER_OR_SCHEMA_ERROR',diagnostic:{failure:'TIMEOUT',timeoutMs:45000}}),/did not answer within 45 seconds/);
 assert.match(steps.fixText('PROVIDER_OR_SCHEMA_ERROR',{failure:'TIMEOUT'}),/retries once by itself/);
});

test('reading the email on Gemini also asks for low thinking and more room',async()=>{
 const sent=[];await callModel({prompt:'Extract',body:'pricingMode: DELTA'},{env,fetchImpl:async(url,o)=>{sent.push(JSON.parse(o.body));return answer(JSON.stringify({fields:{}}));}});
 assert.deepEqual(sent[0].generationConfig.thinkingConfig,{thinkingLevel:'low'});
 assert.ok(sent[0].generationConfig.maxOutputTokens>=8192);
});
