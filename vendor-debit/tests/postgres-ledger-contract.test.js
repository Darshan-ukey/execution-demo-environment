"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");
const {message}=require("../core/communication-index");
const sample={messageId:"pg-001",source:"EMAIL",vendor:"Vendor Alpha",subject:"Claim INV-42",body:"Please acknowledge vendor debit",refs:{invoice:"INV-42"}};
function fakePool({duplicate=false,failOn=""}={}){
 const calls=[];let released=false;
 const c={async query(sql,args=[]){
  calls.push({sql,args});if(failOn&&sql.includes(failOn))throw Error("SIMULATED_DB_FAILURE");
  if(sql.startsWith("SELECT case_id,content_hash FROM vd_messages"))return {rows:duplicate?[{case_id:"VD-OLD",content_hash:message(sample).hash}]:[]};
  if(sql.includes("FROM vd_cases c WHERE"))return {rows:[]};
  if(sql.startsWith("UPDATE vd_cases SET"))return {rows:[{message_count:1,status:"OPEN"}]};
  if(sql.startsWith("SELECT case_id FROM vd_cases"))return {rows:[{case_id:"VD-CASE-1"}]};
  if(sql.startsWith("SELECT state FROM vd_task_snapshots"))return {rows:[]};
  return {rows:[]};
 },release(){released=true}};
 return {pool:{async connect(){return c}},calls,released:()=>released};
}
test("Postgres ingest contract locks source and vendor, writes events and commits on one client",async()=>{
 const f=fakePool(),ledger=new PostgresCaseLedger(f.pool);
 const out=await ledger.ingestMessage(sample);
 assert.equal(out.decision,"NEW_CASE");assert.equal(out.persistence,"POSTGRES");
 assert.equal(f.calls[0].sql,"BEGIN");assert.equal(f.calls.at(-1).sql,"COMMIT");
 assert.equal(f.calls.filter(x=>x.sql.includes("pg_advisory_xact_lock")).length,2);
 assert.equal(f.calls.filter(x=>x.sql.startsWith("INSERT INTO vd_events")).length,2);
 assert.equal(f.calls.filter(x=>x.sql.startsWith("INSERT INTO vd_messages")).length,1);assert.ok(f.released());
});
test("Postgres duplicate delivery is idempotent",async()=>{
 const f=fakePool({duplicate:true});
 const r=await new PostgresCaseLedger(f.pool).ingestMessage(sample);
 assert.equal(r.decision,"DUPLICATE_DELIVERY");assert.equal(r.caseId,"VD-OLD");
 assert.equal(f.calls.some(x=>x.sql.startsWith("INSERT INTO vd_messages")),false);
 assert.equal(f.calls.at(-1).sql,"COMMIT");
});
test("Postgres storage failure rolls back and releases the same client",async()=>{
 const f=fakePool({failOn:"INSERT INTO vd_messages"});
 await assert.rejects(()=>new PostgresCaseLedger(f.pool).ingestMessage(sample),/SIMULATED_DB_FAILURE/);
 assert.equal(f.calls.at(-1).sql,"ROLLBACK");assert.ok(f.released());
});
test("Postgres task integration persists a replay snapshot plus journal event",async()=>{
 const f=fakePool(),ledger=new PostgresCaseLedger(f.pool);
 const x=await ledger.executeTask("VD-CASE-1",{type:"PROPOSE",key:"task-1",taskId:"T-1",agentId:"evidence",actor:"ORCHESTRATOR",inputRefs:["INV-1"]});
 assert.equal(x.version,1);assert.equal(x.tasks[0].agentId,"evidence");
 assert.ok(f.calls.some(c=>c.sql.includes("INSERT INTO vd_task_snapshots")));
 assert.ok(f.calls.some(c=>c.sql.includes("INSERT INTO vd_events")));
});
