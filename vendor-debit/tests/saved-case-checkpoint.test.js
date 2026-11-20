"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");
const {createHandler}=require("../../api/case-ledger");
function fakeResponse(){return {statusCode:0,payload:null,setHeader(){},status(n){this.statusCode=n;return this},json(x){this.payload=x;return this}};}
test("saved replay inventory returns synthetic case metadata without exposing message contents",async()=>{
 const pool={async connect(){throw Error("READ_ONLY_TEST_NO_TRANSACTION")},async query(sql,params){assert.match(sql,/FROM vd_demo_replays/);assert.deepEqual(params,["qa",10]);return {rows:[{case_id:"S1-DOC",scenario_key:"S1",replay_revision:"4",event_count:9,snapshot:{status:"AP_HANDED_OVER",owner:"synthetic"},updated_at:"2026-11-20"}]}}};
 const r=await new PostgresCaseLedger(pool,{workspaceId:"qa"}).listSyntheticReplays({limit:10});
 assert.equal(r.items[0].replayRevision,4);assert.equal(r.items[0].key,"S1");assert.equal(r.items[0].synthetic,true);
 assert.equal(JSON.stringify(r).includes("body"),false);
});
test("authenticated readback restores the exact validated actions and their revision",async()=>{
 const store={async getSyntheticReplay(caseId){assert.equal(caseId,"S1-DOC");return {caseId,key:"S1",actions:[{type:"VENDOR",outcome:"ACCEPT",reference:"QA-1"}],replayRevision:2,synthetic:true}}};
 const h=createHandler({env:{DATABASE_URL:"postgres://synthetic.invalid",DEMO_OPERATOR_TOKEN:"qa-secret"},storeFactory:()=>store});
 const denied=fakeResponse();await h({method:"GET",headers:{},query:{view:"replay",caseId:"S1-DOC"}},denied);
 assert.equal(denied.statusCode,401);
 const authorized=fakeResponse();await h({method:"GET",headers:{"x-demo-operator-token":"qa-secret"},query:{view:"replay",caseId:"S1-DOC"}},authorized);
 assert.equal(authorized.statusCode,200);assert.equal(authorized.payload.actions[0].outcome,"ACCEPT");
});
test("unknown saved case fails closed; malformed ID cannot search other workspaces",async()=>{
 const pool={async connect(){throw Error("READ_ONLY_TEST_NO_TRANSACTION")},async query(){return {rows:[]}}};
 const ledger=new PostgresCaseLedger(pool);
 await assert.rejects(ledger.getSyntheticReplay("../other"),/INVALID_CASE_ID/);
 assert.equal(await ledger.getSyntheticReplay("UNKNOWN-1"),null);
});
test("status query joins canonical replay snapshot with separate raw case status",async()=>{
 const calls=[];const pool={async connect(){throw Error("READ_ONLY_TEST_NO_TRANSACTION")},async query(sql,args){calls.push(sql);if(sql.includes("GROUP BY 1"))return {rows:[{status:"AP_HANDED_OVER",count:1}]};if(sql.includes("vd_messages"))return {rows:[{count:0}]};if(sql.includes("vd_task_snapshots"))return {rows:[{count:1}]};return {rows:[]}}};
 const d=await new PostgresCaseLedger(pool).dashboard();
 assert.equal(d.statuses.AP_HANDED_OVER,1);assert.ok(calls[0].includes("COALESCE(r.snapshot->>'status',c.status)"));
 assert.equal(d.financialPositionsProjected,false);
});
