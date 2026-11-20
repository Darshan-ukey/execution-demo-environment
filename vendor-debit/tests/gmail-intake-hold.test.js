"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");
test("new Gmail correspondence goes to an evidence hold, never a validated debit",async()=>{
 const calls=[];
 const fake={async connect(){return {async query(sql,args=[]){
  calls.push({sql,args});
  if(sql.includes("FROM vd_cases c WHERE"))return {rows:[]};
  if(sql.startsWith("UPDATE vd_cases SET"))return {rows:[{status:"INTAKE_HOLD",message_count:1}]};
  return {rows:[]};
 },release(){}}}};
 const ledger=new PostgresCaseLedger(fake);
 const result=await ledger.ingestMessage({source:"GMAIL",messageId:"gmail-1234",vendor:"synthetic@example.com",subject:"INV-10000 discrepancy",body:"Please investigate invoice INV-10000",refs:{invoice:"INV-10000"},attachments:[{id:"attachment_1",name:"invoice.csv",mime:"text/csv",size:4,hash:"a".repeat(64),status:"HASHED"}]});
 assert.equal(result.caseStatus,"INTAKE_HOLD");
 assert.ok(calls.some(x=>x.sql.startsWith("INSERT INTO vd_cases")&&x.args[4]==="INTAKE_HOLD"));
 assert.ok(calls.some(x=>x.sql.startsWith("INSERT INTO vd_gmail_attachments")));
 assert.ok(calls.some(x=>x.sql.startsWith("INSERT INTO vd_events")&&x.args[2]==="INTAKE_EVIDENCE_REQUIRED"));
 assert.ok(calls.some(x=>x.sql.startsWith("INSERT INTO vd_task_snapshots")));
});
