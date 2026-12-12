'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHandler}=require('../../api/case-ledger');
async function invoke({authorization,method='GET',env={}}={}){
 let accessed=0,status,body;
 const handler=createHandler({env:{DATABASE_URL:'test-only',DEMO_OPERATOR_TOKEN:'operator',CRON_SECRET:'scheduler',...env},storeFactory:()=>{accessed++;throw Error('unexpected database access');}});
 await handler({method,query:{view:'autonomy-sweep'},headers:{authorization}}, {setHeader(){},status(n){status=n;return this;},json(v){body=v;return this;}});
 return {status,body,accessed};
}
test('scheduler rejects missing and incorrect credentials without database access',async()=>{for(const authorization of [undefined,'Bearer operator','Bearer wrong']){const r=await invoke({authorization});assert.equal(r.status,401);assert.equal(r.accessed,0);}});
test('scheduler disabled mode does not access database',async()=>{const r=await invoke({authorization:'Bearer scheduler'});assert.equal(r.status,200);assert.equal(r.body.status,'DISABLED');assert.equal(r.accessed,0);});
test('scheduler secret cannot authorize a POST',async()=>{const r=await invoke({authorization:'Bearer scheduler',method:'POST'});assert.equal(r.status,401);assert.equal(r.accessed,0);});
test('scheduler fails closed without configured secret',async()=>{const r=await invoke({authorization:'Bearer scheduler',env:{CRON_SECRET:''}});assert.equal(r.status,401);assert.equal(r.accessed,0);});

test('authenticated scheduler executes persisted specialist, resumes across requests and stops at finance boundary',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {PGlite}=require(process.env.VD_PGLITE_MODULE),fs=require('node:fs'),path=require('node:path');
 const {PostgresCaseLedger}=require('../core/postgres-case-ledger'),{LifecycleStore}=require('../core/lifecycle-store'),{LifecycleOrchestrator}=require('../core/lifecycle-orchestrator'),{drain,sweep}=require('../core/lifecycle-auto-coordinator');
 const db=new PGlite(),pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};
 const env={DATABASE_URL:'test-only',DEMO_OPERATOR_TOKEN:'operator',CRON_SECRET:'scheduler',AI_ENABLED:'true',VD_LIFECYCLE_AUTONOMY:'true',VD_LIFECYCLE_AUTO_POLICY:'DEMO-AUTO-001'};
 try{
  for(const sql of fs.readFileSync(path.join(__dirname,'../db/001_unified_case_ledger.sql'),'utf8').replace(/^--.*$/gm,'').split(';').filter(s=>s.trim()))await pool.query(sql);
  const ledger=new PostgresCaseLedger(pool,{workspaceId:'scheduler-positive-qa'}),service=new LifecycleStore(ledger,{env});
  let c=await service.create({fixtureId:'VD-011',caseId:'VD-SCHED-001'},'QA');
  c=await service.act({caseId:c.id,expectedVersion:c.version,key:'return-ai',action:{type:'RETURN_TO_AI'}},'QA');
  let calls=0;
  const schedulerSweep=(s,opts)=>sweep(s,{...opts,run:(store,id,options)=>drain(store,id,{...options,runner:new LifecycleOrchestrator(store,{invoke:async()=>{calls++;return {mode:'AI_PROPOSAL',provider:'injected-test',model:'test',proposal:{summary:'Validated test proposal',findings:[],nextActions:[]}};}})})});
  const tick=async()=>{let status,body;const h=createHandler({env,storeFactory:()=>ledger,schedulerSweep});await h({method:'GET',query:{view:'autonomy-sweep'},headers:{authorization:'Bearer scheduler'}},{setHeader(){},status(n){status=n;return this;},json(v){body=v;return this;}});assert.equal(status,200);assert.equal(body.processed,1);assert.deepEqual(body.failures,[]);return new LifecycleStore(ledger,{env}).get(c.id);};
  c=await tick();assert.equal(c.stage,0);assert.equal(c.agentWorkflow.tasks.at(-1).status,'COMPLETED');assert.equal(calls,1);
  c=await tick();assert.equal(c.stage,1);assert.equal(c.outputIssued,false);assert.equal(calls,1);
  c=await tick();assert.equal(c.stage,1);assert.equal(calls,2);
  c=await tick();assert.equal(c.stage,1);assert.equal(c.outputIssued,false);assert.equal(calls,2);
  assert.equal(c.valueReceipts.filter(r=>r.origin==='AUTOMATION').length,1);
 }finally{await db.close();}
});
