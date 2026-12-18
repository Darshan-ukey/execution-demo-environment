'use strict';
// Every step tile on every workbench opens that step's own output for the case: what came in, what was read,
// what was checked, what the agent said and what the step produced.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const FILES=['../core/lifecycle-steps.js','../core/lifecycle-model.js','../core/lifecycle-mail.js','../core/lifecycle-autopilot.js','../core/lifecycle-guided.js','../demo/lifecycle/lifecycle-screens.js','../demo/lifecycle/autopilot-ui.js','../demo/lifecycle/step-output.js','../demo/lifecycle/guided-ui.js','../demo/lifecycle/lifecycle.js'];
function harness(){
 const nodes=new Map(),listeners={},store=new Map();
 const node=id=>{if(!nodes.has(id))nodes.set(id,{children:[],appendChild(){},setAttribute(){},querySelector:()=>({}),innerHTML:'',textContent:'',value:'',style:{},focus(){},setSelectionRange(){},showModal(){this.open=true;},close(){this.open=false;}});return nodes.get(id);};
 const el=()=>({children:[],querySelector:()=>({}),setAttribute(){},appendChild(){},remove(){},addEventListener(){},classList:{add(){},remove(){},toggle(){},contains(){return false;}},style:{}});
 const ctx={document:{createElement:el,body:el(),getElementById:node,addEventListener:(k,fn)=>listeners[k]=fn,querySelector:()=>null,activeElement:null},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},window:null,console,Intl,Date,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},Blob,URL,location:{hash:'',protocol:'https:'}};
 ctx.window=ctx;ctx.scrollTo=()=>{};vm.createContext(ctx);
 for(const f of FILES)vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 return {ctx,store,toast:()=>node('toast').textContent,app:()=>node('app').innerHTML,click:d=>listeners.click({target:{closest:()=>({dataset:d})}}),change:t=>listeners.change({target:t})};
}
const wait=()=>new Promise(r=>setImmediate(r));
const panelOf=html=>{const i=html.indexOf('class="step-output');assert.ok(i>=0,'the step output panel is on screen');return html.slice(i);};
async function walk(h,id){
 h.ctx.LifecycleDemo.openCase(id);h.click({act:'apstartstep'});
 for(let n=0;n<80;n++){const c=h.ctx.LifecycleDemo.getCases().find(x=>x.id===id);if(c.stage===4)return c;h.click({act:'apnext'});await wait();await wait();}
 throw Error('case did not close step by step');
}
test('each step tile is a button that opens its output, on every workbench of a case walked step by step',async()=>{
 const h=harness();h.ctx.LifecycleDemo.openCase('VD-011');h.click({act:'apstartstep'});
 // Before anything runs, every tile can be opened and a step not yet run says so.
 assert.match(h.app(),/class="step-tile" data-stepout="quality"/);
 h.click({stepout:'sap'});assert.match(panelOf(h.app()),/has not run yet/);
 h.click({stepout:''});
 // One press: the panel follows the latest finished step.
 h.click({act:'apnext'});await wait();await wait();
 let c=h.ctx.LifecycleDemo.getCases().find(x=>x.id==='VD-011');const first=c.autopilot.trail.at(-1).stepId;
 assert.match(panelOf(h.app()),new RegExp('data-step-output="'+first+'"'));assert.match(h.app(),/Following the latest step/);
 c=await walk(h,'VD-011');assert.equal(c.stage,4);
 const expect={0:{calculate:/Discount maths per line/,quality:/Commercial validation|policy_analysis|result/,sap:/SAP agreement/,readback:/Read back from SAP/},1:{sales:/Sales pulled from SAP/,claim:/Claim by SKU/,issue:/Debit notes/},2:{send:/Email to the vendor/,response:/Vendor credit notes|Vendor dispute/,match:/Credit matched to debit|Vendor credit notes/,route:/AP instruction/},3:{reconcile:/· result/,post:/AP posting/,close:/Case closed/}};
 for(const [stage,steps] of Object.entries(expect)){
  h.click({stage:String(stage)});
  for(const [id,re] of Object.entries(steps)){h.click({stepout:id});const p=panelOf(h.app());assert.match(p,new RegExp('data-step-output="'+id+'"'),'stage '+stage+' '+id);assert.match(p,re,'stage '+stage+' '+id);assert.doesNotMatch(p,/has not run yet/,'stage '+stage+' '+id);assert.match(h.app(),new RegExp('class="[^"]*picked[^"]*"[^>]*>\\s*<button class="step-tile" data-stepout="'+id+'"'),'the picked tile is marked');}
 }
});
test('an emailed case shows what arrived, how it was classified, what was read and what was checked',async()=>{
 const h=harness(),M=h.ctx.LifecycleMail;
 h.ctx.LifecycleDemo.openCase('VD-011');
 // The browser-only demo inbox: a complete programme email becomes a case.
 const out=vm.runInContext(`(()=>{const s=LifecycleMail.sample('clean');return LifecycleMail.receive([],{...s,at:'2026-12-12T09:00:00.000Z',messageId:'clean'});})()`,h.ctx);
 const c=out.case,P=h.ctx.LifecycleAutopilot,O=h.ctx.LifecycleStepOutput;
 P.start(c,{actor:'QA',stepMode:true});
 const helpers={STAGES:h.ctx.LifecycleModel.STAGES,model:h.ctx.LifecycleModel,steps:h.ctx.LifecycleSteps,esc:s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])),money:(x,v)=>String(v),totals:h.ctx.LifecycleModel.totals};
 assert.deepEqual(Array.from(c.autopilot.trail,t=>t.move),['receive'],'step by step records only the opened case');
 let p=O.panel(c,0,helpers,'receive');assert.match(p,/Email received/);assert.match(p,new RegExp(c.id));assert.match(p,new RegExp(M.sample('clean').subject.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
 for(let i=0;i<4;i++){const mv=P.nextMove(c);P.step(c,{expected:mv.id,simulateAgents:true});}
 p=O.panel(c,0,helpers,'classify');assert.match(p,/How the request was classified/);
 p=O.panel(c,0,helpers,'extract');assert.match(p,/SKU lines read/);assert.match(p,/AST-TAB-10/);
 p=O.panel(c,0,helpers,'completeness');assert.match(p,/Completeness checks/);assert.match(p,/checks pass/);
 p=O.panel(c,0,helpers,'calculate');assert.match(p,/Discount maths per line/);
 p=O.panel(c,0,helpers,'');assert.match(p,/data-step-output="calculate"/,'with no pick the panel follows the latest finished step');
});
test('pace and new-case run mode are kept in this browser and shown on screen',()=>{
 const h=harness();h.ctx.LifecycleDemo.openCase('VD-011');h.click({act:'apstart'});
 assert.match(h.app(),/data-appace="1"/);assert.match(h.app(),/<option value="8" selected>Presenter/);
 h.change({dataset:{appace:'1'},value:'15'});assert.equal(h.store.get('vd-ap-pace'),'15');assert.match(h.app(),/<option value="15" selected>Slow/);
 assert.match(h.app(),/stays on screen about 15 s/);
});

