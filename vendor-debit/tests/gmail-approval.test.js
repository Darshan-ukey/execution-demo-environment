"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const g=require("../core/gmail-oauth");
test("Gmail email references are bounded and preserve strong identifiers",()=>{
 const r=g.references("Invoice INV-99877 rejected","PO PO-88771; RMA RMA-23445");
 assert.equal(r.invoice,"INV-99877");assert.equal(r.purchaseOrder,"PO-88771");assert.equal(r.rma,"RMA-23445");
});
test("outbound mail is header-injection safe and requires valid recipient",()=>{
 assert.throws(()=>g.mailRaw({to:"a@example.com\r\nBcc:bad@example.com",subject:"X",body:"hello"}));
 assert.throws(()=>g.mailRaw({to:"a@example.com",subject:"x\nBcc: bad",body:"hello"}));
 assert.ok(g.mailRaw({to:"a@example.com",subject:"Evidence request",body:"Please provide evidence"}));
});
test("Gmail outbound requires explicit approval and does not silently send",async()=>{
 await assert.rejects(g.sendApproved({approvalId:"approval123",approver:"tester",approvalRationale:"no"},{GMAIL_OUTBOUND_ENABLED:"true"}),/APPROVAL_REQUIRED/);
});
