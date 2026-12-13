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
 assert.equal(m.totals(c).claim,30*10+8*12+75*7); // claim follows actual sales (75% simulated), not program quantity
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
test('without the approval PDF the case is held, asks the requester, and continues when it arrives',()=>{
 const cases=[],c=send(cases,'nopdf').case;
 assert.equal(c.failure.stepId,'completeness');assert.equal(c.frontOffice.approvalEvidence.present,false);
 assert.equal(c.pendingClarification.status,'SIMULATED_SENT');assert.deepEqual(c.pendingClarification.fields,['supporting approval PDF']);assert.equal(m.status(c),'Awaiting information');
 assert.throws(()=>m.stepAction(c,'MANUAL_STEP',{stepId:'completeness',actor:'Aisha Shah',reason:'I will let this one through'}),/PDF is required/);
 assert.throws(()=>m.advance({...c,reviewed:true}),/PDF/);
 send(cases,'pdfreply');assert.equal(c.failure,null);assert.equal(c.frontOffice.approvalEvidence.kind,'SIMULATED_PDF');assert.equal(c.clarificationPending,false);assert.equal(c.pendingClarification,undefined);
});
test('a reply that changes terms is held with old and new values until a person decides',()=>{
 const cases=[],c=send(cases,'clean').case,r=send(cases,'change');
 assert.equal(r.result,'held');assert.equal(c.approved,150);assert.deepEqual(c.pendingChange.changes,[{what:'AST-TAB-10 quantity',from:'40',to:'400'}]);
 assert.throws(()=>m.advance({...c,reviewed:true}),/Changed terms/);
 mail.resolveChange(c,true,'Aisha Shah');assert.equal(c.approved,510);assert.equal(c.pendingChange,undefined);assert.equal(c.failure,null);
 c.reviewed=true;m.advance(c);
 send(cases,'change',{messageId:'again',body:mail.sample('change').body.replace('| 400 |','| 900 |')});
 assert.throws(()=>mail.resolveChange(c,true,'Aisha Shah'),/amendment/);assert.equal(c.approved,510);mail.resolveChange(c,false,'Aisha Shah');assert.equal(c.pendingChange,undefined);
});
test('email on a closed case is attached and flagged, and never reopens or replaces it',()=>{
 const cases=[],c=send(cases,'clean').case;m.closeEarly(c,'Aisha Shah','Rejected');const history=c.history.length;
 const r=send(cases,'change');assert.equal(r.result,'flagged');assert.equal(cases.length,1);assert.equal(c.stage,4);assert.equal(c.approved,150);assert.ok(c.history.length>history);assert.ok(c.postCloseNotice);
 mail.acknowledge(c,'Aisha Shah');assert.equal(c.postCloseNotice,undefined);
});
test('quoted history in a reply is not read as new terms',()=>{
 const cases=[],c=send(cases,'clean').case;
 const r=send(cases,'change',{body:'Thanks, approved as discussed.\n\nOn Sat, 12 Dec 2026 Aisha wrote:\n> AST-TAB-10 | 999 | 15% off MRP'});
 assert.equal(r.result,'joined');assert.equal(c.pendingChange,undefined);
});
const ai=require('../core/lifecycle-mail-ai');
const prose={subject:'Price support PRG-AST-601',body:'Hi team, Aster Technologies approved PRG-AST-601 under APP-AST-601 for reseller R-AST-01, valid 1 Dec 2026 to 31 Dec 2026. Please load 40 of AST-TAB-10 at 15% off MRP.'};
const item=(value,quote)=>({value,quote,confidence:.97});
const answer={fields:{program:item('PRG-AST-601','PRG-AST-601'),vendor:item('Aster Technologies','Aster Technologies approved'),approval:item('APP-AST-601','under APP-AST-601'),reseller:item('R-AST-01','reseller R-AST-01'),validFrom:item('2026-12-01','1 Dec 2026'),validTo:item('2026-12-31','31 Dec 2026')},
 lines:[{sku:'AST-TAB-10',quantity:40,discountType:'PERCENT',percentOf:'MRP',value:15,quote:'40 of AST-TAB-10 at 15% off MRP',confidence:.96}]};
const fake=body=>async()=>({ok:true,json:async()=>({model:'test/model',choices:[{message:{content:JSON.stringify(body)}}]})});
const aiEnv={AI_ENABLED:'true',OPENROUTER_API_KEY:'test-key',OPENROUTER_MODEL:'test/model'};
test('the AI reader handles prose, records where the values came from, and code does the arithmetic',async()=>{
 const out=await ai.read(prose,{env:aiEnv,fetchImpl:fake(answer)});
 assert.equal(out.extraction.mode,'AI_READER');assert.equal(out.extraction.model,'test/model');assert.deepEqual(out.parsed.doubts,[]);
 const c=mail.receive([],{from:mail.DESIGNATED,...prose,parsed:out.parsed,extraction:out.extraction,attachments:[{filename:'a.pdf',mimeType:'application/pdf',size:9}]}).case;
 assert.equal(c.failure,null);assert.equal(m.totals(c).authorized,40*10);assert.equal(c.extractionRun.mode,'AI_READER');
});
test('a value the email does not support is held for a person, and the rule reader is the labelled fallback',async()=>{
 const invented={...answer,lines:[{...answer.lines[0],quantity:400}]};
 const out=await ai.read(prose,{env:aiEnv,fetchImpl:fake(invented)});assert.deepEqual(out.parsed.doubts,['AST-TAB-10 line']);
 assert.equal(mail.check(out.parsed,{attachments:[{filename:'a.pdf',mimeType:'application/pdf',size:9}]}).issue.stepId,'extract');
 assert.equal((await ai.read(prose,{env:{},fetchImpl:fake(answer)})).extraction.mode,'RULE_READER');
 const down=await ai.read(prose,{env:aiEnv,fetchImpl:async()=>({ok:false})});assert.equal(down.extraction.fallbackReason,'LIFECYCLE_PROVIDER_HTTP_ERROR');
});