const barOf=html=>{const i=html.indexOf('<section class="decision-bar');assert.ok(i>=0,'the decision bar is on screen');return html.slice(i,html.indexOf('</section>',i));};
test('step by step: the decision bar offers a decision only when its own step is next, in every workbench',async()=>{
 const h=harness();h.ctx.LifecycleDemo.openCase('VD-011');h.click({act:'apstartstep'});
 const P=h.ctx.LifecycleAutopilot,S=h.ctx.LifecycleSteps,get=()=>h.ctx.LifecycleDemo.getCases().find(x=>x.id==='VD-011');
 const asks={0:/Verify &amp; create SAP agreement|Create SAP agreement for/,1:/Issue a debit/,2:/recovery for allocation/,3:/Post .* to AP|Clear and close/};
 const seen={ahead:0,decision:0};
 for(let n=0;n<80&&get().stage<4;n++){
  const c=get(),mv=P.nextMove(c),bar=barOf(h.app());const human=S.find(mv.stepId)?.kind==='HUMAN';
  if(['ACT','AGENT'].includes(mv.kind)&&!human){
   seen.ahead++;
   assert.match(bar,/class="decision-bar ahead"/,'step '+mv.stepId+' is not a decision');
   assert.match(bar,new RegExp('Next: step \\d of \\d, '+S.find(mv.stepId).name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
   assert.match(bar,/data-act="apnext"/);
   assert.doesNotMatch(bar,asks[c.stage],'no decision is offered before step '+mv.stepId);
   assert.doesNotMatch(bar,/data-act="submit"|data-act="openap"/);
  }else if(human){seen.decision++;assert.doesNotMatch(bar,/decision-bar ahead/,'the decision is offered at '+mv.stepId);assert.match(bar,/Your decision/);}
  h.click({act:'apnext'});await wait();await wait();
 }
 assert.equal(get().stage,4);assert.ok(seen.ahead>=12,'steps before decisions were checked: '+seen.ahead);assert.ok(seen.decision>=1,'a decision step was reached');
});
test('with the autopilot off, the decision bar is the usual one',()=>{
 const h=harness();h.ctx.LifecycleDemo.openCase('VD-011');
 const bar=barOf(h.app());assert.doesNotMatch(bar,/decision-bar ahead/);assert.match(bar,/Your decision/);
});
test('a received email that names a sample programme is labelled from how the email was read, and steps through classify and extract',()=>{
 const h=harness(),S=h.ctx.LifecycleScreens,P=h.ctx.LifecycleAutopilot;
 const c=h.ctx.LifecycleModel.makeCases().find(x=>x.id==='VD-011');
 c.sourceEmail={messageId:'DEMO-INBOX-1-ab',subject:'PRG-AST-1 delta programme',body:'Programme PRG-AST-1',sender:'pm@example.com'};
 c.extraction={execution:{mode:'LIVE_MODEL',model:'gemini-test'}};
 const strip=S.stepStrip(c,0,{model:h.ctx.LifecycleModel,blockers:h.ctx.LifecycleModel.blockers,status:h.ctx.LifecycleModel.status,steps:h.ctx.LifecycleSteps,esc:x=>String(x),money:(a,v)=>String(v),totals:h.ctx.LifecycleModel.totals,STAGES:h.ctx.LifecycleModel.STAGES,picked:''},true);
 assert.doesNotMatch(strip,/Sample case/);assert.match(strip,/Email read by AI \(gemini-test\)/);
 P.start(c,{actor:'QA',stepMode:true});
 assert.deepEqual(Array.from(c.autopilot.trail,t=>t.move),['receive']);
 assert.equal(P.nextMove(c).id,'classify');
 const sample=h.ctx.LifecycleModel.makeCases().find(x=>x.id==='VD-011');
 assert.match(S.stepStrip(sample,0,{model:h.ctx.LifecycleModel,blockers:h.ctx.LifecycleModel.blockers,status:h.ctx.LifecycleModel.status,steps:h.ctx.LifecycleSteps,esc:x=>String(x),money:(a,v)=>String(v),totals:h.ctx.LifecycleModel.totals,STAGES:h.ctx.LifecycleModel.STAGES,picked:''},true),/Sample case: system, rule and AI steps are simulated/);
});
test('the commercial activity step and the claim step each show only their own output',()=>{
 const m=require('../core/lifecycle-model'),out=require('../demo/lifecycle/step-output.js');
 const c=JSON.parse(JSON.stringify(m.makeCases().find(x=>x.scenario==='LC-S01'&&x.stage===0)));c.stage=1;c.backOffice=m.backOffice(c);
 const h={model:m,money:(_,v)=>'$'+v,totals:m.totals,steps:require('../core/lifecycle-steps'),esc:x=>String(x)};
 const text=id=>JSON.stringify(out.facts?out.facts(c,id,h):out.sections(c,id,h));
 assert.match(text('sales'),/Sales pulled from SAP \(simulated\)/);assert.doesNotMatch(text('sales'),/Admission checks/);
 assert.match(text('claim'),/Admission checks/);assert.doesNotMatch(text('claim'),/Invoice/,'the claim does not list the sales invoices again');
});

test('step 9 ends the Front Office with a green Validated result when SAP matches the approved programme',()=>{
 const ctx=vm.createContext({console,Date,Intl});ctx.window=ctx;
 for(const f of ['../core/lifecycle-steps.js','../core/lifecycle-model.js','../core/lifecycle-mail.js','../core/lifecycle-autopilot.js','../demo/lifecycle/step-output.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 const M=ctx.LifecycleModel,P=ctx.LifecycleAutopilot,S=ctx.LifecycleSteps,O=ctx.LifecycleStepOutput;
 const all=M.makeCases(),c=all.find(x=>x.id==='LC-S01')||all[0];P.start(c,{actor:'Aisha Shah',stepMode:true});
 const h={esc:x=>String(x??''),model:M,steps:S,money:(c,v)=>String(v),STAGES:['Front Office','Back Office','Collection','AP Posting'],running:()=>null,remote:false,viewingRun:false,totals:M.totals};
 const before=O.panel(c,0,h,'readback');assert.doesNotMatch(before,/so-validated/,'no result before step 9 runs');
 for(let i=0;i<14;i++){const m=P.nextMove(c);if(!['ACT','AGENT','FAIL'].includes(m.kind))break;P.step(c,{expected:m.id,actor:'Aisha Shah',simulateAgents:true});}
 const html=O.panel(c,0,h,'readback');
 assert.match(html,/✓ Validated: programme .+ matches SAP/);
 assert.match(html,/(\d+) of \1 fields match the approved programme/);
 assert.match(html,/Press Start Back Office to go on/);
 assert.equal(P.view(c,0).find(s=>s.id==='readback').status,'done');
});

test('looking back at the Front Office shows step 9 ticked, and the handover shows the simulated commercial activity',()=>{
 const ctx=vm.createContext({console,Date,Intl});ctx.window=ctx;
 for(const f of ['../core/lifecycle-steps.js','../core/lifecycle-model.js','../core/lifecycle-mail.js','../core/lifecycle-autopilot.js','../demo/lifecycle/autopilot-ui.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 const M=ctx.LifecycleModel,P=ctx.LifecycleAutopilot,S=ctx.LifecycleSteps,U=ctx.LifecycleAutopilotUI;
 const all=M.makeCases(),c=all.find(x=>x.id==='LC-S01')||all[0];P.start(c,{actor:'Aisha Shah',stepMode:true});
 for(let i=0;i<14;i++){const m=P.nextMove(c);if(!['ACT','AGENT','FAIL'].includes(m.kind))break;P.step(c,{expected:m.id,actor:'Aisha Shah',simulateAgents:true});}
 assert.equal(P.nextMove(c).kind,'HANDOVER');
 const snap={...c.snapshots[0],history:c.history,readOnly:true,pastView:true};
 assert.ok(P.view(snap,0).every(s=>s.status==='done'),'every Front Office step, step 9 included, shows done when looked at later');
 const h={esc:x=>String(x??''),model:M,steps:S,money:(c,v)=>String(v)+' '+c.currency,totals:M.totals,lastStep:()=>null,pace:8};
 const html=U.panel(c,h);
 assert.match(html,/Commercial activity simulated/);
 assert.match(html,new RegExp(c.sold+' units sold under '+c.program));
 assert.match(html,/claimable/);
 assert.match(html,/Start Back Office/);
});

test('the debit note email lists the claim line by line, and Collection step 2 shows the vendor reply in the working pane',()=>{
 const M=require('../core/lifecycle-model.js'),P=require('../core/lifecycle-autopilot.js');
 const all=M.makeCases(),c=all.find(x=>x.id==='LC-S01')||all[0];P.start(c,{actor:'A',stepMode:true});
 for(let i=0;i<40;i++){const m=P.nextMove(c);if(m.kind==='HANDOVER'){if(c.stage>=2)break;P.handover(c,'A');continue;}if(!['ACT','AGENT','FAIL'].includes(m.kind))break;P.step(c,{expected:m.id,actor:'A',simulateAgents:true});}
 const body=M.debitNoteEmail(c).body;
 assert.match(body,/^Dear /);assert.doesNotMatch(body,/Hello, .* claims/);
 assert.match(body,/units x [\d.]+ \w+ = [\d.]+ \w+/,'each claim line shows units, rate and line amount');
 assert.match(body,/Total claim: \d+ units/);
 const src=fs.readFileSync(path.join(__dirname,'../demo/lifecycle/step-output.js'),'utf8');
 assert.match(src,/title:'Claim lines'/);assert.match(src,/title:'Vendor reply email'/);assert.match(src,/slice\(0,4000\)/);
});

test('FO step 4 lists the vendor, vendor code, reseller and price list checks, and a wrong reseller fails',()=>{
 const ctx=vm.createContext({console,Date,Intl});ctx.window=ctx;
 for(const f of ['../core/lifecycle-steps.js','../core/lifecycle-model.js','../core/lifecycle-mail.js','../core/lifecycle-autopilot.js','../demo/lifecycle/step-output.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 const M=ctx.LifecycleModel,P=ctx.LifecycleAutopilot,S=ctx.LifecycleSteps,O=ctx.LifecycleStepOutput;
 const all=M.makeCases(),c=all.find(x=>x.id==='LC-S01')||all[0];P.start(c,{actor:'A',stepMode:true});
 for(let i=0;i<4;i++){const m=P.nextMove(c);if(!['ACT','AGENT','FAIL'].includes(m.kind))break;P.step(c,{expected:m.id,actor:'A',simulateAgents:true});}
 const h={esc:x=>String(x??''),model:M,steps:S,money:(c,v)=>String(v)+' '+c.currency,totals:M.totals,lastStep:()=>null,pace:8,STAGES:['FO','BO','Collection','AP'],when:String};
 const out=O.panel(c,0,h,'completeness');
 for(const x of [/Vendor is in the vendor master/,/Vendor code matches the vendor name/,/Reseller is registered with Aster Technologies/])assert.match(out,x);
 assert.doesNotMatch(out,/<td>Fail<\/td>/);
 const bad=O.panel({...c,reseller:'R-NOR-01'},0,h,'completeness');assert.match(bad,/Reseller is registered with Aster Technologies<\/td><td>Fail/);
});
