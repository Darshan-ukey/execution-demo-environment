"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {correlate,message}=require("../core/communication-index");
const handler=require("../../api/case-communications");
const m=(id,refs,rest={})=>({messageId:id,vendor:"Vendor Alpha",subject:"Claim review",body:"Please review commercial debit evidence",refs,...rest});
test("cross-thread same invoice correlates and duplicate deliveries are idempotent",()=>{
 const v=correlate([m("m-001",{invoice:"INV-123"}),m("m-002",{invoice:"INV123"},{subject:"Separate email",threadId:"other"}),m("m-002",{invoice:"INV123"},{subject:"Separate email",threadId:"other"})]);
 assert.equal(v.cases.length,1);assert.equal(v.cases[0].messageCount,2);assert.equal(v.decisions[1].decision,"RELATED_MESSAGE");assert.equal(v.decisions[2].decision,"DUPLICATE_DELIVERY");
});
test("vendor isolation blocks cross-vendor merges",()=>{const v=correlate([m("m-001",{invoice:"INV-123"}),{...m("m-002",{invoice:"INV-123"}),vendor:"Vendor Beta"}]);assert.equal(v.cases.length,2);});
test("conflicting invoice with shared thread escalates correlation",()=>{const v=correlate([m("m-001",{invoice:"INV1"},{threadId:"thread-1"}),m("m-002",{invoice:"INV2"},{threadId:"thread-1"})]);assert.equal(v.cases[1].status,"HITL_CORRELATION");});
test("same subject without strong refs is not silently merged",()=>{const v=correlate([m("m-001",{}),m("m-002",{})]);assert.equal(v.cases.length,2);});
test("conflicting retries fail closed",()=>assert.throws(()=>correlate([m("m-001",{}),m("m-001",{}, {body:"tampered"})]),/CONFLICTING_MESSAGE_ID/));
test("malformed input and dates fail closed",()=>{assert.throws(()=>message({...m("m-001",{}),sentAt:"nonsense"}),/INVALID_MESSAGE_DATE/);assert.throws(()=>correlate(null),/INVALID_BATCH/);});
test("API returns correlated cases, no external writes",async()=>{let result;const res={setHeader(){},status(c){this.code=c;return this},json(x){result=x;return this}};await handler({method:"POST",body:{messages:[m("m-001",{invoice:"INV1"})]}},res);assert.equal(res.code,200);assert.equal(result.persistence,"REQUEST_ONLY");assert.equal(result.externalWrites,false);});
