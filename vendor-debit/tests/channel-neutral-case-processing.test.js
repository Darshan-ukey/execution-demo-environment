"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {cases}=require("../fixtures/structured-synthetic-cases.json");
const common=require("../core/channel-neutral-case-processing");
const workflow=require("../core/workflow-runtime");
const docs=cases.S1.documents.map(d=>d.ref);
const submission=(channel,caseId,opts={})=>common.register({
 channel,caseId,sourceId:channel+"-PO-445",
 batch:{...structuredClone(cases.S1),caseId},
 verifiedSourceRefs:opts.verified===false?[]:cases.S1.documents.map(d=>d.ref)
});
let k=0;const action=(s,type,more={})=>({
 type,key:"QA-DECISION-"+(++k),expectedVersion:s.version,actor:"QA Human Processor",
 role:"processor",rationale:"Examined original PO, invoice and receipt source references.",...more
});
test("A common engine processes manual, email and Excel submissions with equivalent rules and a mandatory human posting hold",()=>{
 const states=["MANUAL","EMAIL","EXCEL"].map((channel,i)=>submission(channel,"VD-COMMON-"+i));
 for(const [i,s] of states.entries()){
  assert.equal(s.stage,"POSTING_HUMAN_REQUIRED");
  assert.equal(s.origin.channel,["MANUAL","EMAIL","EXCEL"][i]);
  assert.equal(s.runtime.status,"POSTING_HUMAN_REQUIRED");
  assert.equal(s.runtime.snapshot.record.state.debit,"VALIDATED");
  assert.ok(!s.runtime.snapshot.record.events.some(x=>x.type==="ISSUE_MOCK_DEBIT"));
  assert.equal(common.project(s).financialPosting.required,true);
  assert.equal(common.project(s).handoff.fiveQuestions.humanDecision,"Review and explicitly authorize MOCK posting");
 }
 assert.equal(new Set(states.map(s=>s.runtime.snapshot.resolution.rule.id)).size,1);
});
test("Email with only unverified text holds; human source correction resumes same engine, not a Gmail-specific flow",()=>{
 let s=common.register({channel:"EMAIL",caseId:"VD-EMAIL-RESUME",sourceId:"gmail-id-918",
  candidate:{claimType:"SHORTAGE",quantity:5},verifiedSourceRefs:[]});
 assert.equal(s.stage,"INTAKE_HOLD");
 assert.equal(s.runtime,null);
 s=common.applyHuman(s,action(s,"CORRECT_EVIDENCE",{
  batch:{...structuredClone(cases.S1),caseId:s.caseId},
  verifiedSourceRefs:docs
 }));
 assert.equal(s.stage,"POSTING_HUMAN_REQUIRED");
 assert.equal(s.runtime.snapshot.record.state.debit,"VALIDATED");
 assert.ok(s.events.some(e=>e.type==="HUMAN_CORRECT_EVIDENCE"));
 assert.equal(s.origin.sourceId,"gmail-id-918");
 assert.equal(s.version,1);
});
test("Verified trade documents are mandatory before posting even if deterministic validation passes",()=>{
 let s=submission("MANUAL","VD-MANUAL-EVIDENCE",{verified:false});
 assert.equal(s.stage,"EVIDENCE_HOLD");
 assert.equal(s.runtime.status,"POSTING_HUMAN_REQUIRED","Underlying checks can run before human evidence verification");
 assert.throws(()=>common.applyHuman(s,action(s,"AUTHORIZE_MOCK_POSTING",{role:"financial_processor"})),/POSTING_GATE_NOT_PENDING/);
 s=common.applyHuman(s,action(s,"VERIFY_EVIDENCE",{verifiedSourceRefs:docs}));
 assert.equal(s.stage,"POSTING_HUMAN_REQUIRED");
});
test("Only an authorized human posts a mock debit, with stale version protection and post-vendor AP handoff",()=>{
 let s=submission("EXCEL","VD-XLSX-POSTING");
 assert.throws(()=>common.applyHuman(s,action(s,"AUTHORIZE_MOCK_POSTING")) ,/POSTING_HUMAN_ROLE_REQUIRED/);
 assert.throws(()=>common.applyHuman(s,action(s,"AUTHORIZE_MOCK_POSTING",{role:"financial_processor",expectedVersion:9})),/STALE_CASE_VERSION/);
 const cmd=action(s,"AUTHORIZE_MOCK_POSTING",{role:"financial_processor"});
 s=common.applyHuman(s,cmd);
 assert.equal(s.stage,"AWAIT_VENDOR");
 assert.equal(s.runtime.snapshot.record.state.debit,"ISSUED_MOCK");
 assert.equal(s.runtime.postingAuthorization.role,"financial_processor");
 assert.equal(common.project(s).financialPosting.type,"MOCK_ONLY");
 assert.equal(common.project(s).financialPosting.authorized,true);
 assert.deepEqual(common.applyHuman(s,cmd),s,"Idempotency key replay does not duplicate the posting");
 assert.throws(()=>common.applyHuman(s,action(s,"AUTHORIZE_MOCK_POSTING",{role:"financial_processor"})),/POSTING_GATE_NOT_PENDING/);
 assert.throws(()=>common.applyHuman(s,action(s,"NO_CLAIM_REQUIRED")),/NO_CLAIM_DISPOSITION_NOT_ELIGIBLE/);
 s=common.applyHuman(s,action(s,"RECORD_VENDOR_RESPONSE",{role:"specialist",outcome:"ACCEPT",reference:"VENDOR-ACK-001"}));
 assert.equal(s.stage,"AP_HANDED_OVER");
 assert.ok(s.events.some(e=>e.type==="HUMAN_AUTHORIZE_MOCK_POSTING"));
});
test("Missing policy and contradictory evidence block, rather than produce invented automated financial results",()=>{
 const caseId="VD-UNRESOLVED-RULE";
 const bad={...structuredClone(cases.S5),caseId};
 const state=common.register({channel:"MANUAL",sourceId:"manual-unresolved-S5",caseId,
  batch:bad,verifiedSourceRefs:bad.documents.map(x=>x.ref)});
 assert.equal(state.stage,"RULE_OR_POLICY_HOLD");
 assert.equal(state.runtime.snapshot.record.state.debit!=="ISSUED_MOCK",true);
 assert.throws(()=>common.applyHuman(state,action(state,"AUTHORIZE_MOCK_POSTING",{role:"financial_processor"})),/POSTING_GATE_NOT_PENDING/);
});
test("Existing scenario engine behavior retained until scenario posting is migrated under the same control",()=>{
 const demo=workflow.start(structuredClone(cases.S1));
 const controlled=workflow.start(structuredClone(cases.S1),{humanPostingRequired:true,sourceChannel:"MANUAL"});
 assert.equal(demo.status,"AWAIT_VENDOR");
 assert.equal(controlled.status,"POSTING_HUMAN_REQUIRED");
});
test("Human no-claim terminates without ever reaching posting, while invalid source channel is rejected",()=>{
 let state=common.register({channel:"MANUAL",caseId:"VD-NO-CLAIM-001",sourceId:"manual-claim-001"});
 state=common.applyHuman(state,action(state,"NO_CLAIM_REQUIRED"));
 assert.equal(state.stage,"CLOSED");
 assert.equal(common.project(state).financialPosting.authorized,false);
 assert.throws(()=>common.register({channel:"GMAIL_ONLY",caseId:"VD-INVALID",sourceId:"id-123"}),/INVALID_INTAKE_CHANNEL/);
});


