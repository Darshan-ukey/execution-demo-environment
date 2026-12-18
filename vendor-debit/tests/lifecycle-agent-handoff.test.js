'use strict';
// Each specialist agent must receive a handoff the agent gateway accepts (12,000 characters at most).
const test=require('node:test'),assert=require('node:assert/strict');
const m=require('../core/lifecycle-model'),orch=require('../core/lifecycle-orchestrator'),{applyAction}=require('../core/lifecycle-store');
const upstream=Array.from({length:5},(_,i)=>({taskId:'task-'+i,agentId:'policy_analysis',output:{summary:'s'.repeat(1500),findings:Array(12).fill('f'.repeat(600)),nextActions:Array(6).fill('n'.repeat(400))}}));
function sizes(c){return orch.plan(c).map(s=>{const h=orch.fitHandoff(s.objective,{...orch.inputFor(c),upstream});return {id:s.id,h,n:JSON.stringify({objective:s.objective,handoff:h}).length};});}
test('handoffs stay under the gateway limit at every stage, with long earlier outputs',()=>{
 for(const scenario of ['LC-S01','LC-S02','LC-S05','LC-S07']){
  const c=m.makeCases().find(x=>x.scenario===scenario),seen=[];
  const check=()=>{for(const s of sizes(c)){assert.ok(s.n<=12000,scenario+' '+s.id+' '+s.n);seen.push(s.id);}};
  check();if(c.frontOffice.fieldReviews?.reseller?.status==='REVIEW')m.reviewFoField(c,'reseller','QA','Source independently verified');if(c.clarificationPending)m.reply(c);m.submitFo(c);check();
  m.submitBo(c);check();applyAction(c,{type:'VENDOR_REPLY',scenario:'DISPUTE'},{actor:'QA'});check();
  assert.ok(seen.includes('claim-preparation')&&seen.includes('dispute-investigation'));
 }
});
test('case facts are kept whole and the newest earlier output survives trimming',()=>{
 const c=m.makeCases().find(x=>x.scenario==='LC-S01');m.submitFo(c);m.submitBo(c);
 const base=orch.inputFor(c),h=orch.fitHandoff('x',{...base,upstream});
 assert.equal(h.upstreamTrimmed,true);assert.deepEqual(h.recovery,base.recovery);assert.deepEqual(h.terms,base.terms);
 assert.ok(h.upstream.length>=1);assert.equal(h.upstream.at(-1).taskId,'task-4');
});
test('a small handoff is passed on unchanged',()=>{const c=m.makeCases().find(x=>x.scenario==='LC-S01'),input={...orch.inputFor(c),upstream:[]};assert.equal(orch.fitHandoff('x',input),input);});
// A case that came in by email carries the whole thread and the extraction quotes into every later workbench.
// Before the fix the Collection and Reconciliation agents were refused with AGENT_INVALID_INPUT on such a case.
function emailCase(){
 const c=m.makeCases().find(x=>x.scenario==='LC-S01'),body=('Program PRG-AST-301 for Aster Technologies, valid 2026-12-01 to 2026-12-31. '.repeat(40)+'\nSKU | Qty | Discount\n'+Array.from({length:40},(_,i)=>`AST-SKU-${i} | ${10+i} | USD ${i+1} off per unit`).join('\n')).slice(0,7000);
 c.sourceEmail={messageId:'mail-1',subject:'Load PRG-AST-301',sender:'pm@example.test',body,messages:[{messageId:'mail-1',sender:'pm@example.test',subject:'Load PRG-AST-301',body}]};
 c.extraction={schemaVersion:'lifecycle-fields-3',complete:true,reviewRequired:false,fields:Object.fromEntries(Array.from({length:22},(_,i)=>['field'+i,{value:'value '+i,status:'VALID',applicable:true,confidence:0.93,source:{quote:body.slice(i*50,i*50+400),start:i*50,end:i*50+400,messageId:'mail-1'},expected:'value '+i}]))};
 return c;
}
test('an emailed case fits the gateway at every workbench, the Collection and AP agents included',()=>{
 const c=emailCase(),seen=[];
 const check=()=>{for(const s of sizes(c)){const raw=JSON.stringify({objective:s.objective,handoff:{...orch.inputFor(c),upstream}}).length;assert.ok(s.n<=12000,s.id+' '+s.n+' from '+raw);seen.push(s.id);
  // The figures the agent checks are never cut on the way to fitting.
  assert.deepEqual(s.h.terms,orch.inputFor(c).terms);assert.deepEqual(s.h.calculation,orch.inputFor(c).calculation);if(c.stage>=2)assert.deepEqual(s.h.recovery,orch.inputFor(c).recovery);
  if(raw>12000)assert.ok(Array.isArray(s.h.trimmed)&&s.h.trimmed.length,'says what was shortened');}};
 check();if(c.frontOffice.fieldReviews?.reseller?.status==='REVIEW')m.reviewFoField(c,'reseller','QA','Source independently verified');if(c.clarificationPending)m.reply(c);m.submitFo(c);check();m.submitBo(c);check();
 applyAction(c,{type:'VENDOR_REPLY',scenario:'CREDIT_NOTE'},{actor:'QA'});check();m.submitRecovery(c);assert.equal(c.stage,3);check();m.acknowledgeAP(c,'QA');check();
 assert.ok(['claim-preparation','collection-review','reconciliation'].every(id=>seen.includes(id)),seen.join());
 const big=JSON.stringify({objective:'x',handoff:{...orch.inputFor(c),upstream}}).length;assert.ok(big>12000,'the test case is large enough to have failed before ('+big+')');
});
test('a handoff far over the limit still fits, keeping the newest earlier output',()=>{
 const c=emailCase();m.submitFo(c);m.submitBo(c);c.edits=Object.fromEntries(Array.from({length:60},(_,i)=>['e'+i,'x'.repeat(500)]));
 const h=orch.fitHandoff('x',{...orch.inputFor(c),upstream});assert.ok(JSON.stringify({objective:'x',handoff:h}).length<=12000);assert.ok(h.trimmed.includes('long text and lists'));
});
