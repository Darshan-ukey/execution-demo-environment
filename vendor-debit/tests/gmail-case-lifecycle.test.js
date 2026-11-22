"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");

function mockedLedger({status="INTAKE_HOLD",review=null,gmail=true}={}){
 const log=[];
 const db={
  async query(sql,args=[]){
   log.push({sql,args});
   if(sql==="BEGIN"||sql==="COMMIT"||sql==="ROLLBACK")return {rows:[]};
   if(sql.includes("SELECT status FROM vd_cases"))return {rows:[{status}]};
   if(sql.includes("SELECT 1 FROM vd_messages"))return {rows:gmail?[{exists:1}]:[]};
   if(sql.includes("SELECT payload FROM vd_events"))return {rows:review?[{payload:{decision:review}}]:[]};
   return {rows:[]};
  },
  release(){}
 };
 return {ledger:new PostgresCaseLedger({connect:async()=>db},{workspaceId:"demo"}),log};
}
const id="VD-12345678-1234-1234-1234-123456789012";
test("review requires an actual Gmail case and meaningful disposition",async()=>{
 const {ledger,log}=mockedLedger();
 await assert.rejects(ledger.reviewGmailCase(id,{actor:"reviewer@example.com",rationale:"short",decision:"TEST_SCENARIO_COMPLETE"}),/REVIEW_RATIONALE_REQUIRED/);
 const result=await ledger.reviewGmailCase(id,{actor:"reviewer@example.com",rationale:"Test source evidence reviewed and assessed",decision:"TEST_SCENARIO_COMPLETE"});
 assert.equal(result.reviewed,true);
 assert.ok(log.some(x=>x.sql.includes("HUMAN_CASE_REVIEWED")||x.args.includes("HUMAN_CASE_REVIEWED")));
 assert.equal(log.at(-1).sql,"COMMIT");
});
test("cannot close without terminal human review",async()=>{
 const {ledger,log}=mockedLedger();
 await assert.rejects(ledger.closeGmailCase(id,{actor:"reviewer@example.com",rationale:"Evidence assessed for closure"}),/CLOSURE_REQUIRES_TERMINAL_HUMAN_REVIEW/);
 assert.ok(log.some(x=>x.sql==="ROLLBACK"));
 assert.equal(log.some(x=>x.sql.includes("UPDATE vd_cases SET status='CLOSED'")),false);
});
test("closed Gmail case retains an audit event and no settlement claim",async()=>{
 const {ledger,log}=mockedLedger({review:"NO_CLAIM_REQUIRED"});
 const result=await ledger.closeGmailCase(id,{actor:"reviewer@example.com",rationale:"No claim is required after evidence review"});
 assert.equal(result.status,"CLOSED");
 assert.ok(log.some(x=>x.sql.includes("UPDATE vd_cases SET status='CLOSED'")));
 const event=log.find(x=>x.args.includes("CASE_CLOSED"));
 assert.ok(event);
 assert.equal(JSON.parse(event.args.at(-1)).externalSettlement,false);
});
test("cannot close non-Gmail or previously closed cases twice",async()=>{
 const noGmail=mockedLedger({review:"NO_CLAIM_REQUIRED",gmail:false});
 await assert.rejects(noGmail.ledger.closeGmailCase(id,{actor:"reviewer@example.com",rationale:"No claim is required after evidence review"}),/NOT_GMAIL_CASE/);
 const closed=mockedLedger({status:"CLOSED"});
 const result=await closed.ledger.closeGmailCase(id,{actor:"reviewer@example.com",rationale:"Closed case review was already performed"});
 assert.equal(result.idempotent,true);
});
