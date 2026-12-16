"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const a=require("../core/fo-agent-contracts"),x=require("../core/fo-typed-extraction");
const config={revision:7,agents:a.defaults()};
config.agents.fo_extraction={...config.agents.fo_extraction,enabled:true,prompt:"Read source facts only",promptVersion:"fo-extract-test"};
const chunk={id:"P",sha256:"a".repeat(64),page:2,start:50,text:"Vendor: Example Vendor\nL001 VPN-A quantity 3 base 100.00 funding 12.50\n"};
const quote=chunk.text.split("\n")[1],fact=(value,quote,confidence=0.98)=>({value,quote,confidence});
function raw(){return {fields:{vendor_name:fact("Example Vendor","Vendor: Example Vendor")},lines:[{fields:{line_id:fact("L001",quote),vpn:fact("VPN-A",quote),quantity:fact("3",quote),base:fact("100.00",quote),funding:fact("12.50",quote)}}]};}
test("legacy configs preserve other agents; FO slots disabled by default",()=>{const legacy={intake:{enabled:true,prompt:"legacy"}};const c=a.mergeLegacy(legacy);assert.deepEqual(c.intake,legacy.intake);assert.equal(Object.keys(a.TASKS).length,7);assert.equal(c.fo_extraction.enabled,false);assert.throws(()=>a.resolve({revision:1,agents:c},"fo_extraction"),/NOT_ACTIVATED/);});
test("independent extraction config is pinned and versioned",()=>{const r=a.resolve(config,"fo_extraction");assert.equal(r.revision,7);assert.equal(r.promptVersion,"fo-extract-test");assert.equal(config.agents.fo_classification.enabled,false);});
test("decimal funding normalizes without floating money arithmetic",()=>{assert.equal(x.money("12.50"),1250);assert.equal(x.money("0.01"),1);assert.throws(()=>x.money("0.001"),/INVALID_MONEY/);});
test("typed extraction preserves exact source page and location",()=>{const r=x.validateFragment(raw(),chunk);assert.equal(r.lines[0].fields.funding.value,1250);assert.equal(r.lines[0].fields.funding.evidence.page,2);assert.equal(r.lines[0].fields.funding.evidence.start,50+chunk.text.indexOf(quote));});
test("unsupported model value cannot enter typed output",()=>{const r=raw();r.lines[0].fields.funding.value="19.25";assert.throws(()=>x.validateFragment(r,chunk),/VALUE_NOT_IN_QUOTE/);});
test("fabricated source quote rejected",()=>{const r=raw();r.fields.vendor_name.quote="Fake Vendor";assert.throws(()=>x.validateFragment(r,chunk),/UNGROUNDED/);});
test("missing and duplicate lines hold; low confidence visible",()=>{const r=raw();r.lines[0].fields.funding.confidence=.6;const v=x.validateFragment(r,chunk);const m=x.mergeFragments([v,v]);assert.equal(m.ready,false);assert(m.issues.some(i=>i.code==="DUPLICATE_SOURCE_LINE"));assert(m.issues.some(i=>i.code==="LOW_CONFIDENCE"));assert(m.issues.some(i=>i.code==="MISSING_SOURCE_FIELD"));});
test("101-line source retained across bounded fragments",()=>{const lines=Array.from({length:101},(_,i)=>"line "+i+" price 12.50");const c=x.chunkPages({id:"P",sha256:"b".repeat(64),pages:[{page:1,text:lines.join("\n")}]});assert(c.length>1);assert.equal(c.map(p=>p.text).join("").trim(),lines.join("\n"));assert(c.every(p=>p.text.length<=6000));});
test("typed model gateway records failed primary then configured fallback",async()=>{let calls=0;const runs=[];const r=await a.invokeTyped({task:"fo_extraction",config,system:x.PROMPT,body:chunk.text,validate:v=>x.validateFragment(v,chunk)},{env:{AI_ENABLED:"true",DATABASE_URL:"not-passed-to-gateway"},gateway:async(_q,{env})=>{assert.equal(env.DATABASE_URL,undefined);if(++calls===1)throw Error("TEST_PRIMARY_FAILURE");return {raw:raw(),model:"test-fallback"};},recordRun:async row=>{runs.push(row);return "RUN-"+runs.length;}});assert.equal(calls,2);assert.equal(r.execution.runId,"RUN-2");assert.equal(r.attempts[0].reason,"TEST_PRIMARY_FAILURE");assert.equal(runs[1].configRevision,7);assert.equal(runs[1].promptVersion,"fo-extract-test");});
test("control persona cannot issue a model-authorized action",async()=>{const c={revision:8,agents:a.defaults()};c.agents.fo_action.enabled=true;await assert.rejects(a.invokeTyped({task:"fo_action",config:c,system:"x",body:"x",validate:x=>x},{env:{AI_ENABLED:"true"}}),/CONTROL_TASK/);});

test("numeric substring inside a larger amount cannot support quantity",()=>{const r=raw();r.lines[0].fields.quantity.value="2";assert.throws(()=>x.validateFragment(r,chunk),/NUMERIC_QUOTE_NOT_EXACT/);});

test("failed extraction fragment is frozen with original version and failed attempt receipt",async()=>{
 let error;try{await x.extractOne({id:"SRC",sha256:"a".repeat(64),pages:[{page:1,text:chunk.text}]},config,{env:{AI_ENABLED:"true"},gateway:async()=>{throw Error("TEST_PROVIDER_FAILURE");},recordRun:async()=>"FAILED-RUN"});}catch(e){error=e;}
 assert.equal(error.message,"FO_MODEL_ATTEMPTS_FAILED");assert.equal(error.replayCandidates.length,1);const candidate=error.replayCandidates[0];
 assert.equal(candidate.original.configRevision,7);assert.equal(candidate.original.status,"FAILED");assert.equal(candidate.original.attempts.length,2);assert.equal(candidate.chunk.text.trim(),chunk.text.trim());
});
test("replay uses exact frozen input with current prompt and separately labelled telemetry",async()=>{
 const original=x.freezeFragment(chunk,config,{status:"FAILED",reason:"TEST_FAILURE"});const persisted=JSON.parse(JSON.stringify(original));
 persisted.chunk=Object.fromEntries(Object.entries(persisted.chunk).reverse());
 const revised=structuredClone(config);revised.revision=8;revised.agents.fo_extraction.promptVersion="fo-refined-test";const calls=[];
 const result=await x.replayFragment(persisted,revised,{env:{AI_ENABLED:"true"},gateway:async q=>{assert.equal(q.body,chunk.text);return {raw:raw(),model:"injected"};},recordRun:async row=>{calls.push(row);return "REPLAY-RUN";}});
 assert.equal(result.canAdvance,false);assert.equal(result.mode,"ISOLATED_REPLAY");assert.equal(result.configRevision,8);assert.equal(result.original.configRevision,7);assert.equal(calls[0].mode,"FO_REPLAY_AI_PROPOSAL");
 assert.equal(result.output.lines[0].fields.funding.value,1250);
 persisted.chunk.text+=" changed";
 await assert.rejects(x.replayFragment(persisted,revised,{env:{AI_ENABLED:"true"}}),/FO_REPLAY_INPUT_CHANGED/);
});
