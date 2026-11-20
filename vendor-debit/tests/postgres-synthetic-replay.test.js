"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");
const workbench=require("../../api/workbench");
function fakePool(existing=null){
 const calls=[],c={async query(sql,args=[]){
  calls.push({sql,args});
  if(sql.startsWith("SELECT scenario_key,actions"))return {rows:existing?[existing]:[]};
  return {rows:[],rowCount:1};
 },release(){}};
 return {pool:{async connect(){return c}},calls};
}
test("synthetic replay appends deterministic event journal and state transactionally",async()=>{
 const f=fakePool(),s=new PostgresCaseLedger(f.pool);
 const out=await s.persistSyntheticReplay({key:"S1",actions:[],expectedRevision:0});
 assert.equal(out.persistence,"POSTGRES_SYNTHETIC");assert.equal(out.externalFinancialWrites,false);
 assert.equal(f.calls[0].sql,"BEGIN");assert.equal(f.calls.at(-1).sql,"COMMIT");
 assert.ok(f.calls.some(c=>c.sql.startsWith("INSERT INTO vd_demo_replays")));
 assert.ok(f.calls.some(c=>c.sql.startsWith("INSERT INTO vd_events")));
});
test("replay repeats are idempotent without writing events",async()=>{
 const fixture=workbench.result("S1",[]);
 const f=fakePool({scenario_key:"S1",actions:[],replay_revision:1,event_count:fixture.events.length});
 const out=await new PostgresCaseLedger(f.pool).persistSyntheticReplay({key:"S1",actions:[]});
 assert.equal(out.idempotent,true);
 assert.equal(f.calls.some(c=>c.sql.startsWith("INSERT INTO vd_events")),false);
});
test("replay refuses stale revision and arbitrary custom fixture",async()=>{
 const f=fakePool({scenario_key:"S1",actions:[],replay_revision:4,event_count:0});
 await assert.rejects(new PostgresCaseLedger(f.pool).persistSyntheticReplay({key:"S1",actions:[{type:"VENDOR",outcome:"ACCEPT",reference:"REF-1"}],expectedRevision:1}),/STALE_REPLAY_REVISION/);
 await assert.rejects(new PostgresCaseLedger(f.pool).persistSyntheticReplay({key:"CUSTOM",actions:[]}),/INVALID_REPLAY_REQUEST/);
});
