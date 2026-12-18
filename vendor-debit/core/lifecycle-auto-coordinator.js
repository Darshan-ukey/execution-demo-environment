'use strict';
const {LifecycleOrchestrator,inputFor}=require('./lifecycle-orchestrator');
const {createHash}=require('node:crypto');
const currentHash=c=>createHash('sha256').update(JSON.stringify(inputFor(c))).digest('hex');
// One bounded slice. Persisted task/version records remain the execution authority.
async function drain(service,caseId,{runner=new LifecycleOrchestrator(service),maxSteps=4,deadline=Date.now()+20000,clock=Date.now,actor='Lifecycle automation'}={}){
 let c=await service.get(caseId);
 if(!c)throw Error('LIFECYCLE_CASE_NOT_FOUND');
 for(let i=0;i<maxSteps&&clock()<deadline;i++){
  if(c.stage===4||c.paused||c.control==='HUMAN')return c;
  // A case on the autopilot runs one step at a time at the pace on screen; background runs would jump ahead of it.
  if(c.autopilot?.on)return c;
  const tasks=c.agentWorkflow?.tasks||[];
  const last=tasks.at(-1);
  const interrupted=last?.status==='RUNNING'&&Number.isFinite(Date.parse(last.startedAt))&&clock()-Date.parse(last.startedAt)>=120000;
  const sameInput=!last?.inputHash||last.inputHash===currentHash(c);
  if((last?.status==='FAILED'&&sameInput)||(last?.status==='RUNNING'&&!interrupted))return c;
  // A stale proposal is never reused; the engine recomputes the current input digest.
  if(last?.status==='STALE'&&last.inputVersion===c.version)return c;
  if(last?.status==='WAITING_INFORMATION'&&c.clarificationPending)return c;
  if(last?.status==='WAITING_HUMAN'&&c.extraction?.reviewRequired)return c;
  // Automatic specialist proposals may run, but never automatically submit a financial stage.
  const before=c.version;
  try{c=await runner.next({caseId,expectedVersion:before,retry:interrupted,allowAutoAdvance:c.stage===0,autoStageZeroOnly:true,automated:true},actor);}
  catch(e){if(/^(STALE_LIFECYCLE_VERSION|LIFECYCLE_AGENT_|LIFECYCLE_ACTION_BLOCKED)/.test(e.message))return service.get(caseId);throw e;}
  if(c.version===before)return c;
 }
 return c;
}
// Round-robin cursor is supplied by the durable scheduler; no automatic provider retries.
async function sweep(service,{after='',limit=10,deadline=Date.now()+20000,clock=Date.now,run=drain}={}){
 const {cases}=await service.list();
 const ordered=cases.filter(c=>c.stage<4&&!c.paused&&c.control!=='HUMAN'&&!c.autopilot?.on).sort((a,b)=>a.id.localeCompare(b.id));
 const rotated=[...ordered.filter(c=>c.id>after),...ordered.filter(c=>c.id<=after)];
 let cursor=after,processed=0;const failures=[];
 for(const c of rotated.slice(0,limit)){
  if(clock()>=deadline)break;
  try{await run(service,c.id,{maxSteps:1,deadline,clock});}catch(e){failures.push({caseId:c.id,reason:'AUTONOMY_SLICE_FAILED'});}
  cursor=c.id;processed++;
 }
 return {cursor,processed,failures};
}
module.exports={drain,sweep};
