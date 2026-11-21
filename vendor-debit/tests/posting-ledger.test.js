"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");
function fakeStore(){
 const seed={synthetic:true,states:{ap:"HANDED_OVER"},money:{claimMinor:10000,acceptedMinor:10000,openMinor:0,currency:"USD"},apPacket:{synthetic:true,caseId:"MOCK-100",claimMinor:10000,currency:"USD",postingStatus:"NOT_POSTED",agreement:"A-1",ruleId:"R1",events:[{type:"HANDOVER_AP"}]}};
 const state={revision:3,snapshot:seed,events:[]};
 const query=async(sql,args=[])=>{
  if(/^(BEGIN|COMMIT|ROLLBACK)/.test(sql)||sql.includes("pg_advisory_xact_lock"))return {rows:[],rowCount:0};
  if(sql.includes("FROM vd_demo_replays"))return {rows:[{replay_revision:state.revision,snapshot:state.snapshot}],rowCount:1};
  if(sql.includes("INSERT INTO vd_events")){
   const k=args[3],type=sql.includes("MOCK_POSTING_AUTHORIZED")?"MOCK_POSTING_AUTHORIZED":"MOCK_POSTING_CONFIRMED";
   state.events.push({event_key:k,type,actor:args[2],payload:JSON.parse(args[4]),created_at:"2026-11-21T00:00:00Z"});
   return {rows:[],rowCount:1};
  }
  if(sql.includes("FROM vd_events")){
   const ids=Array.isArray(args[2])?args[2]:[args[2]];
   const rows=state.events.filter(e=>ids.includes(e.event_key));
   if(sql.includes("SELECT 1"))return {rows:rows.map(()=>({ok:1})),rowCount:rows.length};
   return {rows,rowCount:rows.length};
  }
  throw Error("UNEXPECTED_QUERY:"+sql.slice(0,100));
 };
 const pool={query,async connect(){return {query,release(){}}}};
 return {state,store:new PostgresCaseLedger(pool,{workspaceId:"demo"})};
}
test("mock posting requires prior human review and is idempotent",async()=>{
 const {store,state}=fakeStore();
 assert.equal((await store.mockPostingStatus("MOCK-100")).status,"AWAITING_HUMAN");
 await assert.rejects(store.commitMockPosting({caseId:"MOCK-100",expectedRevision:3}),/HUMAN_POSTING_AUTHORIZATION_REQUIRED/);
 const a=await store.authorizeMockPosting({caseId:"MOCK-100",expectedRevision:3,reason:"Reviewed PO and accepted amount",reviewer:"Demo Finance Reviewer"});
 assert.equal(a.status,"AUTHORIZED");assert.equal(a.idempotent,false);
 assert.equal((await store.mockPostingStatus("MOCK-100")).status,"AUTHORIZED");
 const b=await store.authorizeMockPosting({caseId:"MOCK-100",expectedRevision:3,reason:"Reviewed PO and accepted amount",reviewer:"Demo Finance Reviewer"});
 assert.equal(b.idempotent,true);
 const p=await store.commitMockPosting({caseId:"MOCK-100",expectedRevision:3});
 assert.equal(p.status,"MOCK_POSTED");assert.equal(p.externalPosting,false);
 assert.equal((await store.commitMockPosting({caseId:"MOCK-100",expectedRevision:3})).idempotent,true);
 assert.equal((await store.mockPostingStatus("MOCK-100")).status,"MOCK_POSTED");
 assert.deepEqual(state.events.map(e=>e.type),["MOCK_POSTING_AUTHORIZED","MOCK_POSTING_CONFIRMED"]);
});
test("stale revisions and modified package cannot reuse authorization",async()=>{
 const {store,state}=fakeStore();
 await assert.rejects(store.authorizeMockPosting({caseId:"MOCK-100",expectedRevision:2,reason:"Reviewed evidence and balance",reviewer:"Demo Reviewer"}),/STALE_POSTING_REVISION/);
 await store.authorizeMockPosting({caseId:"MOCK-100",expectedRevision:3,reason:"Reviewed evidence and balance",reviewer:"Demo Reviewer"});
 state.revision=4;
 await assert.rejects(store.commitMockPosting({caseId:"MOCK-100",expectedRevision:3}),/STALE_POSTING_REVISION/);
 await assert.rejects(store.commitMockPosting({caseId:"MOCK-100",expectedRevision:4}),/HUMAN_POSTING_AUTHORIZATION_REQUIRED/);
 state.snapshot.money.acceptedMinor=9999;
 await assert.rejects(store.authorizeMockPosting({caseId:"MOCK-100",expectedRevision:4,reason:"Reviewed altered invalid record",reviewer:"Demo Reviewer"}),/POSTING_MONEY_RECONCILIATION_FAILED/);
});
