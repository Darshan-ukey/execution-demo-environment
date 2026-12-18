'use strict';
// Autopilot: each case runs from programme load to AP close with no person, and stops for a person only on a failure or a low-confidence step.
const test=require('node:test'),assert=require('node:assert/strict');
const m=require('../core/lifecycle-model'),ap=require('../core/lifecycle-autopilot'),{applyAction}=require('../core/lifecycle-store');
const fresh=(scenario='LC-S01')=>JSON.parse(JSON.stringify(m.makeCases().find(c=>c.scenario===scenario&&c.stage===0)));
const RUN=['ACT','AGENT','FAIL'];
const mail=require('../core/lifecycle-mail');
const emailed=()=>mail.receive([],{...mail.sample('clean'),at:'2026-12-12T09:00:00.000Z',messageId:'clean'}).case;
function run(c,{through=false}={}){let mv,n=0;while(n++<80){mv=ap.nextMove(c);if(mv.kind==='HANDOVER'){if(through)applyAction(c,{type:'AUTOPILOT_HANDOVER'},{actor:'QA',autopilot:true});else ap.handover(c,'QA');continue;}if(!RUN.includes(mv.kind))return mv;if(through)applyAction(c,{type:'AUTOPILOT',step:mv.id,simulate:true},{actor:'Workflow orchestrator',autopilot:true});else ap.step(c,{expected:mv.id,simulateAgents:true});}throw Error('autopilot did not settle');}
test('subject tags choose the vendor reply and a planned failure',()=>{
 assert.deepEqual(ap.tags('Load PRG-AST-1 [dispute] [fail:sap]'),{vendorScenario:'DISPUTE',failAt:'sap'});
 assert.deepEqual(ap.tags('[no-reply]'),{vendorScenario:'NO_RESPONSE'});
 assert.deepEqual(ap.tags('[fail:verify] [credit]'),{vendorScenario:'CREDIT_NOTE'},'a step a person owns cannot be failed');
});
for(const scenario of m.VENDOR_REPLIES.filter(s=>!['WRONG_REFERENCE','REJECTED'].includes(s))){
 test('autopilot closes a '+scenario+' case with no person, through the shared action path',()=>{
  const c=fresh();applyAction(c,{type:'AUTOPILOT_START'},{actor:'QA',autopilot:true});applyAction(c,{type:'AUTOPILOT_SET',vendorScenario:scenario},{actor:'QA',autopilot:true});
  assert.equal(run(c,{through:true}).kind,'DONE');assert.equal(c.stage,4);assert.equal(m.totals(c).residual,0);
  const by=new Set(c.autopilot.trail.map(t=>t.by));for(const who of ['Program validation agent','Commercial validation agent','Verification agent','SAP connector','Claim agent','Email agent','Collection agent','AP connector','Quality check agent'])assert.ok(by.has(who),who+' is on the trail');
  assert.ok(c.history.some(h=>/^Eligible sales pulled from SAP/.test(h.title)));
  const kinds=c.autopilot.notices.map(n=>n.kind);for(const k of ['loaded','sales','debit','vendor','ap','closed'])assert.ok(kinds.includes(k),k+' notice');
 });
}
test('every seeded case runs to close unless a person already holds it or the requester owes an answer',()=>{
 for(const base of m.makeCases()){const c=JSON.parse(JSON.stringify(base));ap.start(c,{});const mv=run(c);
  if(c.stage===4)continue;
  assert.ok(mv.paused||mv.waiting,c.id+' stopped: '+mv.reason);}
});
test('commercial simulation notice follows the programme load',()=>{
 const c=fresh();ap.start(c,{});run(c);const n=c.autopilot.notices,i=n.findIndex(x=>x.kind==='loaded');
 assert.equal(n[i+1].kind,'sales');assert.match(n[i+1].text,/75 units sold .*builds the claim from these sales/);
});
test('a planned failure stops on the same step with context, then a retry or a person carries on',()=>{
 for(const id of ap.FAILABLE){
  for(const how of ['RETRY_STEP','MANUAL_STEP']){
   const c=fresh();ap.start(c,{text:'[fail:'+id+']'});let mv=run(c);
   assert.equal(mv.kind,'STOP');assert.equal(mv.failed,true);assert.equal(mv.stepId,id);
   const v=ap.view(c,c.stage),at=v.findIndex(s=>s.id===id);assert.equal(v[at].status,'failed');assert.ok(v.slice(0,at).every(s=>s.status==='done'),'steps before '+id+' show as done');
   applyAction(c,{type:how,reason:'Checked by hand against the source'},{actor:'Asha'});mv=run(c);
   assert.equal(mv.kind,'DONE',id+' '+how);assert.equal(c.stage,4);
   if(how==='MANUAL_STEP')assert.ok(c.autopilot.trail.some(t=>t.stepId===id&&t.by==='Asha'),id+' done by hand is credited to the person');
  }
 }
});
test('a credit note with an unknown reference waits for a person to validate it',()=>{
 const c=fresh();ap.start(c,{text:'[wrong-ref]'});const mv=run(c);
 assert.equal(mv.kind,'STOP');assert.equal(mv.lowConfidence,true);assert.equal(mv.compare,'credit');assert.equal(ap.view(c,2).find(s=>s.id==='match').status,'waiting');
 applyAction(c,{type:'MATCH_CREDIT'},{actor:'Asha'});assert.equal(run(c).kind,'DONE');
});
test('a vendor that rejects the whole claim waits for a person to contest or write off',()=>{
 for(const decide of [c=>applyAction(c,{type:'RESUBMIT',reason:'SAP sales lines support every unit'},{actor:'Asha'}),c=>applyAction(c,{type:'DISPUTE_WRITE_OFF',reason:'Commercial decision to write off'},{actor:'Asha'})]){
  const c=fresh();ap.start(c,{text:'[rejected]'});const mv=run(c);assert.equal(mv.kind,'STOP');assert.deepEqual(mv.actions.map(a=>a[0]),['apcompare','resubmit','writeoff']);
  decide(c);assert.equal(run(c).kind,'DONE');
 }
});
test('a person who takes over pauses the autopilot until they hand back',()=>{
 const c=fresh();ap.start(c,{});m.takeOver(c,'Asha','Checking the vendor myself');assert.equal(ap.nextMove(c).paused,true);
 assert.throws(()=>ap.step(c,{}),/NOTHING_TO_DO/);
 applyAction(c,{type:'RETURN_TO_AI'},{actor:'Asha',autopilot:true});assert.equal(run(c).kind,'DONE');
});
test('the autopilot is refused when it is switched off, and a stale step is refused',()=>{
 const c=fresh();assert.throws(()=>applyAction(c,{type:'AUTOPILOT_START'},{actor:'QA'}),/AUTOPILOT_DISABLED/);
 ap.start(c,{});assert.throws(()=>ap.step(c,{expected:'claim'}),/STEP_CHANGED/);
});
test('the step view credits who did each step and what it produced',()=>{
 const c=fresh();ap.start(c,{});run(c);const v=ap.view(c,0);
 assert.ok(v.every(s=>s.status==='done'));assert.equal(v.find(s=>s.id==='sap').by,'SAP connector');assert.match(v.find(s=>s.id==='sap').note,/created/);assert.equal(v.find(s=>s.id==='readback').by,'Verification agent');assert.match(v.find(s=>s.id==='readback').note,/match|verified|Read back/i);
});
// Step by step from an email: nothing but the opened case is recorded up front, so a person can walk every step.
test('step by step on an emailed case shows each Front Office step on its own press, reading and checks included',()=>{
 const c=emailed();applyAction(c,{type:'AUTOPILOT_START',stepMode:true},{actor:'QA',autopilot:true});
 assert.deepEqual(c.autopilot.trail.map(t=>t.move),['receive']);
 const v=ap.view(c,0);assert.equal(v.find(s=>s.id==='receive').status,'done');assert.equal(v.find(s=>s.id==='classify').status,'current');
 assert.ok(['extract','completeness','calculate','quality'].every(id=>v.find(s=>s.id===id).status==='pending'),v.map(s=>s.id+':'+s.status).join());
 const pressed=[];for(let i=0;i<5;i++){const mv=ap.nextMove(c);pressed.push(mv.id);ap.step(c,{expected:mv.id,simulateAgents:true});}
 assert.deepEqual(pressed,['classify','extract','completeness','calculate','quality']);
 assert.match(c.autopilot.trail.find(t=>t.move==='completeness').detail,/checks pass/);assert.match(c.autopilot.trail.find(t=>t.move==='calculate').detail,/Funding worked out/);
 assert.ok(c.history.some(h=>h.title==='Completeness checked')&&c.history.some(h=>h.title==='Funding calculated'));
});
test('autopilot on an emailed case still records reading at start, then runs checks and funding as steps',()=>{
 const c=emailed();applyAction(c,{type:'AUTOPILOT_START'},{actor:'QA',autopilot:true});
 assert.deepEqual(c.autopilot.trail.map(t=>t.move),['receive','classify','extract']);
 assert.equal(ap.nextMove(c).id,'completeness');run(c);assert.equal(c.stage,4);
 const moves=c.autopilot.trail.filter(t=>t.stage===0).map(t=>t.move);assert.deepEqual(moves.slice(0,6),['receive','classify','extract','completeness','calculate','quality']);
});
test('the autopilot pauses at each workbench handover with one plain line and a button, in step by step too',()=>{
 for(const stepMode of [false,true]){
  const c=fresh();ap.start(c,{stepMode});const seen=[];let n=0;
  while(n++<120){const mv=ap.nextMove(c);if(mv.kind==='HANDOVER'){seen.push([mv.from,mv.to,mv.button]);assert.ok(mv.reason.length>40);assert.equal(c.autopilot.trail.some(t=>t.move===mv.before),false,'nothing of the next workbench has run');ap.handover(c,'QA');continue;}if(!RUN.includes(mv.kind))break;ap.step(c,{expected:mv.id,simulateAgents:true});}
  assert.equal(c.stage,4);
  assert.deepEqual(seen.map(x=>x[2]),['Start Back Office','Start Collection','Start AP Posting','Close the case']);
  assert.ok(c.history.some(h=>h.title==='Back Office started'));
 }
});
test('a pause is pressed once; a second press says the workbench has already started',()=>{
 const c=fresh();ap.start(c,{});let mv;while((mv=ap.nextMove(c)).kind!=='HANDOVER')ap.step(c,{expected:mv.id,simulateAgents:true});
 ap.handover(c,'QA');assert.equal(ap.nextMove(c).id,'sales');assert.throws(()=>ap.handover(c,'QA'),/AUTOPILOT_NO_HANDOVER/);
});
test('Do it by hand works on the current step without a failure first, and the case goes on',()=>{
 const c=fresh();ap.start(c,{stepMode:true});let mv;while((mv=ap.nextMove(c)).id!=='sap'){if(mv.kind==='HANDOVER'){ap.handover(c,'QA');continue;}ap.step(c,{expected:mv.id,simulateAgents:true});}
 applyAction(c,{type:'HAND_STEP',stepId:'sap',reason:'Created the agreement in SAP myself'},{actor:'Asha'});
 assert.equal(ap.nextMove(c).id,'sap');ap.step(c,{expected:'sap',simulateAgents:true});
 const t=c.autopilot.trail.at(-1);assert.equal(t.stepId,'sap');assert.equal(t.by,'Asha');assert.match(t.detail,/Done by hand/);
 assert.throws(()=>applyAction(c,{type:'HAND_STEP',stepId:'verify',reason:'not an agent step'},{actor:'Asha'}),/STEP_NOT_CURRENT/);
});
test('a person who holds the case can do the next step by hand, and Send debit note shows an editable email that stays simulated',()=>{
 const c=fresh();ap.start(c,{stepMode:true});let mv;
 while((mv=ap.nextMove(c)).id!=='issue'){if(mv.kind==='HANDOVER'){ap.handover(c,'QA');continue;}ap.step(c,{expected:mv.id,simulateAgents:true});}
 m.takeOver(c,'Asha','Finishing the debit note myself');
 const held=ap.nextMove(c);assert.equal(held.paused,true);assert.deepEqual(held.actions.map(a=>a[0]),['stepbyhand','returnai']);
 const draft=m.debitNoteEmail(c);assert.match(draft.to,/example\.test$/,'the demo vendor address');
 ap.byHand(c,{stepId:'issue',actor:'Asha',reason:'Checked the note and sent it',email:{subject:'Debit note for PRG',body:'Edited body'}});
 assert.equal(c.stage,2);assert.equal(c.control,'HUMAN','the person keeps control');
 assert.equal(c.debitNoteEmail.subject,'Debit note for PRG');assert.equal(c.debitNoteEmail.body,'Edited body');assert.equal(c.debitNoteEmail.to,draft.to);assert.equal(c.debitNoteEmail.status,'SENT_SIMULATED');
 assert.equal(c.autopilot.trail.find(t=>t.stepId==='issue').by,'Asha');
 assert.throws(()=>ap.byHand(c,{stepId:'issue',actor:'Asha',reason:'again please'}),/STEP_NOT_CURRENT/);
 assert.throws(()=>ap.byHand(c,{stepId:'response',actor:'Asha',reason:'short'}),/at least 8/);
});
test('Do it by hand goes through the shared action path, also for a step a person owns',()=>{
 const c=fresh();applyAction(c,{type:'AUTOPILOT_START',stepMode:true},{actor:'QA',autopilot:true});let mv;
 while((mv=ap.nextMove(c)).id!=='verify'){if(mv.kind==='HANDOVER'){ap.handover(c,'QA');continue;}ap.step(c,{expected:mv.id,simulateAgents:true});}
 applyAction(c,{type:'AUTOPILOT_BY_HAND',stepId:'verify',reason:'Compared the email with the record'},{actor:'Asha',autopilot:true});
 assert.equal(c.autopilot.trail.at(-1).stepId,'verify');assert.equal(c.autopilot.trail.at(-1).by,'Asha');assert.equal(ap.nextMove(c).id,'sap');
});
test('two demo emails for the same programme are separate requests, so the second claim is not a duplicate of the first',()=>{
 const one=emailed(),two=mail.receive([],{...mail.sample('clean'),at:'2026-12-12T10:00:00.000Z',messageId:'clean-2'}).case;
 ap.start(one,{});run(one);assert.ok(one.stage>=2&&one.outputIssued);
 ap.start(two,{});let mv;while((mv=ap.nextMove(two)).id!=='issue'){if(mv.kind==='HANDOVER'){ap.handover(two,'QA');continue;}ap.step(two,{expected:mv.id,simulateAgents:true});}
 assert.equal(two.stage,1);assert.doesNotThrow(()=>m.checkClaimRegistry(two,[one,two]));
 const same=JSON.parse(JSON.stringify(two));same.id='OTHER';same.sourceEmail={...one.sourceEmail};
 assert.throws(()=>m.checkClaimRegistry(same,[one,same]),/DUPLICATE|ENTITLEMENT/,'the same email twice is still a duplicate');
});
test('the What just happened panel shows only the latest step of the case',()=>{
 const U=require('../demo/lifecycle/autopilot-ui.js'),c=fresh();ap.start(c,{stepMode:true});
 ap.step(c,{expected:ap.nextMove(c).id,simulateAgents:true});const t=c.autopilot.trail.at(-1);
 const r={ok:true,stepId:t.stepId,stage:t.stage};assert.equal(U.current(c,ap.nextMove(c),r),true);
 ap.step(c,{expected:ap.nextMove(c).id,simulateAgents:true});assert.equal(U.current(c,ap.nextMove(c),r),false,'an older result is not shown against a later step');
 assert.equal(U.current(c,ap.nextMove(c),{ok:true,stepId:'classify',stage:1}),false,'same step id on another workbench never matches');
});
test('blocked and unavailable errors read as plain, actionable sentences',()=>{
 const S=require('../core/lifecycle-steps');
 for(const code of ['LIFECYCLE_ACTION_BLOCKED:BUSINESS_DUPLICATE_CLAIM:VD-011','AUTOPILOT_AGENT_NOT_READY','CASE_LEDGER_UNAVAILABLE','LIFECYCLE_ACTION_BLOCKED:PROGRAM_ENTITLEMENT_EXCEEDED']){
  const t=S.reasonText(code);assert.doesNotMatch(t,/[A-Z]{3,}_[A-Z]{3,}/,code+' -> '+t);assert.ok(t.length>20);}
});
