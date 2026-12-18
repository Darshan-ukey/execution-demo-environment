'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {LifecycleOrchestrator,plan,validateResult}=require('../core/lifecycle-orchestrator');
const {makeCases}=require('../core/lifecycle-model');
test('workflow routes extraction and clarification before operational specialists',()=>{const c=makeCases()[0];c.stage=0;c.requiresExtraction=true;delete c.extraction;assert.equal(plan(c)[0].kind,'EXTRACTION');c.extraction={schemaVersion:'lifecycle-fields-3',reviewRequired:true};assert.equal(plan(c)[0].agent,'hitl_briefing');c.extraction.reviewRequired=false;c.issue=null;assert.equal(plan(c)[0].agent,'policy_analysis');c.stage=1;assert.equal(plan(c)[0].agent,'debit_preparation');c.stage=2;assert.equal(plan(c)[0].agent,'vendor_response');c.stage=3;assert.deepEqual(plan(c).map(s=>s.agent),['exposure_analysis','quality_control']);c.stage=4;assert.deepEqual(plan(c),[]);});
test('fallback and malformed model output never become completed tasks',()=>{assert.throws(()=>validateResult({mode:'DETERMINISTIC_FALLBACK',reason:'PROVIDER_HTTP_ERROR'}),/AGENT_PROVIDER_HTTP_ERROR/);assert.throws(()=>validateResult({mode:'AI_PROPOSAL',proposal:{summary:'x',findings:[],nextActions:[{}]}}),/SCHEMA/);});
test('durable orchestration: failure, explicit retry, restart, human handoff and stale results',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {PGlite}=require(process.env.VD_PGLITE_MODULE),fs=require('node:fs'),path=require('node:path');const db=new PGlite();const pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};
 try{for(const sql of fs.readFileSync(path.join(__dirname,'../db/001_unified_case_ledger.sql'),'utf8').replace(/^--.*$/gm,'').split(';').filter(s=>s.trim()))await pool.query(sql);
 const {PostgresCaseLedger}=require('../core/postgres-case-ledger'),{LifecycleStore}=require('../core/lifecycle-store');const service=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:'orchestrator-test'}),{env:{AI_ENABLED:'true',VD_AGENT_RULES_FALLBACK:'false'}});let c=await service.create({fixtureId:'VD-011'},'QA');
 // Program proposals are allowed only while the AI owns control.
 await pool.query("UPDATE vd_task_snapshots SET state=jsonb_set(state,'{lifecycle,control}','\"AI\"') WHERE case_id=$1",[c.id]);c=await service.get(c.id);
 let calls=0;const runner=new LifecycleOrchestrator(service,{invoke:async()=>{calls++;return calls===1?{mode:'DETERMINISTIC_FALLBACK',reason:'PROVIDER_HTTP_ERROR'}:{mode:'AI_PROPOSAL',provider:'test',model:'test-model',proposal:{summary:'Validated proposal',findings:['Review source'],nextActions:['Human decision']}};}});
 c=await runner.next({caseId:c.id,expectedVersion:c.version},'QA');assert.equal(c.agentWorkflow.tasks[0].status,'FAILED');const stage=c.stage;
 await assert.rejects(runner.next({caseId:c.id,expectedVersion:c.version},'QA'),/EXPLICIT_RETRY/);
 c=await runner.next({caseId:c.id,expectedVersion:c.version,retry:true},'QA');assert.equal(c.agentWorkflow.tasks[1].status,'COMPLETED');assert.equal(c.stage,stage);assert.equal(calls,2);
 const restarted=new LifecycleOrchestrator(service,{invoke:async()=>{throw Error('Should not call completed step');}});c=await restarted.next({caseId:c.id,expectedVersion:c.version},'QA');assert.equal(c.agentWorkflow.tasks.length,2);
 await assert.rejects(runner.next({caseId:c.id,expectedVersion:0},'QA'),/STALE/);
 // Input revision during inference retains the proposal as stale and cannot pass it forward.
 c=await service.act({caseId:c.id,expectedVersion:c.version,key:'change-input',action:{type:'EDIT',field:'rate',value:11}},'QA');
 // Edits are isolated proposals; use an actual terms change to exercise input invalidation.
 await pool.query("UPDATE vd_task_snapshots SET state=jsonb_set(state,'{lifecycle,rate}','11') WHERE case_id=$1",[c.id]);c=await service.get(c.id);
 const stale=new LifecycleOrchestrator(service,{invoke:async()=>{const cur=await service.get(c.id);await service.act({caseId:c.id,expectedVersion:cur.version,key:'human-during-model',action:{type:'TAKE_OVER',reason:'Reviewing uncertain source terms'}},'QA');return {mode:'AI_PROPOSAL',proposal:{summary:'Old input',findings:[],nextActions:[]}};}});
 c=await stale.next({caseId:c.id,expectedVersion:c.version},'QA');assert.equal(c.agentWorkflow.tasks.at(-1).status,'STALE');assert.equal(c.control,'HUMAN');await assert.rejects(runner.next({caseId:c.id,expectedVersion:c.version},'QA'),/HUMAN_CONTROL/);
 // Concurrent request cannot invoke a second provider call for the same case.
 const fresh=await service.create({fixtureId:'VD-012'},'QA');await pool.query("UPDATE vd_task_snapshots SET state=jsonb_set(state,'{lifecycle,control}','\"AI\"') WHERE case_id=$1",[fresh.id]);
 let entered,release;const ready=new Promise(r=>entered=r),hold=new Promise(r=>release=r);const concurrent=new LifecycleOrchestrator(service,{invoke:async()=>{entered();await hold;return {mode:'AI_PROPOSAL',proposal:{summary:'One worker',findings:[],nextActions:[]}};}});const work=concurrent.next({caseId:fresh.id,expectedVersion:0},'QA');await ready;const running=await service.get(fresh.id);await assert.rejects(concurrent.next({caseId:fresh.id,expectedVersion:running.version},'QA'),/RUNNING/);release();await work;
 }finally{await db.close();}
});
