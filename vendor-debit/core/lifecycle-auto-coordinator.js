'use strict';
const {LifecycleOrchestrator}=require('./lifecycle-orchestrator');
// One bounded slice. Persisted task/version records remain the execution authority.
async function drain(service,caseId,{runner=new LifecycleOrchestrator(service),maxSteps=4,deadline=Date.now()+20000,clock=Date.now,actor='Lifecycle automation'}={}){
 let c=await service.get(caseId);
 if(!c)throw Error('LIFECYCLE_CASE_NOT_FOUND');
 for(let i=0;i<maxSteps&&clock()<deadline;i++){
  if(c.stage===4||c.paused||c.control==='HUMAN')return c;
  const tasks=c.agentWorkflow?.tasks||[];
  const last=tasks.at(-1);
  if(last&&['FAILED','RUNNING','STALE'].includes(last.status))return c;
  if(last?.status==='WAITING_INFORMATION'&&c.clarificationPending)return c;
  if(last?.status==='WAITING_HUMAN'&&c.extraction?.reviewRequired)return c;
  // Automatic specialist proposals may run, but never automatically submit a financial stage.
  const before=c.version;
  try{c=await runner.next({caseId,expectedVersion:before,allowAutoAdvance:c.stage===0},actor);}
  catch(e){if(/^(STALE_LIFECYCLE_VERSION|LIFECYCLE_AGENT_|LIFECYCLE_ACTION_BLOCKED)/.test(e.message))return service.get(caseId);throw e;}
  if(c.version===before)return c;
 }
 return c;
}
module.exports={drain};
