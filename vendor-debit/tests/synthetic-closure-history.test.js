"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const engine=require("../../api/workbench");
const review={type:"REVIEW_CLOSURE",disposition:"NO_CLAIM_REQUIRED",rationale:"Human verified synthetic evidence and withdrew this test claim",at:"2026-11-22T04:00:00.000Z"};
const close={type:"CLOSE",rationale:"Final human closure after documented no-claim disposition",at:"2026-11-22T04:01:00.000Z"};
test("synthetic case requires reviewer disposition before closure",()=>{
 assert.throws(()=>engine.result("S1",[close]),/CLOSURE_REVIEW_REQUIRED/);
 assert.throws(()=>engine.result("S1",[{...review,disposition:"WORK_COMPLETE"}]),/WORK_COMPLETION_NOT_EVIDENCED/);
});
test("human review then closure appears in deterministic replay history",()=>{
 const closed=engine.result("S1",[review,close]);
 assert.equal(closed.status,"CLOSED");
 assert.equal(closed.closureReview.disposition,"NO_CLAIM_REQUIRED");
 assert.equal(closed.closedAt,close.at);
 assert.deepEqual(closed.events.slice(-2).map(e=>e.type),["HUMAN_CLOSURE_REVIEW","CASE_CLOSED"]);
 assert.equal(closed.settlement,"EXTERNAL_UNCONFIRMED");
 assert.equal(closed.hasHumanTask,false);
});
test("closed synthetic cases reject further mutations",()=>{
 assert.throws(()=>engine.result("S1",[review,close,{type:"VENDOR",outcome:"ACCEPT",reference:"REPLY-1"}]),/CASE_ALREADY_CLOSED/);
 assert.throws(()=>engine.result("S1",[{...review,rationale:"short"}]),/INVALID_CLOSURE_REVIEW/);
});
