"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const roles=require("../core/fo-agent-contracts"),review=require("../core/bo-agent-review"),admin=require("../../api/model-admin");
const env={VD_FO_OPERATIONAL_ENABLED:"true",VD_BO_AGENT_REVIEW_ENABLED:"true",AI_ENABLED:"true"};
function config(revision=1){const agents=roles.defaults(true);for(const id of Object.keys(roles.BO_TASKS))agents[id].enabled=true;return {revision,agents};}
test("BO model roles optional and independently versioned in existing config",()=>{
 const a=admin.defaultAgents(env);
 assert.equal(Object.keys(roles.BO_TASKS).length,3);
 for(const id of Object.keys(roles.BO_TASKS))assert.equal(a[id].enabled,false);
 assert.equal(Object.keys(admin.defaultAgents({...env,VD_BO_AGENT_REVIEW_ENABLED:"false"})).some(k=>k.startsWith("bo_")),false);
 assert.doesNotThrow(()=>admin.validateAgents(a,env));
});
test("BO review frozen input, exact findings, no action authority and isolated replay",async()=>{
 const c={stage:2,operational:{boPayment:{status:"WAIT_PAYMENT_EVIDENCE",observed:{observedPaidMinor:null}}}},f=review.freeze(c);
 assert.equal(f.task,"bo_payment_review");
 const rows=[],gateway=async({body})=>{const facts=JSON.parse(body).facts;return {raw:{priorityIds:facts.map(x=>x.id),reviewIds:facts.filter(x=>x.status==="WAIT"||x.status==="REVIEW").map(x=>x.id)}};};
 const out=await review.run(f,config(),{env,gateway,recordRun:async r=>{rows.push(r);return "RUN1";}});
 assert.equal(out.canAdvance,false);assert.equal(out.canPost,false);assert.equal(out.canSend,false);
 assert.equal(out.output.reviewIds.length,2);assert.equal(c.operational.boPayment.status,"WAIT_PAYMENT_EVIDENCE");
 const next=config(2);next.agents[f.task].promptVersion="bo-v2";
 const replay=await review.run({...f,original:out},next,{env,gateway:async({body})=>{const facts=JSON.parse(body).facts;return {raw:{priorityIds:facts.map(x=>x.id).reverse(),reviewIds:facts.map(x=>x.id)}};},recordRun:async r=>{rows.push(r);return "RUN2";}},true);
 assert.equal(replay.mode,"ISOLATED_REPLAY");assert.equal(replay.comparison.outputChanged,true);assert.equal(replay.configRevision,2);assert.equal(rows[1].mode,"BO_REPLAY_AI_PROPOSAL");
 const bad=structuredClone(f);bad.input.facts[0].value=99;await assert.rejects(review.run(bad,next),/BO_AGENT_FROZEN_INPUT_CHANGED/);
 assert.throws(()=>review.validate({priorityIds:["INVENTED"],reviewIds:[]},f.input.facts),/BO_AGENT_OUTPUT_SCOPE_INVALID/);
});
test("BO draft checks cannot introduce invented amounts or action fields",async()=>{
 const a=admin.defaultAgents(env);a.bo_claim_review.enabled=true;
 const result=await admin.testDraft({agent:"bo_claim_review",agents:a},env,async()=>({raw:{priorityIds:["B","A"],reviewIds:["B"]}}),async()=>"DRAFT-TEST");
 assert.equal(result.mode,"AI_PROPOSAL");assert.equal(result.canPost,false);assert.equal(result.published,false);assert.equal(result.proposal.findings.length,2);
 const fail=async()=>({raw:{priorityIds:["A","B"],reviewIds:[],amount:100000}});
 await assert.rejects(admin.testDraft({agent:"bo_claim_review",agents:a},env,fail,async()=>"FAIL"),/FO_MODEL_ATTEMPTS_FAILED/);
});
