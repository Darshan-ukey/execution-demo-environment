"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const {Pool}=require("pg");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");

// Genuine PostgreSQL test, not a mocked transport. Only the disposable CI
// PostgreSQL service is authorized; never substitute DATABASE_URL.
if(!process.env.VD_CI_DATABASE_URL){
 test.skip("Gmail-to-case PostgreSQL acceptance needs disposable VD_CI_DATABASE_URL",()=>{});
}else{
 test("Gmail persistence, 5-mail correlation, human task closure, history and financial controls",async()=>{
  const pool=new Pool({connectionString:process.env.VD_CI_DATABASE_URL,max:2,connectionTimeoutMillis:5000});
  const workspace="uat_"+crypto.randomBytes(6).toString("hex");
  try{
   const folder=path.resolve(__dirname,"../db");
   const files=fs.readdirSync(folder).filter(n=>/^\d{3}_[\w-]+\.sql$/.test(n)&&!/rollback|undo|down|seed|test/i.test(n)).sort();
   assert.ok(files.length>0,"Migrations required");
   for(const file of files)await pool.query(fs.readFileSync(path.join(folder,file),"utf8"));
   const store=new PostgresCaseLedger(pool,{workspaceId:workspace});
   const subject="Vendor debit shortage PO 2026-QA";
   const msg=(id,vendor,po,thread)=>({source:"GMAIL",messageId:id,vendor,subject,body:"Quantity shortage: ordered 100; received 95. No verified trade documents supplied.",refs:{purchaseOrder:po},threadId:thread,sentAt:"2026-11-23T05:30:00.000Z"});
   const messages=[
    msg("uat-1","UAT Vendor A","PO-A","uat-thread-a"),
    msg("uat-2","UAT Vendor A","PO-A","uat-thread-a"),
    msg("uat-3","UAT Vendor A","PO-B","uat-thread-b"),
    msg("uat-4","UAT Vendor A","PO-B","uat-thread-b"),
    msg("uat-5","UAT Vendor C","PO-C","uat-thread-c")
   ];
   const result=[];
   for(const m of messages)result.push(await store.ingestMessage(m));
   assert.deepEqual(result.map(x=>x.decision),["NEW_CASE","RELATED_MESSAGE","NEW_CASE","RELATED_MESSAGE","NEW_CASE"]);
   assert.equal(new Set(result.map(x=>x.caseId)).size,3);
   assert.equal(result[0].caseStatus,"INTAKE_HOLD");
   assert.equal(result[1].caseId,result[0].caseId);
   assert.equal(result[3].caseId,result[2].caseId);
   const duplicate=await store.ingestMessage(messages[0]);
   assert.equal(duplicate.decision,"DUPLICATE_DELIVERY");
   assert.equal(duplicate.caseId,result[0].caseId);

   const caseId=result[0].caseId;
   const before=await store.getCase(caseId);
   assert.equal(before.messages.length,2);
   assert.equal(before.tasks.filter(x=>x.state==="WAIT_HUMAN").length,1);
   assert.equal(before.tasks.filter(x=>x.state==="COMPLETED").length,1);
   await assert.rejects(store.closeGmailCase(caseId,{actor:"uat@example.test",rationale:"Close without a terminal review"}),/CLOSURE_REQUIRES_TERMINAL_HUMAN_REVIEW/);
   const pending=await store.reviewGmailCase(caseId,{actor:"uat@example.test",decision:"REQUEST_EVIDENCE",rationale:"Source receipt and purchase order have not been verified"});
   assert.equal(pending.terminal,false);
   assert.equal((await store.getCase(caseId)).tasks.some(x=>x.state==="WAIT_HUMAN"),true);
   const guarded=await assert.rejects(store.recordGmailAgentProposal(caseId,{
    actor:"uat@example.test",agent:"evidence",outcome:{mode:"AI_PROPOSAL",appliedActions:["POST_DEBIT"],requiresHumanReview:false}}),/AGENT_ACTION_NOT_ALLOWED/);
   const fallback=await store.recordGmailAgentProposal(caseId,{
    actor:"uat@example.test",agent:"evidence",
    outcome:{mode:"DETERMINISTIC_FALLBACK",reason:"PROVIDER_NOT_CONFIGURED",requiresHumanReview:true,appliedActions:[],
     proposal:{summary:"Review trade evidence manually",findings:[],nextActions:["Request supplier documents"]}},
    sourceMessageIds:["uat-1","uat-2"]});
   assert.equal(fallback.financialEffect,false);
   assert.equal(fallback.mode,"DETERMINISTIC_FALLBACK");
   const review=await store.reviewGmailCase(caseId,{actor:"uat@example.test",decision:"TEST_SCENARIO_COMPLETE",
    rationale:"Human reviewed this demonstration scenario without authorizing a debit or settlement"});
   assert.equal(review.terminal,true);
   assert.equal(review.resolvedTaskIds.length,1);
   assert.equal((await store.getCase(caseId)).tasks.some(x=>x.state==="WAIT_HUMAN"),false);
   const closed=await store.closeGmailCase(caseId,{actor:"uat@example.test",
    rationale:"Demonstration review complete; no financial action or AP settlement occurred"});
   assert.equal(closed.status,"CLOSED");
   const after=await store.getCase(caseId);
   assert.equal(after.status,"CLOSED");
   assert.equal(after.messages.length,2,"Message provenance retained");
   assert.equal(after.tasks.filter(t=>t.state==="COMPLETED").length,2);
   assert.equal((await store.closeGmailCase(caseId,{actor:"uat@example.test",rationale:"Previously reviewed demo case remains closed"})).idempotent,true);
   const twin=await store.caseTwin(caseId);
   const types=twin.events.map(e=>e.type);
   for(const required of ["CASE_CREATED","EMAIL_INDEXED","INTAKE_EVIDENCE_REQUIRED","AGENT_CASE_PROPOSAL","HUMAN_CASE_REVIEWED","HUMAN_TASK_RESOLVED","CASE_CLOSED"])
    assert.ok(types.includes(required),"Missing event "+required);
   assert.equal(types.some(type=>type.startsWith("MOCK_POSTING")),false);
   const stillDuplicate=await store.ingestMessage(messages[0]);
   assert.equal(stillDuplicate.decision,"DUPLICATE_DELIVERY");
   const followup=await store.ingestMessage(msg("uat-6","UAT Vendor A","PO-A","uat-thread-a"));
   assert.equal(followup.decision,"HUMAN_REVIEW","A closed case may not reopen silently");
   assert.notEqual(followup.caseId,caseId);
   const counts=await pool.query("SELECT count(*) AS all, count(*) FILTER(WHERE status='CLOSED') AS history FROM vd_cases WHERE workspace_id=$1",[workspace]);
   assert.equal(Number(counts.rows[0].history),1);
   assert.equal(Number(counts.rows[0].all),4);
  }finally{await pool.end();}
 });
}