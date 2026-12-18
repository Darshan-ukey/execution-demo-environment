'use strict';
// Every step tile on every workbench opens that step's own output for the case: what came in, what was read,
// what was checked, what the agent said and what the step produced.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const FILES=['../core/lifecycle-steps.js','../core/lifecycle-model.js','../core/lifecycle-mail.js','../core/lifecycle-autopilot.js','../core/lifecycle-guided.js','../demo/lifecycle/lifecycle-screens.js','../demo/lifecycle/autopilot-ui.js','../demo/lifecycle/step-output.js','../demo/lifecycle/guided-ui.js','../demo/lifecycle/lifecycle.js'];
function harness(){
 const nodes=new Map(),listeners={},store=new Map();
 const node=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',style:{},focus(){},setSelectionRange(){},showModal(){this.open=true;},close(){this.open=false;}});return nodes.get(id);};
 const ctx={document:{getElementById:node,addEventListener:(k,fn)=>listeners[k]=fn,querySelector:()=>null,activeElement:null},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},window:null,console,Intl,Date,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},Blob,URL,location:{hash:'',protocol:'https:'}};
 ctx.window=ctx;ctx.scrollTo=()=>{};vm.createContext(ctx);
 for(const f of FILES)vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 return {ctx,store,app:()=>node('app').innerHTML,click:d=>listeners.click({target:{closest:()=>({dataset:d})}}),change:t=>listeners.change({target:t})};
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
 const expect={0:{calculate:/Discount calculated per line/,quality:/Program validation agent · result|policy_analysis|result/,sap:/SAP agreement/},1:{sales:/Sales pulled from SAP/,claim:/Claim lines/,issue:/Debit notes/},2:{send:/Email to the vendor/,response:/Vendor credit notes|Vendor dispute/,match:/Credit matched to debit|Vendor credit notes/,route:/AP instruction/},3:{reconcile:/· result/,post:/AP posting/,close:/Case closed/}};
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
 p=O.panel(c,0,helpers,'completeness');assert.match(p,/Required details/);assert.match(p,/checks pass/);
 p=O.panel(c,0,helpers,'calculate');assert.match(p,/Discount calculated per line/);
 p=O.panel(c,0,helpers,'');assert.match(p,/data-step-output="calculate"/,'with no pick the panel follows the latest finished step');
});
test('pace and new-case run mode are kept in this browser and shown on screen',()=>{
 const h=harness();h.ctx.LifecycleDemo.openCase('VD-011');h.click({act:'apstart'});
 assert.match(h.app(),/data-appace="1"/);assert.match(h.app(),/<option value="8" selected>Presenter/);
 h.change({dataset:{appace:'1'},value:'15'});assert.equal(h.store.get('vd-ap-pace'),'15');assert.match(h.app(),/<option value="15" selected>Slow/);
 assert.match(h.app(),/stays on screen about 15 s/);
});
