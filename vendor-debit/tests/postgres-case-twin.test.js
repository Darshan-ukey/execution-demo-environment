"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");
const {createHandler}=require("../../api/case-ledger");
test("persisted twin is assembled from case-specific journal, tasks and actual Gmail custody",async()=>{
 const queries=[];
 const pool={async query(sql,params){queries.push({sql,params});
  if(sql.includes("FROM vd_cases c LEFT JOIN vd_demo_replays"))return {rows:[{case_id:"VD-SYNTH",status:"INTAKE_HOLD"}]};
  if(sql.includes("FROM vd_events WHERE"))return {rows:[{event_id:"12",type:"INTAKE_EVIDENCE_REQUIRED",actor:"CORRELATION_ENGINE",event_key:"event-12",payload:{evidenceRefs:["mail-42"]},created_at:"2026-11-20"}]};
  if(sql.includes("FROM vd_task_snapshots WHERE"))return {rows:[{state:{tasks:[]},version:2}]};
  return {rows:[]};
 }};
 const twin=await new PostgresCaseLedger({...pool,connect:async()=>({})},{workspaceId:"demo"}).caseTwin("VD-SYNTH",{limit:1});
 assert.equal(twin.events[0].source,"ACTUAL_PERSISTED_EVENT");
 assert.deepEqual(twin.events[0].evidence,["mail-42"]);
 assert.equal(twin.financialPositionProjected,false);
 assert.equal(twin.fullProcessTwin,false);
 assert.equal(twin.nextCursor,12);
 assert.equal(queries.length,6);
 for(const q of queries)assert.deepEqual(q.params.slice(0,2),["demo","VD-SYNTH"]);
});
test("twin rejects invalid cursor and inaccessible case",async()=>{
 const p={query:async()=>({rows:[]}),connect:async()=>({})};
 const store=new PostgresCaseLedger(p);
 await assert.rejects(store.caseTwin("CASE",{cursor:-1}),/INVALID_TWIN_PAGE/);
 assert.equal(await store.caseTwin("NONEXISTENT"),null);
});
test("twin endpoint rejects unauthenticated access",async()=>{
 const handler=createHandler({env:{DATABASE_URL:"postgres://example.test/db",DEMO_OPERATOR_TOKEN:"synthetic-token"}});
 const res={code:0,status(v){this.code=v;return this;},json(v){this.data=v;return this;},setHeader(){}};
 await handler({method:"GET",query:{view:"twin",caseId:"CASE"},headers:{}},res);
 assert.equal(res.code,401);
});
