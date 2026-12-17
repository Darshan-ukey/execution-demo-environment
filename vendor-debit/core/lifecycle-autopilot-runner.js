'use strict';
/** One autopilot beat on the server: run the agent the next step needs, or do the step. One beat per call keeps each step visible on screen. */
const pilot=require('./lifecycle-autopilot');
const RUNNABLE=['ACT','AGENT','FAIL'];
async function tick(service,caseId,{env=process.env,actor='Workflow orchestrator',Orchestrator}={}){
 if(env.VD_LIFECYCLE_AUTONOMY!=='true'&&env.VD_LIFECYCLE_AUTO_POLICY!=='DEMO-AUTO-001')throw Error('LIFECYCLE_AUTOPILOT_DISABLED');
 let c=await service.get(caseId);if(!c)throw Error('LIFECYCLE_CASE_NOT_FOUND');
 let move=pilot.nextMove(c);
 if(!RUNNABLE.includes(move.kind))return {case:c,did:null,next:move};
 const live=env.AI_ENABLED==='true';
 if(move.kind==='AGENT'&&live&&!pilot.agentReady(c,move.id)&&!c.manualSteps?.[move.stepId]){
  const O=Orchestrator||require('./lifecycle-orchestrator').LifecycleOrchestrator;
  let note=null;
  try{await new O(service).next({caseId:c.id,expectedVersion:c.version,allowAutoAdvance:false,automated:true},actor);}
  catch(e){if(!/^(LIFECYCLE_AGENT_|STALE_LIFECYCLE_VERSION|LIFECYCLE_AI_DISABLED)/.test(e.message||''))throw e;note=e.message;}
  c=await service.get(caseId);
  return {case:c,did:{kind:'AGENT_RUN',id:move.id,by:move.by,note},next:pilot.nextMove(c)};
 }
 c=await service.act({caseId:c.id,expectedVersion:c.version,key:'autopilot-'+c.version+'-'+move.id,action:{type:'AUTOPILOT',step:move.id,...(move.kind==='AGENT'&&!live?{simulate:true}:{})}},actor,{automated:true});
 return {case:c,did:move,next:pilot.nextMove(c)};
}
module.exports={tick};
