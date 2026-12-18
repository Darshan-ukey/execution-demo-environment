'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function page(server){const nodes=new Map(),listeners={};const node=id=>{if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',style:{},hidden:false,disabled:false,focus(){},setSelectionRange(){},showModal(){this.open=true;},close(){this.open=false;}});return nodes.get(id);};
 const posts=[];
 const fetch=async(url,init={})=>{const body=init.body?JSON.parse(init.body):null;if(body)posts.push(body);const data=server(url,body);return {ok:!data.error,json:async()=>data};};
 const ctx={document:{getElementById:node,addEventListener:(k,fn)=>listeners[k]=fn,activeElement:null},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},window:null,console,Intl,Date,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},Blob,URL,location:{hash:'',protocol:'https:'},fetch};ctx.window=ctx;ctx.scrollTo=()=>{};vm.createContext(ctx);
 for(const f of ['../core/lifecycle-steps.js','../core/lifecycle-model.js','../core/lifecycle-mail.js','../core/lifecycle-autopilot.js','../core/lifecycle-guided.js','../demo/lifecycle/lifecycle-screens.js','../demo/lifecycle/autopilot-ui.js','../demo/lifecycle/guided-ui.js','../demo/lifecycle/lifecycle.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
 return {node,posts,app:()=>node('app').innerHTML,click:d=>listeners.click({target:{closest:()=>({dataset:d})}})};}
const tick=()=>new Promise(r=>setImmediate(r));
test('connected workspace offers Receive an email, sends it to the server intake and opens the case',async()=>{
 const model=require('../core/lifecycle-model'),fixture=model.makeCases()[0];let list=[];
 const p=page((url,body)=>{
  if(body?.type==='LIFECYCLE_DEMO_EMAIL'){list=[{...fixture,id:'VD-demo-1',sourceEmail:{messageId:'DEMO-INBOX-1-a',subject:body.subject,body:body.body,sender:body.from}}];return {caseId:'VD-demo-1',source:'DEMO_INBOX',lifecycle:{status:'FIELDS_VALIDATED'}};}
  if(url.includes('lifecycle-status'))return {persistence:'POSTGRES'};
  return {cases:list};});
 assert.match(p.app(),/data-act="newemail"/);assert.equal(p.node('reconnectGmail').hidden,true);
 p.click({act:'connect'});for(let i=0;i<5;i++)await tick();
 assert.match(p.node('environmentMode').textContent,/Connected demo workspace/);
 assert.match(p.app(),/data-act="demoinbox"/);assert.doesNotMatch(p.app(),/data-act="newemail"/);assert.equal(p.node('reconnectGmail').hidden,false);
 p.click({act:'demoinbox'});const m=p.node('modal').innerHTML;
 assert.match(m,/Programme already in the master/);assert.match(m,/New programme: checked against the vendor price list/);assert.equal((m.match(/<option value="A:/g)||[]).length,30);assert.match(m,/Nothing is emailed back/);
 // The sample fills an editable email; the outcome tag goes in the subject.
 assert.equal(p.node('demoSubject').value,'Load PRG-AST-1');assert.match(p.node('demoBody').value,/program: PRG-AST-1/);
 p.node('demoOutcome').value='dispute';p.node('demoOutcome').onchange();assert.equal(p.node('demoSubject').value,'Load PRG-AST-1 [dispute]');
 p.node('demoBody').value=p.node('demoBody').value.replace('quantity 50','quantity 70');p.node('demoFrom').value='pm-gtm.demo@wns.com';
 await p.node('demoSend').onclick();for(let i=0;i<5;i++)await tick();
 const sent=p.posts.find(x=>x.type==='LIFECYCLE_DEMO_EMAIL');assert.equal(sent.subject,'Load PRG-AST-1 [dispute]');assert.match(sent.body,/quantity 70/);assert.equal(sent.replyTo,undefined);
 assert.match(p.app(),/VD-demo-1/);assert.match(p.app(),/Demo inbox/);
});
test('demo data mode keeps its own local email dialog and hides Reconnect Gmail',()=>{
 const p=page(()=>({cases:[]}));assert.match(p.app(),/data-act="newemail"/);assert.doesNotMatch(p.app(),/data-act="demoinbox"/);assert.equal(p.node('reconnectGmail').hidden,true);
});
