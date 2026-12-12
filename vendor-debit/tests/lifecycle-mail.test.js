'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const m=require('../core/lifecycle-model'),mail=require('../core/lifecycle-mail');
const send=(cases,kind,extra={})=>mail.receive(cases,{...mail.sample(kind),at:'2026-12-12T09:00:00.000Z',messageId:kind,...extra});
test('a complete email becomes a case calculated per line from the price list and closes end to end',()=>{
 const cases=[],c=send(cases,'clean').case;
 assert.equal(c.failure,null);
 assert.deepEqual(c.frontOffice.requestedLines.map(l=>[l.sku,l.base,l.rate]),[['AST-TAB-10',95,10],['AST-PH-128',420,12],['AST-BUD-02',38,7]]);
 assert.equal(m.totals(c).authorized,400+120+700);assert.equal(c.tatType,'2h');
 c.reviewed=true;m.advance(c);assert.equal(c.stage,1);assert.ok(m.boChecks(c).every(x=>x.ok),JSON.stringify(m.boChecks(c)));
 assert.equal(m.totals(c).claim,20*10+5*12+50*7);
 m.submitBo(c);m.receiveCredit(c);m.submitRecovery(c);m.acknowledgeAP(c,'Aisha Shah');m.submitRecovery(c);
 assert.equal(c.stage,4);assert.equal(m.totals(c).residual,0);
});
test('missing details fail a step, and a reply on the same subject completes the same case',()=>{
 const cases=[],c=send(cases,'missing').case;
 assert.equal(c.failure.stepId,'extract');assert.match(c.failure.reason,/reseller/);assert.throws(()=>m.advance({...c,reviewed:true}),/failed/);
 const r=send(cases,'reply');
 assert.equal(r.result,'joined');assert.equal(cases.length,1);assert.equal(c.failure,null);assert.equal(c.reseller,'R-AST-02');assert.equal(c.messages.length,2);assert.equal(m.status(c),'Ready for review');
});
test('an unknown SKU stays failed on retry until a person corrects it',()=>{
 const c=send([],'unknown').case;
 assert.equal(c.failure.stepId,'completeness');assert.match(c.failure.reason,/AST-CAM-09/);
 assert.ok(mail.rerun(c));assert.equal(c.failure.attempts,2);
 assert.equal(mail.correct(c,mail.editable(c).replace('AST-CAM-09','AST-WCH-44'),'Aisha Shah'),null);
 assert.equal(c.failure,null);assert.equal(c.approved,30);
});
test('the same message is not processed twice and unrelated mail is flagged, not invented',()=>{
 const cases=[];send(cases,'clean');assert.equal(send(cases,'clean').result,'duplicate');
 const r=mail.receive(cases,{from:'x@example.test',subject:'Lunch',body:'Are we still on?',at:'2026-12-12T10:00:00.000Z'});
 assert.equal(r.case.failure.stepId,'classify');assert.equal(r.case.approved,0);assert.equal(cases.length,2);
});
test('discount wording, dates and funding that exceeds nothing are handled',()=>{
 assert.deepEqual(mail.discount('15% off MRP'),{type:'PCT_MRP',value:15});assert.deepEqual(mail.discount('USD 12 per unit'),{type:'FIXED',value:12});assert.equal(mail.discount('as discussed'),null);
 assert.equal(mail.isoDate('1st December 2026'),'2026-12-01');
 assert.equal(mail.check(mail.read('', 'Program: PRG-AST-9\nVendor: Aster\nApproval: A\nReseller: R-AST-01\nValid: 1 Dec 2026 to 31 Dec 2026\nAST-TAB-10 | 5 | 2% off MRP')).issue.stepId,'calculate');
});
test('a duplicate request can be closed early, but not after SAP',()=>{
 const c=send([],'clean').case;assert.throws(()=>m.closeEarly(c,'Aisha Shah','Because'),/reason/);
 m.closeEarly(c,'Aisha Shah','Duplicate request');assert.equal(c.stage,4);assert.equal(m.status(c),'Closed');assert.equal(c.outputIssued,undefined);
 const d=send([],'clean').case;d.reviewed=true;m.advance(d);assert.throws(()=>m.closeEarly(d,'Aisha Shah','Rejected'),/Front Office/);
});
