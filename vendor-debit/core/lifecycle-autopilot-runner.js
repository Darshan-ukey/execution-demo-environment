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
  try{await new O(service).next({caseId:c.id,expectedVersion:c.version,allowAutoAdvance:false,automated:true,...(move.retry?{retry:true}:{})},actor);}
  catch(e){if(!/^(LIFECYCLE_AGENT_|STALE_LIFECYCLE_VERSION|LIFECYCLE_AI_DISABLED)/.test(e.message||''))throw e;note=e.message;}
  c=await service.get(caseId);
  return {case:c,did:{kind:'AGENT_RUN',id:move.id,stepId:move.stepId,by:move.by,note,...(move.retry?{retry:true}:{})},next:pilot.nextMove(c)};
 }
 c=await service.act({caseId:c.id,expectedVersion:c.version,key:'autopilot-'+c.version+'-'+move.id,action:{type:'AUTOPILOT',step:move.id,...(move.kind==='AGENT'&&!live?{simulate:true}:{})}},actor,{automated:true});
 return {case:c,did:move,next:pilot.nextMove(c)};
}
/** After a person does a failed step by hand, record that step on the autopilot at once, so the step list shows it done
 *  and the next press (or the next beat) goes on to the step after it. No agent runs here. */
async function recordManual(service,caseId,{env=process.env,actor='Workflow orchestrator'}={}){
 const c=await service.get(caseId);if(!c?.autopilot?.on||c.control==='HUMAN')return c;
 const move=pilot.nextMove(c);if(!RUNNABLE.includes(move.kind)||!c.manualSteps?.[move.stepId])return c;
 return (await tick(service,caseId,{env,actor})).case;
}
module.exports={tick,recordManual};
