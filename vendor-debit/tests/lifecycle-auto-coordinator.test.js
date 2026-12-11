'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {drain}=require('../core/lifecycle-auto-coordinator');
function fixture(initial={},outcomes=[]){
 let c={id:'VD-011',version:0,stage:0,control:'AI',...initial};const calls=[];
 return {calls,service:{get:async()=>c},runner:{next:async(args)=>{calls.push(args);const next=outcomes.shift();if(next instanceof Error)throw next;if(next)c={...c,...next,version:c.version+1};return c;}}};
}
async function run(f,opts={}){return drain(f.service,'VD-011',{runner:f.runner,...opts});}
test('continues across eligible tasks and stops at stable version',async()=>{const f=fixture({},[{stage:1},{stage:2}]);const c=await run(f);assert.equal(c.stage,2);assert.equal(f.calls.length,3);assert.deepEqual(f.calls.map(x=>x.expectedVersion),[0,1,2]);assert.deepEqual(f.calls.map(x=>x.allowAutoAdvance),[true,false,false]);});
for(const initial of [{control:'HUMAN'},{paused:true},{stage:4},{agentWorkflow:{tasks:[{status:'FAILED'}]}},{agentWorkflow:{tasks:[{status:'RUNNING'}]}},{agentWorkflow:{tasks:[{status:'STALE',inputVersion:0}]}},{clarificationPending:true,agentWorkflow:{tasks:[{status:'WAITING_INFORMATION'}]}},{extraction:{reviewRequired:true},agentWorkflow:{tasks:[{status:'WAITING_HUMAN'}]}}])test('controlled stop '+JSON.stringify(initial),async()=>{const f=fixture(initial);await run(f);assert.equal(f.calls.length,0);});
test('failure stops subsequent provider invocation',async()=>{const f=fixture({},[{agentWorkflow:{tasks:[{status:'FAILED'}]}}]);await run(f);assert.equal(f.calls.length,1);});
test('version conflict yields current durable state',async()=>{const f=fixture({},[Error('STALE_LIFECYCLE_VERSION')]);assert.equal((await run(f)).version,0);assert.equal(f.calls.length,1);});
test('bounded slice leaves continuation for next invocation',async()=>{const f=fixture({},[{stage:1},{stage:2}]);await run(f,{maxSteps:1});assert.equal(f.calls.length,1);await run(f,{maxSteps:1});assert.equal(f.calls.length,2);});

test('recovery sweep rotates eligible cases and isolates failures',async()=>{
 const {sweep}=require('../core/lifecycle-auto-coordinator');
 const cases=[{id:'A',stage:0},{id:'B',stage:1},{id:'C',stage:4},{id:'D',stage:2,control:'HUMAN'},{id:'E',stage:2}];
 const seen=[];const result=await sweep({list:async()=>({cases})},{after:'A',limit:3,run:async(s,id)=>{seen.push(id);if(id==='B')throw Error('test');}});
 assert.deepEqual(seen,['B','E','A']);assert.equal(result.cursor,'A');assert.equal(result.processed,3);assert.equal(result.failures.length,1);
});

test('expired running claim requests bounded recovery',async()=>{const f=fixture({agentWorkflow:{tasks:[{status:'RUNNING',startedAt:new Date(0).toISOString()}]}});await run(f,{clock:()=>120001,deadline:130000});assert.equal(f.calls.length,1);assert.equal(f.calls[0].retry,true);});
test('stale result with changed revision permits fresh evaluation',async()=>{const f=fixture({version:2,agentWorkflow:{tasks:[{status:'STALE',inputVersion:0}]}});await run(f);assert.equal(f.calls.length,1);assert.equal(f.calls[0].retry,false);});
