'use strict';
// A person who holds a case can finish every step of every workbench by hand on the step screen, edit its values,
// and hand the next step back to the autopilot. Agent-checked values carry their check; edited values say so.
const test=require('node:test'),assert=require('node:assert/strict');
const m=require('../core/lifecycle-model'),P=require('../core/lifecycle-autopilot'),U=require('../demo/lifecycle/autopilot-ui'),S=require('../core/lifecycle-steps');
const planned=c=>{const ctl=c.control;try{c.control='AI';return P.nextMove(c);}finally{c.control=ctl;}};
function held(scenario){const c=m.makeCases().find(x=>x.scenario===scenario);m.upgradeFo(c);P.start(c,{actor:'Asha',stepMode:true});c.control='HUMAN';return c;}
function byHandAll(c,values={}){const done=[];
 for(let i=0;i<60&&c.stage<4;i++){const mv=planned(c);if(mv.kind==='DONE')break;
  assert.ok(['ACT','AGENT','HANDOVER'].includes(mv.kind)||mv.compare==='source',mv.kind+' '+mv.stepId+' '+(mv.reason||''));
  P.byHand(c,{stepId:mv.stepId,actor:'Asha',reason:'Checked the values on the step screen',values:values[mv.stepId]});done.push(mv.stepId);}
 return done;}
for(const sc of ['LC-S01','LC-S02','LC-S04','LC-S08'])test(sc+': a whole case is resolved by hand, step by step, while the person holds it',()=>{
 const c=held(sc),done=byHandAll(c);
 assert.equal(c.stage,4);assert.equal(c.control,'HUMAN');
 for(const id of ['completeness','calculate','quality','verify','sap','readback','sales','claim','claimqa','approve','issue','response','confirm','route','reconcile','postqa','post','clear','close'])assert.ok(done.includes(id),id+' done by hand');
});
test('edits on the step screen flow through: FO units and funding, BO units sold, the vendor reply',()=>{
 const c0=held('LC-S01'),L=c0.frontOffice.requestedLines;
 const c=held('LC-S01');byHandAll(c,{calculate:{['qty:'+L[0].id]:L[0].quantity+10,rate:c0.rate+1}});
 assert.equal(c.approved,c0.approved+10);assert.equal(c.rate,c0.rate+1);assert.equal(m.totals(c).claim,c.sold*(c0.rate+1));
 assert.deepEqual(c.handEdits.calculate.rate,{...c.handEdits.calculate.rate,from:c0.rate,to:c0.rate+1,by:'Asha'});
 const d=held('LC-S01');let first;
 for(let i=0;i<60&&d.stage<4;i++){const mv=planned(d);let v;if(mv.stepId==='sales'&&mv.kind!=='HANDOVER'||mv.kind==='HANDOVER'&&mv.stepId==='sales'){m.backOffice(d);first=m.backOffice(d).preparedLines[0];v={['sold:'+first.id]:first.quantity-5};}if(mv.stepId==='response'&&!d.recovery?.credits?.length)v={vendorReply:'PARTIAL_CREDIT'};P.byHand(d,{stepId:mv.stepId,actor:'Asha',reason:'Checked the values on the step screen',values:v});}
 assert.equal(d.stage,4);assert.equal(d.sold,c0.sold-5);assert.equal(d.autopilot.vendorScenario,'PARTIAL_CREDIT');
 const sales=P.form(d,'sales').find(f=>f.key==='sold:'+first.id);assert.equal(sales.edited.to,first.quantity-5);
 assert.ok(d.history.some(h=>h.title==='Edited by a person'));
});
test('a value that breaks the agent\'s check is refused with a plain reason',()=>{
 const c=held('LC-S01'),L=c.frontOffice.requestedLines;let mv=planned(c);
 while(mv.stepId!=='calculate'){P.byHand(c,{stepId:mv.stepId,actor:'Asha',reason:'Checked the values on the step screen'});mv=planned(c);}
 assert.throws(()=>P.byHand(c,{stepId:'calculate',actor:'Asha',reason:'Checked the values on the step screen',values:{['qty:'+L[0].id]:1}}),/cannot be fewer than/);
});
test('the workbench pause does not block a person: Start shows at the top while held, and Do it by hand passes it',()=>{
 const c=held('LC-S01');let mv=planned(c);while(mv.kind!=='HANDOVER'){P.byHand(c,{stepId:mv.stepId,actor:'Asha',reason:'Checked the values on the step screen'});mv=planned(c);}
 const h={esc:x=>String(x??''),steps:S,model:m,money:(_,v)=>'$'+v,totals:m.totals};
 assert.match(U.panel(c,h),/data-act="aphandover">Start Back Office</);
 P.handover(c,'Asha');assert.equal(planned(c).stepId,'sales');
 const d=held('LC-S01');mv=planned(d);while(mv.kind!=='HANDOVER'){P.byHand(d,{stepId:mv.stepId,actor:'Asha',reason:'Checked the values on the step screen'});mv=planned(d);}
 P.byHand(d,{stepId:'sales',actor:'Asha',reason:'Confirmed the sales pulled from SAP'});assert.equal(planned(d).stepId,'claim');
});
test('hand the next step back to the autopilot when marking a step complete',()=>{
 const c=held('LC-S01'),mv=planned(c);P.byHand(c,{stepId:mv.stepId,actor:'Asha',reason:'Checked the values on the step screen',handBack:true});
 assert.equal(c.control,'AI');assert.equal(P.nextMove(c).kind,'ACT');
});
test('one screen for agent and person: inputs while held, green ticks naming the check once the agent did it',()=>{
 const h={esc:x=>String(x??''),steps:S,model:m,money:(_,v)=>'$'+v,totals:m.totals};
 const c=held('LC-S01');let mv=planned(c);while(mv.stepId!=='sales'){P.byHand(c,{stepId:mv.stepId,actor:'Asha',reason:'Checked the values on the step screen'});mv=planned(c);}
 const form=U.stepValues(c,'sales',h,{form:true});assert.match(form,/data-vfield="sold:/);
 const a=m.makeCases().find(x=>x.scenario==='LC-S01');m.upgradeFo(a);P.start(a,{actor:'Asha'});
 for(let i=0;i<30&&a.stage<2;i++){const x=P.nextMove(a);if(x.kind==='HANDOVER'){P.handover(a,'Asha');continue;}P.step(a,{simulateAgents:true});}
 const shown=U.stepValues(a,'calculate',h);assert.match(shown,/class="vmark" title="Checked by Program validation agent: /);
 assert.match(U.stepValues(c,'calculate',h),/class="vmark hand" title="Confirmed by Asha by hand/);
 for(const st of S.STEPS)for(const s of st)assert.ok(Array.isArray(P.form(a,s.id)),s.id);
});
