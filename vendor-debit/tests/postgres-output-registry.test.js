"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");
test("output registry reads versioned synthetic AP output and approved communication without treating either as settlement",async()=>{
 const rows=[];
 const pool={async connect(){throw Error("NO_TRANSACTION_EXPECTED")},async query(sql,args){rows.push({sql,args});
  if(sql.includes("FROM vd_demo_replays"))return {rows:[{replay_revision:3,snapshot:{apPacket:{reference:"AP-QA-1",postingStatus:"NOT_POSTED",settlement:"EXTERNAL_UNCONFIRMED"}},updated_at:"2026-11-20"}]};
  if(sql.includes("FROM vd_gmail_outbox"))return {rows:[{approval_id:"approved-1",status:"APPROVED",recipient:"qa@example.invalid",subject:"Synthetic evidence request",created_at:"2026-11-20"}]};
  throw Error("UNEXPECTED_QUERY");
 }};
 const output=await new PostgresCaseLedger(pool,{workspaceId:"qa"}).listOutputs("VD-SYNTHETIC-01");
 assert.equal(output.outputs.length,2);assert.equal(output.outputs[0].version,3);
 assert.equal(output.outputs[0].status,"PREPARED_NOT_POSTED");
 assert.equal(output.outputs[0].financialPosting,false);
 assert.equal(output.outputs[1].externalSendConfirmed,false);
 assert.ok(rows.every(q=>q.args[0]==="qa"&&q.args[1]==="VD-SYNTHETIC-01"));
});
test("output registry rejects path manipulation and missing case ID",async()=>{
 const pool={connect(){}},store=new PostgresCaseLedger(pool);
 await assert.rejects(store.listOutputs("../case"),/INVALID_CASE_ID/);
});
