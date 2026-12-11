'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {measure,compare}=require('../core/lifecycle-value');
const at='2026-12-11T00:00:00Z';
test('historical case has no fabricated elapsed or effort',()=>{const m=measure({id:'old',stage:4});assert.equal(m.elapsedToLastActionMs,null);assert.equal(m.humanEffortMs,null);assert.equal(m.waitingMs,null);assert.equal(m.savingsMs,null);});
test('deduplicates receipts and distinguishes policy from autonomous execution',()=>{const r={key:'1',origin:'HUMAN',action:'SUBMIT',at};const m=measure({stage:2,valueReceipts:[r,r,{key:'2',origin:'POLICY_TRANSITION',stageBefore:1,stageAfter:2,at}]});assert.equal(m.humanDecisions,1);assert.equal(m.policyStageTransitions,1);assert.equal(m.automaticStageTransitions,0);});
test('overlapping specialist intervals are counted once',()=>{const m=measure({agentWorkflow:{tasks:[{status:'COMPLETED',startedAt:at,finishedAt:'2026-12-11T00:00:10Z'},{status:'FAILED',startedAt:'2026-12-11T00:00:05Z',finishedAt:'2026-12-11T00:00:15Z'}]}});assert.equal(m.observedAgentMs,15000);assert.equal(m.completedSpecialists,1);assert.equal(m.failedSpecialists,1);});
test('assumed baseline is labeled and incomplete cases have no difference',()=>{assert.equal(compare({stage:1},{manualDecisions:5,label:'Illustrative'}).comparison.difference,null);assert.equal(compare({stage:4},{manualDecisions:5}).comparison,null);});
