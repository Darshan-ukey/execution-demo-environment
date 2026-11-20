"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {correlate,createIndex,ingest,snapshot}=require("../core/communication-index");
const {MemoryCaseLedger}=require("../core/unified-case-ledger");
const {createHandler}=require("../../api/case-ledger");
const msg=(id,invoice="INV-EXT-1",override={})=>({messageId:"mail-"+id,vendor:"Vendor Alpha",subject:"Update "+id,body:"Communication "+id,refs:{invoice},...override});
test("no lifetime message cap: >1,500 distinct emails correlate to one vendor case",()=>{
 const index=createIndex();
 for(let i=0;i<1505;i++)ingest(index,msg(i));
 const one=snapshot(index,{offset:0,limit:20,includeMessages:false,includeDecisions:false});
 assert.equal(one.received,1505);assert.equal(one.uniqueMessages,1505);assert.equal(one.totalCases,1);
 assert.equal(one.cases[0].messageCount,1505);
 assert.equal(correlate(Array.from({length:125},(_,i)=>msg(i))).uniqueMessages,125);
});
test("case references from later emails are usable for subsequent correlation",()=>{
 const index=createIndex();
 ingest(index,msg("a","INV-A",{refs:{invoice:"INV-A",purchaseOrder:"PO-1"}}));
 ingest(index,msg("b","INV-A",{refs:{invoice:"INV-A",vendorClaimRef:"CLAIM-B"}}));
 const next=ingest(index,msg("c",null,{refs:{vendorClaimRef:"CLAIM-B"},subject:"Entirely new subject"}));
 assert.equal(next.decision,"RELATED_MESSAGE");assert.equal(snapshot(index).totalCases,1);
});
test("same vendor, same thread and conflicting invoices create HITL instead of duplicate work",()=>{
 const x=correlate([msg("a","INVOICE-A",{threadId:"t-1"}),msg("b","INVOICE-B",{threadId:"t-1"})]);
 assert.equal(x.totalCases,2);assert.equal(x.cases[1].status,"HITL_CORRELATION");assert.equal(x.decisions[1].decision,"HUMAN_REVIEW");
});
test("new delivery does not create duplicate case event or task",async()=>{
 const ledger=new MemoryCaseLedger();
 const a=await ledger.ingestMessage(msg("a")),again=await ledger.ingestMessage(msg("a"));
 assert.equal(again.decision,"DUPLICATE_DELIVERY");
 const c=await ledger.getCase(a.caseId);assert.equal(c.messageCount,1);assert.equal(c.totalEvents,2);
});
test("unified ledger ties correlation HITL task and human decision to same case history",async()=>{
 const ledger=new MemoryCaseLedger();
 await ledger.ingestMessage(msg("a","INVOICE-A",{threadId:"same"}));
 const r=await ledger.ingestMessage(msg("b","INVOICE-B",{threadId:"same"}));
 const first=await ledger.getCase(r.caseId);
 assert.equal(first.status,"HITL_CORRELATION");assert.equal(first.tasks.length,1);assert.equal(first.tasks[0].state,"WAIT_HUMAN");
 const t=first.tasks[0].id;
 await ledger.executeTask(r.caseId,{type:"REVIEW_APPROVE",key:"review-1",taskId:t,actor:"HUMAN",rationale:"Confirmed two different invoices"});
 await ledger.executeTask(r.caseId,{type:"RESUME",key:"resume-1",taskId:t,actor:"ORCHESTRATOR"});
 const after=await ledger.getCase(r.caseId);
 assert.equal(after.tasks[0].state,"RUNNING");assert.ok(after.events.some(e=>e.type==="TASK_REVIEW_APPROVE"));
 assert.equal(after.status,"HITL_CORRELATION"); // approval is not automatic merging
});
test("pagination limits individual responses without limiting stored messages",async()=>{
 const ledger=new MemoryCaseLedger();
 for(let i=0;i<301;i++)await ledger.ingestMessage(msg(i));
 const c=(await ledger.listCases()).cases[0];
 const a=await ledger.getCase(c.caseId,{offset:0,limit:50});
 const b=await ledger.getCase(c.caseId,{offset:50,limit:50});
 assert.equal(a.messages.length,50);assert.equal(b.messages.length,50);assert.equal(a.nextOffset,50);
 assert.notEqual(a.messages[0].id,b.messages[0].id);
});
function response(){let status,body;return {bridge:{setHeader(){},status(code){status=code;return this},json(payload){body=payload;return this}},get(){return {status,body}}};}
test("shared ledger API fails closed until dedicated database and operator token are configured",async()=>{
 const handler=createHandler({env:{},storeFactory:()=>{throw Error("MUST_NOT_CALL")}}),r=response();
 await handler({method:"POST",body:{type:"INGEST",message:msg(1)},headers:{}},r.bridge);
 assert.equal(r.get().status,503);assert.equal(r.get().body.error,"PERSISTENCE_NOT_CONFIGURED");
});
test("authenticated streaming batches are independent; >200 emails accepted across requests",async()=>{
 const ledger=new MemoryCaseLedger();
 const handler=createHandler({env:{DATABASE_URL:"postgres://test-only",DEMO_OPERATOR_TOKEN:"test-secret"},storeFactory:()=>ledger});
 const denied=response();
 await handler({method:"POST",headers:{"x-demo-operator-token":"wrong"},body:{type:"INGEST",message:msg(1)}},denied.bridge);
 assert.equal(denied.get().status,401);
 for(let i=0;i<12;i++){
  const r=response();
  const messages=Array.from({length:20},(_,j)=>msg(i*20+j));
  await handler({method:"POST",headers:{"x-demo-operator-token":"test-secret"},body:{type:"INGEST",messages}},r.bridge);
  assert.equal(r.get().status,200);
 }
 const r=response();await handler({method:"GET",headers:{"x-demo-operator-token":"test-secret"},query:{limit:"10"}},r.bridge);
 assert.equal(r.get().status,200);assert.equal(r.get().body.cases.length,1);
 assert.equal(r.get().body.cases[0].messageCount,240);
});
