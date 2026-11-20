"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {inspect}=require("../core/process-conformance"),{catalog,getFamily}=require("../core/case-taxonomy");
const workbench=require("../../api/workbench");
test("all seven vendor debit candidate families have explicit route and evidence definitions",()=>{const x=catalog();assert.equal(x.length,7);assert.equal(new Set(x.map(y=>y.id)).size,7);assert.ok(x.every(y=>y.route&&y.evidence.length));assert.equal(getFamily("IMEI_DISPUTE").route,"DEVICE_EVIDENCE");});
test("canonical STP and HITL case event histories conform",()=>{for(const x of workbench.overview().cases){const c=inspect(x.events);assert.equal(c.status,"CONFORMANT",x.key+":"+JSON.stringify(c.findings));}});
test("detects unauthorized issuance, duplicated issuance, and unprepared AP handoff",()=>{const x=inspect([{type:"ISSUE_MOCK_DEBIT",actor:"A"},{type:"ISSUE_MOCK_DEBIT",actor:"B"},{type:"HANDOVER_AP",actor:"A"}]);assert.deepEqual(x.findings.map(f=>f.code),["ISSUED_WITHOUT_VALIDATION","REISSUANCE_DETECTED","ISSUED_WITHOUT_VALIDATION","HANDOVER_NOT_PREPARED"]);});
test("detects out-of-order and broken state chain",()=>{const x=inspect([{type:"INTAKE",sequence:1,after:{debit:"INTAKE"}},{type:"VALIDATE",sequence:3,before:{debit:"NEW"}}]);assert.ok(x.findings.some(f=>f.code==="SEQUENCE_GAP"));assert.ok(x.findings.some(f=>f.code==="STATE_CHAIN_BROKEN"));});
test("unknown family fails closed",()=>assert.throws(()=>getFamily("MISSING"),/UNKNOWN_CASE_FAMILY/));