test("Operational closure requires recorded human mock posting and fully resolved vendor outcome",()=>{
 let s=submission("MANUAL","VD-CLOSE-COMPLETE");
 assert.throws(()=>common.applyHuman(s,action(s,"CLOSE_OPERATIONAL_CASE")),/OPERATIONAL_CLOSURE_NOT_ELIGIBLE/);
 s=common.applyHuman(s,action(s,"AUTHORIZE_MOCK_POSTING",{role:"financial_processor"}));
 assert.throws(()=>common.applyHuman(s,action(s,"CLOSE_OPERATIONAL_CASE")),/OPERATIONAL_CLOSURE_NOT_ELIGIBLE/);
 s=common.applyHuman(s,action(s,"RECORD_VENDOR_RESPONSE",{role:"specialist",outcome:"ACCEPT",reference:"VENDOR-ACK-CLOSE"}));
 assert.equal(s.stage,"AP_HANDED_OVER");
 s=common.applyHuman(s,action(s,"CLOSE_OPERATIONAL_CASE"));
 assert.equal(s.stage,"CLOSED");
 assert.equal(common.project(s).financialPosting.authorized,true);
 assert.equal(s.events.at(-1).type,"HUMAN_CLOSE_OPERATIONAL_CASE");
});
test("A human IMEI correction resumes the same governed dispute runtime, never inventing vendor acceptance",()=>{
 const batch={...structuredClone(cases.S2),caseId:"VD-IMEI-CYCLE"};
 let s=common.register({channel:"EMAIL",sourceId:"email-imei-001",caseId:batch.caseId,batch,
  verifiedSourceRefs:batch.documents.map(d=>d.ref)});
 assert.equal(s.stage,"RULE_OR_POLICY_HOLD");
 s=common.applyHuman(s,action(s,"SUPERVISOR_REVIEW",{role:"supervisor",approved:true}));
 assert.equal(s.stage,"POSTING_HUMAN_REQUIRED");
 s=common.applyHuman(s,action(s,"AUTHORIZE_MOCK_POSTING",{role:"financial_processor"}));
 s=common.applyHuman(s,action(s,"RECORD_VENDOR_RESPONSE",{
  role:"specialist",outcome:"REJECT",reference:"VENDOR-REJECT-IMEI"}));
 assert.equal(s.stage,"DISPUTE_INVESTIGATION");
 assert.throws(()=>common.applyHuman(s,action(s,"CORRECT_DISPUTE",{
  patch:{identifiers:{deviceIMEI:"MATCH",vendorIMEI:"MATCH",returnIMEI:"MATCH"}},sourceRefs:[]
 })),/DISPUTE_CORRECTION_SOURCE_REQUIRED/);
 s=common.applyHuman(s,action(s,"CORRECT_DISPUTE",{
  patch:{identifiers:{deviceIMEI:"MATCH",vendorIMEI:"MATCH",returnIMEI:"MATCH"}},
  sourceRefs:["SOURCE-IMEI-VERIFIED-002"]}));
 assert.ok(["AWAIT_VENDOR","RULE_OR_POLICY_HOLD","POSTING_HUMAN_REQUIRED"].includes(s.stage));
 assert.equal(s.events.at(-1).type,"HUMAN_CORRECT_DISPUTE");
 assert.notEqual(s.stage,"AP_HANDED_OVER","A source correction cannot fabricate vendor acceptance");
});
