'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const m=require('../core/lifecycle-model'),P=require('../core/lifecycle-autopilot');
const mk=id=>{const c=m.makeCases().find(x=>x.scenario===id);m.upgradeFo(c);return c;};
const clone=x=>JSON.parse(JSON.stringify(x));
/** Drives a library case by hand to the Collection step where it waits for the vendor. */
function toResponse(id){const c=mk(id);P.start(c,{actor:'A',stepMode:true});for(let i=0;i<80;i++){c.control='AI';const mv=P.nextMove(c);if(c.stage===2&&mv.id==='response'||mv.kind==='DONE')break;if(mv.kind==='HANDOVER'){P.handover(c,'A');continue;}P.byHand(c,{stepId:mv.stepId,actor:'A',reason:'checked by hand ok'});}return c;}

test('LC-S05 waits for the requester and a simulated reply clears the clarification',()=>{
 const c=mk('LC-S05');const w=P.simWaits(c);
 assert.equal(w[0].kind,'clarification');assert.equal(w[0].stepId,'completeness');assert.equal(w[0].email,false);
 const plan=P.simPlan(c,'clarification'),facts=P.simFacts(c,plan),mail=P.simTemplate(c,plan,facts);
 assert.equal(P.simCheck(plan,facts,mail),null);
 P.simApply(c,plan,{...mail,writtenBy:'template'},'Tester');
 assert.equal(c.clarificationPending,false);assert.equal(c.clarified,true);
 assert.ok(c.history.some(h=>/reply received · simulated/.test(h.title)));
 assert.deepEqual(P.simWaits(c),[]);
});

test('vendor wait: rules pick an allowed outcome, wording varies, and the reply moves the case on',()=>{
 const seen=new Set(),bodies=new Set();
 for(let i=0;i<8;i++){const c=toResponse(i%2?'LC-S01':'LC-S03');const w=P.simWaits(c);
  assert.equal(w[0]?.kind,'vendor');assert.equal(w[0].stepId,'response');
  const plan=P.simPlan(c,'vendor');assert.ok(m.VENDOR_REPLIES.includes(plan.outcome));seen.add(plan.outcome);
  const facts=P.simFacts(c,plan),mail=P.simTemplate(c,plan,facts);bodies.add(mail.body);
  assert.equal(P.simCheck(plan,facts,mail),null,plan.outcome+': '+mail.body);
  P.simApply(c,plan,{...mail,writtenBy:'template'},'Tester');
  assert.ok(!P.simWaits(c).some(x=>x.kind==='vendor'),'vendor wait cleared for '+plan.outcome);}
 assert.ok(bodies.size>1,'replies should not all read the same');
});

test('simCheck rejects AI wording that drops or changes the amounts',()=>{
 const c=toResponse('LC-S01'),plan={...P.simPlan(c,'vendor'),outcome:'CREDIT_NOTE'},facts=P.simFacts(c,plan),good=P.simTemplate(c,plan,facts);
 assert.equal(P.simCheck(plan,facts,good),null);
 assert.ok(P.simCheck(plan,facts,{subject:'Credit',body:'We have issued a credit note, see the attachment for details.'}));
 assert.ok(P.simCheck(plan,facts,{...good,body:good.body+' Pay here https://example.com/pay'}));
 assert.ok(P.simCheck(plan,facts,{subject:'x',body:'short'}));
});

test('a closed case has nothing to simulate',()=>{
 const c=mk('LC-S01');c.stage=4;assert.deepEqual(P.simWaits(c),[]);
});

test('store: Simulate reply on LC-S05, a second press finds nothing, and bad mail is refused',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {PGlite}=require(process.env.VD_PGLITE_MODULE),fs=require('node:fs'),path=require('node:path');
 const {PostgresCaseLedger}=require('../core/postgres-case-ledger'),{LifecycleStore}=require('../core/lifecycle-store');
 const db=new PGlite(),pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};
 for(const name of ['001_unified_case_ledger.sql','002_gmail_oauth.sql','003_gmail_attachment_intake.sql','004_gmail_approval.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'..','db',name),'utf8'));
 const service=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:'sim-test'}),{env:{VD_LIFECYCLE_ENABLED:'true',VD_LIFECYCLE_AUTOPILOT:'true'}});
 const fx=m.makeCases().find(c=>c.scenario==='LC-S05');
 const c=await service.create({fixtureId:fx.id},'QA');
 const r=await service.simulateReply(c.id,'clarification','QA');
 assert.match(r.mail.writtenBy,/Template/);assert.equal(r.aiNote,'AI is switched off');
 assert.equal(r.case.clarificationPending,false);assert.equal(r.case.clarified,true);
 await assert.rejects(()=>service.simulateReply(c.id,'clarification','QA'),/LIFECYCLE_NOTHING_TO_REPLY/);
 const created=await service.create({fixtureId:m.makeCases().find(x=>x.scenario==='LC-S01').id},'QA');
 const bad={type:'SIMULATE_REPLY',kind:'clarification',outcome:null,mail:{subject:'x',body:'short'}};
 await assert.rejects(()=>service.act({caseId:created.id,expectedVersion:created.version,key:'k1',action:bad},'QA'),/LIFECYCLE_NOTHING_TO_REPLY|INVALID_SIMULATED_REPLY/);
});
