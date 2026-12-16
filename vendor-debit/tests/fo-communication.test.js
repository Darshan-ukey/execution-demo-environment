"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {defaults}=require("../core/fo-agent-contracts");
const {missingFrom,validatePlan,draftClarification,replayClarification}=require("../core/fo-communication");
const missing={status:"HELD",code:"FO_EXTRACTION_REVIEW_REQUIRED",email:{issues:[{code:"MISSING_SOURCE_FIELD",field:"reseller_id"}]},document:{issues:[{code:"MISSING_SOURCE_FIELD",field:"approval_revision"}]}};
function config(){const c={revision:3,agents:defaults()};c.agents.fo_communication.enabled=true;return c;}
test("clarification distinguishes missing email/PDF fields from internal mismatches",()=>{
 const r=missingFrom(missing);assert.deepEqual(r.items.map(x=>x.key),["EMAIL:reseller_id","DOCUMENT:approval_revision"]);assert.equal(r.humanReview,false);
 const conflict=missingFrom({code:"FO_COMMERCIAL_REVIEW_REQUIRED",validation:{checks:[{id:"FUNDING:L1",result:"FAIL",expected:100,observed:200}]}});
 assert.equal(conflict.items.length,0);assert.equal(conflict.humanReview,true);
});
test("model cannot add new requested field, omit field or select a recipient",()=>{
 const {items}=missingFrom(missing);
 for(const r of [{keys:["EMAIL:reseller_id"],style:"DIRECT"},{keys:["EMAIL:reseller_id","DOCUMENT:unknown"],style:"DIRECT"},{keys:["EMAIL:reseller_id","DOCUMENT:approval_revision"],style:"DIRECT",recipient:"other@example.test"}])assert.throws(()=>validatePlan(r,items),/PLAN_INVALID/);
});
test("typed communication agent drafts precise missing fields without sending",async()=>{
 const runs=[];const draft=await draftClarification(missing,config(),{env:{AI_ENABLED:"true"},gateway:async()=>({raw:{keys:["DOCUMENT:approval_revision","EMAIL:reseller_id"],style:"POLITE"},model:"injected"}),recordRun:async row=>{runs.push(row);return "RUN-TEST";}});
 assert.equal(draft.mode,"AI_PROPOSAL");assert.equal(draft.autoEligible,true);assert.equal(draft.execution.runId,"RUN-TEST");assert.equal(runs[0].agent,"fo_communication");
 assert.match(draft.body,/approval revision \(approval document\)/);assert.match(draft.body,/reseller identifier \(request email\)/);
 assert.equal(draft.recipient,undefined);
});
test("model failure retains explicitly human-reviewed draft",async()=>{
 const draft=await draftClarification(missing,config(),{env:{AI_ENABLED:"true"},gateway:async()=>{throw Error("TEST_FAILURE");},recordRun:async()=>"RUN-FAIL"});
 assert.equal(draft.mode,"DETERMINISTIC_DRAFT");assert.equal(draft.autoEligible,false);assert.equal(draft.requiresHumanReview,true);
});
test("missing plus conflicting evidence never qualifies for auto-send",async()=>{
 const r=structuredClone(missing);r.email.issues.push({code:"CONFLICTING_SOURCE_FIELD",field:"currency"});
 const d=await draftClarification(r,config(),{env:{AI_ENABLED:"true"},gateway:async()=>({raw:{keys:["EMAIL:reseller_id","DOCUMENT:approval_revision"],style:"DIRECT"}}),recordRun:async()=>"RUN-TEST"});
 assert.equal(d.autoEligible,false);assert.equal(d.requiresHumanReview,true);
});

test("communication replay freezes original missing fields and has no send or advancement effect",async()=>{
 const original=await draftClarification(missing,config(),{env:{AI_ENABLED:"true"},gateway:async()=>{throw Error("TEST_FAILURE");},recordRun:async()=>"RUN-FAIL"});
 const candidate=JSON.parse(JSON.stringify(original.replayCandidate)),revised=config();revised.revision=4;revised.agents.fo_communication.promptVersion="revised-comm";
 const runs=[];const out=await replayClarification(candidate,revised,{env:{AI_ENABLED:"true"},gateway:async q=>{assert.equal(q.body,candidate.chunk.text);return {raw:{keys:["DOCUMENT:approval_revision","EMAIL:reseller_id"],style:"POLITE"}};},recordRun:async row=>{runs.push(row);return "RUN-REPLAY";}});
 assert.equal(out.canSend,false);assert.equal(out.canAdvance,false);assert.equal(out.original.configRevision,3);assert.equal(out.configRevision,4);assert.equal(out.comparison.outputChanged,true);assert.equal(original.autoEligible,false);assert.equal(runs[0].mode,"FO_REPLAY_AI_PROPOSAL");
 candidate.chunk.text+=" changed";await assert.rejects(replayClarification(candidate,revised),/FO_REPLAY_INPUT_CHANGED/);
});
