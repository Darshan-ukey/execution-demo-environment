"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {createCase,applyEvent}=require("../core/shared-case-events");
function advance(r,type,key,extra={}){return applyEvent(r,{type,key,actor:"synthetic-tester",...extra})}
function issued(){let r=createCase("VD-S1",50000);r=advance(r,"INTAKE","intake");r=advance(r,"VALIDATE","validate");return advance(r,"ISSUE_MOCK_DEBIT","issue",{authorized:true})}
test("initial states remain separate and settlement external",()=>{const r=createCase("VD-1",500);assert.equal(r.state.settlement,"EXTERNAL_UNCONFIRMED");assert.equal(r.state.ap,"NOT_READY")});
test("negative or fractional money rejected",()=>{assert.throws(()=>createCase("X",-1));assert.throws(()=>createCase("X",1.2))});
test("issuance requires authorization",()=>{let r=createCase("X",500);r=advance(r,"INTAKE","i");r=advance(r,"VALIDATE","v");assert.throws(()=>advance(r,"ISSUE_MOCK_DEBIT","issue"))});
test("duplicate mock issuance is idempotent",()=>{const r=issued();assert.equal(advance(r,"ISSUE_MOCK_DEBIT","issue",{authorized:true}),r);assert.throws(()=>advance(r,"ISSUE_MOCK_DEBIT","another",{authorized:true}))});
test("full vendor acceptance allows AP handover without settlement",()=>{let r=issued();r=advance(r,"SUBMIT_MOCK_VENDOR","submit");r=advance(r,"VENDOR_ACCEPT","accept");r=advance(r,"PREPARE_AP_HANDOVER","prepare");r=advance(r,"HANDOVER_AP","handover");assert.deepEqual(r.balances,{accepted:50000,rejected:0,open:0});assert.equal(r.state.settlement,"EXTERNAL_UNCONFIRMED");assert.equal(r.events.length,7)});
test("partial acceptance retains open balance and permits partial AP handover",()=>{let r=issued();r=advance(r,"SUBMIT_MOCK_VENDOR","submit");r=advance(r,"VENDOR_PARTIAL","partial",{accepted:20000});r=advance(r,"PREPARE_AP_HANDOVER","prepare");assert.equal(r.balances.open,30000);assert.equal(r.state.vendor,"PARTIALLY_ACCEPTED");assert.equal(r.state.ap,"READY")});
test("invalid partial amount cannot mutate case",()=>{let r=issued();r=advance(r,"SUBMIT_MOCK_VENDOR","submit");assert.throws(()=>advance(r,"VENDOR_PARTIAL","bad",{accepted:50001}));assert.equal(r.events.length,4)});
test("vendor outcome required for AP",()=>{const r=issued();assert.throws(()=>advance(r,"PREPARE_AP_HANDOVER","bad"))});
test("human review requires pending state",()=>{let r=createCase("X",1);assert.throws(()=>advance(r,"APPROVE_REVIEW","approve"));r=advance(r,"OPEN_REVIEW","open");r=advance(r,"APPROVE_REVIEW","approve",{authorized:true});assert.equal(r.state.human,"APPROVED")});
test("events contain immutable before/after snapshots",()=>{const a=createCase("X",1),b=advance(a,"INTAKE","i");assert.equal(a.state.debit,"NEW");assert.equal(b.events[0].before.debit,"NEW");assert.equal(b.events[0].after.debit,"INTAKE");assert.equal(Object.isFrozen(b.events[0]),true)});
test("missing actor and key rejected",()=>{const r=createCase("X",1);assert.throws(()=>applyEvent(r,{type:"INTAKE",key:"k"}));assert.throws(()=>applyEvent(r,{type:"INTAKE",actor:"a"}))});

test("review approval without authorization is blocked",()=>{let r=createCase("X",100);r=advance(r,"OPEN_REVIEW","review");assert.throws(()=>advance(r,"APPROVE_REVIEW","unauthorized"))});
test("vendor rejection can enter correction and resubmission",()=>{let r=issued();r=advance(r,"SUBMIT_MOCK_VENDOR","send");r=advance(r,"VENDOR_REJECT","reject");r=advance(r,"REQUEST_CORRECTION","correct");r=advance(r,"RESUBMIT_MOCK","resend",{revalidated:true});assert.equal(r.state.vendor,"SUBMITTED_MOCK")});
test("unquantified mock debit cannot issue",()=>{let r=createCase("X",0);r=advance(r,"INTAKE","i");r=advance(r,"VALIDATE","v");assert.throws(()=>advance(r,"ISSUE_MOCK_DEBIT","issue",{authorized:true}))});

test("resubmission without explicit revalidation is rejected",()=>{let r=issued();r=advance(r,"SUBMIT_MOCK_VENDOR","send");r=advance(r,"VENDOR_REJECT","reject");r=advance(r,"REQUEST_CORRECTION","correct");assert.throws(()=>advance(r,"RESUBMIT_MOCK","resend"),/Revalidation required/)});
