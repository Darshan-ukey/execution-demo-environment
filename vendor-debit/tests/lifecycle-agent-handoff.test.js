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
