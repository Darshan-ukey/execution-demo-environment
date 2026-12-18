'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const g=require('../core/lifecycle-guided');
const play=b=>b.frames.length*1.3+b.checks*1.5;
const CORE=g.SCENARIOS.filter(s=>!s.special),SPECIAL=g.SCENARIOS.filter(s=>s.special);
test('every guided scenario plays from email to close, the same way each time',()=>{
 assert.equal(g.SCENARIOS.length,17);assert.equal(CORE.length,12);
 for(const s of CORE){
  const a=g.build(s.id),b=g.build(s.id),strip=x=>x.frames.map(f=>[f.title,f.agent,f.workbench,f.checks]);
  assert.deepEqual(strip(a),strip(b),s.id+' is deterministic');
  assert.deepEqual(a.frames.slice(0,3).map(f=>f.stepId),['receive','classify','extract'],s.id+' starts with the email');
  assert.equal(a.frames.at(-1).after.stage,4,s.id+' closes');
  for(const w of ['Front Office','Back Office','Collections','AP & reconciliation'])assert.ok(a.frames.some(f=>f.workbench===w),s.id+' visits '+w);
  assert.ok(a.frames.some(f=>/Commercial simulation/.test(f.title)),s.id+' runs the commercial simulation');
  for(const f of a.frames){assert.ok(f.agent,s.id+' names who did '+f.title);assert.ok(f.checks.length,s.id+' shows checks for '+f.title);for(const c of f.checks)for(const k of ['field','value','source','rule','result'])assert.ok(c[k]!==undefined&&c[k]!=='',s.id+' '+f.title+' check has '+k);}
  const secs=play(a);assert.ok(secs>=100&&secs<=190,s.id+' plays in about 2 to 3 minutes at 1x, got '+secs);
 }
});
test('scenarios with a person stop once with evidence, then a person step and the agents carry on',()=>{
 for(const s of g.SCENARIOS){
  const b=g.build(s.id),h=b.frames.filter(f=>f.handover),p=b.frames.filter(f=>f.person);
  if(!s.decide){assert.equal(h.length,0,s.id);assert.equal(p.length,0,s.id);continue;}
  assert.equal(h.length,1,s.id);assert.equal(p.length,1,s.id);
  const i=b.frames.indexOf(h[0]);assert.equal(b.frames[i+1],p[0],s.id+' person step follows the handover');assert.ok(s.decide.who?.name,s.id+' names the reviewer');assert.equal(p[0].agent,s.decide.who.name);assert.equal(h[0].handover.reviewer.name,s.decide.who.name);assert.ok(!/by you/.test(p[0].title),s.id);
  assert.ok(h[0].checks.some(c=>c.result==='flag'),s.id+' handover shows what failed');assert.ok(b.frames.slice(i+2).length>3,s.id+' agents carry on after the person');
 }
});
test('the commercial simulation and claim follow the sold units',()=>{
 const full=g.build('G01'),capped=g.build('G02'),v=(b,f)=>b.frames.find(x=>/Commercial simulation/.test(x.title)).checks.find(c=>c.field===f).value;
 assert.equal(v(full,'Eligible quantity'),'100 of 100 units');assert.equal(v(capped,'Eligible quantity'),'75 of 100 units');
 assert.equal(v(capped,'Claim eligible'),'750.00 USD');
 const portal=g.build('G12').frames.find(f=>/emailed/.test(f.title));assert.ok(portal.checks.some(c=>c.field==='Vendor portal'));assert.ok(portal.checks.some(c=>c.field==='Email to vendor'));
});
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function page(timers){const nodes=new Map(),listeners={};const node=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',style:{},focus(){},setSelectionRange(){},showModal(){},close(){}});return nodes.get(id);};
 const ctx={document:{getElementById:node,addEventListener:(k,fn)=>listeners[k]=fn},localStorage:{getItem:()=>null,setItem(){}},window:null,console,Intl,Date,setTimeout:(fn,ms)=>{if(timers){timers.push({fn,ms});return timers.length;}return 1;},clearTimeout(id){if(timers&&timers[id-1])timers[id-1].fn=null;},setInterval:()=>1,clearInterval(){},Blob,URL,location:{hash:''}};ctx.window=ctx;ctx.scrollTo=()=>{};vm.createContext(ctx);
 for(const f of ['../core/lifecycle-steps.js','../core/lifecycle-model.js','../core/lifecycle-mail.js','../core/lifecycle-autopilot.js','../core/lifecycle-guided.js','../demo/lifecycle/lifecycle-screens.js','../demo/lifecycle/autopilot-ui.js','../demo/lifecycle/guided-ui.js','../demo/lifecycle/lifecycle.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 return {app:()=>node('app').innerHTML,click:d=>listeners.click({target:{closest:()=>({dataset:d})}})};}
test('the guided page lists the scenarios and plays one on the real workbench with a person step',()=>{
 const p=page();p.click({nav:'guided'});assert.match(p.app(),/Guided scenario 12/);assert.equal((p.app().match(/data-guided="run"/g)||[]).length,17);assert.match(p.app(),/Special claims and settlements/);assert.match(p.app(),/Guided scenario 17 · SPR closure/);
 p.click({guided:'run',gid:'G10'});assert.match(p.app(),/gd-screen" inert/);assert.match(p.app(),/Email received/);assert.match(p.app(),/Checking now/);assert.match(p.app(),/case-bar/,'the real workbench screen is drawn');
 let n=0;while(!/data-guided="decide"/.test(p.app())&&n++<400)p.click({guided:'step'});
 assert.match(p.app(),/Validate and push to SAP/);assert.match(p.app(),/Done so far/);
 p.click({guided:'decide'});n=0;while(!/Scenario complete/.test(p.app())&&n++<600)p.click({guided:'step'});
 assert.match(p.app(),/Scenario complete/);assert.match(p.app(),/one step validated by a person/);
 p.click({guided:'restart'});assert.match(p.app(),/Email received/);p.click({guided:'exit'});assert.match(p.app(),/Guided scenario 1</);
});

test('the five special claim scenarios play from Back Office or Collections to close, the same way each time',()=>{
 assert.deepEqual(SPECIAL.map(s=>s.id),['G13','G14','G15','G16','G17']);
 for(const s of SPECIAL){
  const a=g.build(s.id),b=g.build(s.id),strip=x=>x.frames.map(f=>[f.title,f.agent,f.workbench,f.checks,f.after]);
  assert.deepEqual(strip(a),strip(b),s.id+' is deterministic');
  assert.equal(a.frames.at(-1).after.status,'Closed',s.id+' closes');assert.equal(a.frames.at(-1).workbench,'Closed');
  assert.ok(!a.frames.some(f=>f.workbench==='Front Office'),s.id+' has no Front Office load');
  for(const w of ['Collections','AP & reconciliation'])assert.ok(a.frames.some(f=>f.workbench===w),s.id+' visits '+w);
  assert.ok(a.frames.every((f,i)=>i===0||f.stage>=a.frames[i-1].stage),s.id+' moves forward through the workbenches');
  for(const f of a.frames){assert.equal(f.after.kind,'special');assert.ok(f.agent);assert.ok(f.checks.length,s.id+' '+f.title);for(const c of f.checks)for(const k of ['field','value','source','rule','result'])assert.ok(c[k]!==undefined&&c[k]!=='',s.id+' '+f.title+' check has '+k);}
  const secs=play(a);assert.ok(secs>=95&&secs<=190,s.id+' plays in about 2 minutes at 1x, got '+secs);
 }
});
test('special claim amounts follow the DTP rules',()=>{
 const val=(id,title,field)=>g.build(id).frames.find(f=>f.title===title).checks.find(c=>c.field===field).value;
 assert.equal(val('G13','Credit split across the three claims','Total allocated'),'1150.00 USD of 1150.00 USD');
 assert.equal(val('G14','Claim built from stock held','Claim total'),'800.00 EUR');
 assert.equal(val('G14','Claim built from stock held','SKU-NOR-5'),'No cost change · left out');
 assert.equal(val('G14','Dispute on hold','Dispute'),'Not raised yet');
 assert.equal(val('G15','RTV claim built','Claim'),'5 × 100.00 USD = 500.00 USD');
 assert.equal(val('G15','Quantity difference found','Reclaim'),'RC-MER-0412 · 100.00 USD');
 assert.equal(val('G16','Split checked','Split total'),'1800.00 USD + 1200.00 USD = 3000.00 USD');
 const spr=g.build('G17'),h=spr.frames.findIndex(f=>f.handover);
 assert.ok(h>0&&spr.frames[h].checks.some(c=>c.field==='Close'&&c.value==='Blocked'),'SPR closing is blocked until both approvals');
 assert.ok(spr.frames.slice(0,h).every(f=>!/Closing entries|Posted/.test(f.title)),'nothing posts before the second approval');
});
test('a special scenario plays on the claim sheet with a person step',()=>{
 const p=page();p.click({nav:'guided'});p.click({guided:'run',gid:'G15'});
 assert.match(p.app(),/gd-sheet/);assert.match(p.app(),/VD-151 · Meridian Systems/);assert.match(p.app(),/Return authorisation received/);
 let n=0;while(!/data-guided="decide"/.test(p.app())&&n++<400)p.click({guided:'step'});
 assert.match(p.app(),/Send the proof of delivery to the vendor/);assert.match(p.app(),/POD-MER-0412/);
 p.click({guided:'decide'});n=0;while(!/Scenario complete/.test(p.app())&&n++<600)p.click({guided:'step'});
 assert.match(p.app(),/one step validated by a person/);assert.match(p.app(),/Closed/);
 p.click({guided:'run',gid:'G10'});assert.match(p.app(),/case-bar/);assert.doesNotMatch(p.app(),/gd-sheet/,'the original scenarios still use the real workbench');
});

test('person steps play hands-free: the reviewer is shown, the button is pressed by name and the run carries on',()=>{
 for(const id of ['G10','G17']){
  const t=[],p=page(t);p.click({nav:'guided'});p.click({guided:'run',gid:id});
  const seen=[];let n=0;
  while(!/Scenario complete/.test(p.app())&&n++<3000){const next=t.find(x=>x.fn);if(!next)break;const fn=next.fn;next.fn=null;fn();const h=p.app();if(/gd-reviewer/.test(h))seen.push(/gd-pressed/.test(h)?'pressed':'reviewing');}
  assert.match(p.app(),/Scenario complete/,id+' finishes with no click');
  assert.ok(seen.includes('reviewing')&&seen.includes('pressed'),id+' shows the review, then the press');
  assert.ok(seen.indexOf('pressed')>seen.indexOf('reviewing'),id);
  const who=g.SCENARIOS.find(s=>s.id===id).decide.who.name;assert.match(p.app(),new RegExp('done by '+who));
 }
});
test('pause holds the run at the person step and the button still works by hand',()=>{
 const t=[],p=page(t);p.click({nav:'guided'});p.click({guided:'run',gid:'G08'});
 let n=0;while(!/gd-reviewer/.test(p.app())&&n++<3000){const next=t.find(x=>x.fn);if(!next)break;const fn=next.fn;next.fn=null;fn();}
 assert.match(p.app(),/Aisha Shah reviewing/);
 p.click({guided:'toggle'});assert.ok(!t.some(x=>x.fn),'nothing scheduled while paused');assert.match(p.app(),/reviewing the evidence/);
 p.click({guided:'decide'});assert.ok(!/gd-hand/.test(p.app()),'pressing by hand moves on');
});

test('the case view follows the steps: lines, funding, SAP box and checks appear only once their step has run',()=>{
 const p=page();p.click({nav:'guided'});p.click({guided:'run',gid:'G01'});
 const seen=[];let n=0,last='';
 while(!/<span class="on">Back Office/.test(p.app())&&n++<300){const a=p.app();if(a!==last){seen.push(a);last=a;}p.click({guided:'step'});}
 const intake=seen.filter(a=>/Front Office steps · [0-2] of|Steps · [0-2] of/.test(a));
 assert.ok(intake.length,'saw the first intake steps');
 for(const a of intake){assert.doesNotMatch(a,/discount calculated per line/);assert.doesNotMatch(a,/SAP agreement · simulated/);assert.doesNotMatch(a,/checks passed/);}
 const read=seen.find(a=>/Steps · 3 of/.test(a));assert.ok(read,'saw step 3 done');assert.match(read,/as read from the email/);assert.doesNotMatch(read,/discount calculated per line/);
 const bo=p.app();assert.match(bo,/Debit note not drafted yet/);assert.doesNotMatch(bo,/Debit note drafted by AI agent/);
 n=0;while(!/Debit note drafted by AI agent/.test(p.app())&&n++<200)p.click({guided:'step'});
 assert.match(p.app(),/Debit note drafted by AI agent/);
});
