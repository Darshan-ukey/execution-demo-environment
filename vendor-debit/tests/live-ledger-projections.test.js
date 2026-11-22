"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");
const {createHandler}=require("../../api/case-ledger");
const pool={async connect(){throw Error("CONNECTION_NOT_EXPECTED");},async query(sql,args){
 if(sql.includes("GROUP BY 1 ORDER BY 1")&&sql.includes("vd_demo_replays"))return {rows:[{status:"OPEN",count:2},{status:"INTAKE_HOLD",count:1}]};
 if(sql.startsWith("SELECT count(*)::int AS count FROM vd_messages"))return {rows:[{count:4}]};
 if(sql.startsWith("SELECT count(*)::int AS count FROM vd_task_snapshots"))return {rows:[{count:1}]};
 if(sql.includes("FROM vd_task_snapshots t JOIN vd_cases c")&&sql.includes("c.status<>'CLOSED'"))return {rows:[{case_id:"VD-1",updated_at:"2026-11-20",state:{tasks:[{id:"H1",owner:"Reviewer",agentId:"case_management",state:"WAIT_HUMAN",inputRefs:["gmail-1"]}]}}]};
 if(sql.includes("status IN ('INTAKE_HOLD'"))return {rows:[{case_id:"VD-1",status:"INTAKE_HOLD"}]};
 if(sql.includes("position(lower")){assert.equal(args[0],"demo");assert.equal(args[1],"INV-1");return {rows:[{case_id:"VD-1"}]};}
 throw Error("UNEXPECTED_TEST_SQL");
}};
test("PostgreSQL dashboard reflects only persistent source counts",async()=>{
 const d=await new PostgresCaseLedger(pool).dashboard();
 assert.equal(d.cases,3);assert.equal(d.messages,4);assert.equal(d.financialPositionsProjected,false);
});
test("PostgreSQL worklist uses stored task snapshots",async()=>{
 const d=await new PostgresCaseLedger(pool).worklist();
 assert.equal(d.tasks[0].state,"WAIT_HUMAN");
 assert.equal(d.actualUserRBAC,false);
});
test("workspace search uses bound parameters and enforces input validation",async()=>{
 const l=new PostgresCaseLedger(pool),d=await l.search("INV-1");
 assert.equal(d.cases[0].case_id,"VD-1");await assert.rejects(()=>l.search("%"),/INVALID_SEARCH/);
});
test("new dashboard API route still requires a server operator token",async()=>{
 const h=createHandler({env:{DATABASE_URL:"postgres://synthetic.invalid",DEMO_OPERATOR_TOKEN:"synthetic"}});
 const r={status(c){this.code=c;return this},json(body){this.body=body;return this},setHeader(){}};
 await h({method:"GET",query:{view:"dashboard"},headers:{}},r);
 assert.equal(r.code,401);assert.equal(r.body.error,"DEMO_ACCESS_REQUIRED");
});

test("case status aggregates reference persisted synthetic replay snapshots, not generic OPEN placeholders",async()=>{
 const d=await new PostgresCaseLedger(pool).dashboard();
 assert.deepEqual(Object.keys(d.statuses).sort(),["INTAKE_HOLD","OPEN"].sort());
});
