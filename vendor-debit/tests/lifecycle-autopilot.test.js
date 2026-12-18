'use strict';
// Autopilot: each case runs from programme load to AP close with no person, and stops for a person only on a failure or a low-confidence step.
const test=require('node:test'),assert=require('node:assert/strict');
const m=require('../core/lifecycle-model'),ap=require('../core/lifecycle-autopilot'),{applyAction}=require('../core/lifecycle-store');
const fresh=(scenario='LC-S01')=>JSON.parse(JSON.stringify(m.makeCases().find(c=>c.scenario===scenario&&c.stage===0)));
const RUN=['ACT','AGENT','FAIL'];
const mail=require('../core/lifecycle-mail');
const emailed=()=>mail.receive([],{...mail.sample('clean'),at:'2026-12-12T09:00:00.000Z',messageId:'clean'}).case;
function run(c,{through=false}={}){let mv,n=0;while(n++<80){mv=ap.nextMove(c);if(!RUN.includes(mv.kind))return mv;if(through)applyAction(c,{type:'AUTOPILOT',step:mv.id,simulate:true},{actor:'Workflow orchestrator',autopilot:true});else ap.step(c,{expected:mv.id,simulateAgents:true});}throw Error('autopilot did not settle');}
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
  assert.ok(c.history.some(h=>/^Commercial simulation generated/.test(h.title)));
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
 assert.equal(n[i+1].kind,'sales');assert.match(n[i+1].text,/eligible for a claim of 750 /);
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
