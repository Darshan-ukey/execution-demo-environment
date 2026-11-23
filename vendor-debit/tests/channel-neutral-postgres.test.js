"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const {Pool}=require("pg");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");
const {cases}=require("../fixtures/structured-synthetic-cases.json");
const docs=cases.S1.documents.map(d=>d.ref);
async function isolatedDatabase(){
 const schema="vd_ci_"+crypto.randomBytes(6).toString("hex");
 const admin=new Pool({connectionString:process.env.VD_CI_DATABASE_URL,max:1});
 await admin.query('CREATE SCHEMA "'+schema+'"');
 const pool=new Pool({connectionString:process.env.VD_CI_DATABASE_URL,
  options:"-c search_path="+schema+",public",max:2,connectionTimeoutMillis:5000});
 const current=await pool.query("SELECT current_schema() AS schema");
 assert.equal(current.rows[0].schema,schema,"Must migrate only inside isolated UAT schema");
 return {pool,cleanup:async()=>{await pool.end();await admin.query('DROP SCHEMA "'+schema+'" CASCADE');await admin.end();}};
}

let k=0;const action=(p,type,rest={})=>({
 type,key:"VD-PG-UAT-"+(++k),actor:"QA Human Processor",role:"processor",
 rationale:"Manually verified the original trade documents and signed the decision.",
 expectedVersion:p.version,...rest
});
if(!process.env.VD_CI_DATABASE_URL){
 test.skip("Common engine PostgreSQL acceptance requires disposable VD_CI_DATABASE_URL",()=>{});
}else{
 test("Manual and Excel use the same persisted case/workstep rules, require independent human mock posting and preserve history",async()=>{
  const {pool,cleanup}=await isolatedDatabase();
  const workspace="common_"+crypto.randomBytes(5).toString("hex");
  try{
   const folder=path.resolve(__dirname,"../db");
   for(const file of fs.readdirSync(folder).filter(x=>/^\d{3}_[\w-]+\.sql$/.test(x)&&!/rollback|down|seed|test/.test(x)).sort())
    await pool.query(fs.readFileSync(path.join(folder,file),"utf8").replaceAll("public.",""));
   const store=new PostgresCaseLedger(pool,{workspaceId:workspace});
   for(const channel of ["MANUAL","EXCEL"]){
    const id="VD-"+channel+"-PG-001",batch={...structuredClone(cases.S1),caseId:id};
    let p=await store.startCaseProcessing({channel,sourceId:channel+"-SOURCE-001",caseId:id,batch,
     verifiedSourceRefs:docs,actor:"CI INTAKE"});
    assert.equal(p.stage,"POSTING_HUMAN_REQUIRED");
    assert.equal(p.origin.channel,channel);
    assert.equal(p.financialPosting.authorized,false);
    assert.equal(p.handoff.role,"financial_processor");
    assert.equal((await store.getCase(id)).execution.stage,"POSTING_HUMAN_REQUIRED");
    assert.equal((await store.caseTwin(id)).taskSnapshot.tasks.some(t=>t.state==="WAIT_HUMAN"),true);
    const replay=await store.startCaseProcessing({channel,sourceId:channel+"-SOURCE-001",caseId:id,batch,
     verifiedSourceRefs:docs,actor:"CI INTAKE"});
    assert.equal(replay.idempotent,true);
    await assert.rejects(store.advanceCaseProcessing(id,action(p,"AUTHORIZE_MOCK_POSTING")),/POSTING_HUMAN_ROLE_REQUIRED/);
    await assert.rejects(store.advanceCaseProcessing(id,action(p,"AUTHORIZE_MOCK_POSTING",{role:"financial_processor",expectedVersion:222})),/STALE_CASE_VERSION/);
    p=await store.advanceCaseProcessing(id,action(p,"AUTHORIZE_MOCK_POSTING",{role:"financial_processor"}));
    assert.equal(p.stage,"AWAIT_VENDOR");
    assert.equal(p.financialPosting.authorized,true);
    assert.equal(p.financialPosting.type,"MOCK_ONLY");
    assert.equal((await store.caseTwin(id)).taskSnapshot.tasks.some(t=>t.state==="WAIT_HUMAN"),false);
    await assert.rejects(store.advanceCaseProcessing(id,action(p,"AUTHORIZE_MOCK_POSTING",{role:"financial_processor"})),/POSTING_GATE_NOT_PENDING/);
    p=await store.advanceCaseProcessing(id,action(p,"RECORD_VENDOR_RESPONSE",{
     role:"specialist",outcome:"ACCEPT",reference:"VENDOR-RESPONSE-001"}));
    assert.equal(p.stage,"AP_HANDED_OVER");
    const details=await store.getCase(id);
    assert.equal(details.execution.stage,"AP_HANDED_OVER");
    assert.equal(details.events.some(e=>e.type==="COMMON_HUMAN_WORKSTEP"),true);
    const noFinancialExternal=await pool.query("SELECT count(*)::int AS real_postings FROM vd_events WHERE workspace_id=$1 AND case_id=$2 AND type='ERP_POSTED'",[workspace,id]);
    assert.equal(noFinancialExternal.rows[0].real_postings,0);
   }
   const incompleteId="VD-MANUAL-INCOMPLETE-PG";
   let waiting=await store.startCaseProcessing({channel:"MANUAL",sourceId:"MANUAL-MISSING-SOURCE-001",
    caseId:incompleteId,candidate:{vendor:"Vendor Alpha",claimType:"SHORTAGE",country:"SG"},batch:null,
    verifiedSourceRefs:[],actor:"CI INTAKE"});
   assert.equal(waiting.stage,"INTAKE_HOLD");
   assert.equal((await store.getCase(incompleteId)).execution.blocker,"STRUCTURED_TRADE_DOCUMENTS_REQUIRED");
   waiting=await store.advanceCaseProcessing(incompleteId,action(waiting,"CORRECT_EVIDENCE",{
    batch:{...structuredClone(cases.S1),caseId:incompleteId},verifiedSourceRefs:docs}));
   assert.equal(waiting.stage,"POSTING_HUMAN_REQUIRED");
   assert.equal(waiting.financialPosting.authorized,false);
  }finally{await cleanup();}
 });
 test("Gmail intake produces the same common execution and human correction resumes to financial gate",async()=>{
  const {pool,cleanup}=await isolatedDatabase();
  const workspace="mail_"+crypto.randomBytes(5).toString("hex");
  try{
   const folder=path.resolve(__dirname,"../db");
   for(const file of fs.readdirSync(folder).filter(x=>/^\d{3}_[\w-]+\.sql$/.test(x)&&!/rollback|down|seed|test/.test(x)).sort())
    await pool.query(fs.readFileSync(path.join(folder,file),"utf8").replaceAll("public.",""));
   const store=new PostgresCaseLedger(pool,{workspaceId:workspace});
   const ingest=await store.ingestMessage({source:"GMAIL",messageId:"gmail-test-intake-001",
    vendor:"Vendor Alpha",subject:"Shortage PO test",body:"Shortage 5 units reported; awaiting source trade documents.",
    threadId:"thread-0001",refs:{purchaseOrder:"PO-CI-001"}});
   assert.equal(ingest.decision,"NEW_CASE");
   const before=await store.getCase(ingest.caseId);
   assert.equal(before.execution.stage,"INTAKE_HOLD");
   // Simulate a pre-v1.3 live Gmail case without a common execution snapshot.
   // Re-enable source-neutral processing using the original provider message ID,
   // preserving recorded classification, human hold, and original email.
   await pool.query("UPDATE vd_task_snapshots SET state=state - 'execution' WHERE workspace_id=$1 AND case_id=$2",
    [workspace,ingest.caseId]);
   const activated=await store.startCaseProcessing({
    channel:"EMAIL",sourceId:"gmail-test-intake-001",caseId:ingest.caseId,
    candidate:{vendor:"Vendor Alpha",claimType:"SHORTAGE"},verifiedSourceRefs:[],actor:"CI Authorized Gmail Operator"});
   assert.equal(activated.stage,"INTAKE_HOLD");
   const restored=await store.getCase(ingest.caseId);
   assert.equal(restored.messages.length,1);
   assert.equal(restored.tasks.filter(t=>t.agentId==="intake").length,1,"Original deterministic classification retained");
   assert.equal(restored.tasks.filter(t=>t.state==="WAIT_HUMAN").length,1,"Original human review hold retained");
   assert.equal((await store.startCaseProcessing({
    channel:"EMAIL",sourceId:"gmail-test-intake-001",caseId:ingest.caseId,
    candidate:{vendor:"Vendor Alpha"},actor:"CI Authorized Gmail Operator"})).idempotent,true);

   assert.equal(before.execution.origin.channel,"EMAIL");
   assert.equal(before.tasks.filter(t=>t.state==="WAIT_HUMAN").length,1);
   let p=await store.advanceCaseProcessing(ingest.caseId,{
    type:"CORRECT_EVIDENCE",key:"GMAIL-PG-CORRECT-001",expectedVersion:0,
    actor:"Human Processor",role:"processor",
    rationale:"Verified purchase order, invoice and goods receipt against trade documentation.",
    batch:{...structuredClone(cases.S1),caseId:ingest.caseId},
    verifiedSourceRefs:docs});
   assert.equal(p.stage,"POSTING_HUMAN_REQUIRED");
   assert.equal(p.financialPosting.authorized,false);
   const after=await store.getCase(ingest.caseId);
   assert.equal(after.execution.stage,"POSTING_HUMAN_REQUIRED");
   assert.equal(after.tasks.some(t=>t.agentId==="evidence"&&t.state==="COMPLETED"),true);
   assert.equal(after.tasks.some(t=>t.state==="WAIT_HUMAN"&&t.handoffTo==="FINANCIAL_PROCESSOR"),true);
   assert.equal(after.messages.length,1,"Original email provenance must remain");
   p=await store.advanceCaseProcessing(ingest.caseId,{
    type:"AUTHORIZE_MOCK_POSTING",key:"GMAIL-PG-FINANCE-001",expectedVersion:p.version,
    actor:"Financial Reviewer",role:"financial_processor",
    rationale:"Authorized demonstration mock debit after reviewing source evidence."});
   assert.equal(p.stage,"AWAIT_VENDOR");
   assert.equal((await store.getCase(ingest.caseId)).execution.financialPosting.authorized,true);
  }finally{await cleanup();}
 });
}