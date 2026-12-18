'use strict';
/** One autopilot beat on the server: run the agent the next step needs, or do the step. One beat per call keeps each step visible on screen. */
const pilot=require('./lifecycle-autopilot'),steps=require('./lifecycle-steps');
const RUNNABLE=['ACT','AGENT','FAIL'];
async function tick(service,caseId,{env=process.env,actor='Workflow orchestrator',Orchestrator}={}){
 if(env.VD_LIFECYCLE_AUTONOMY!=='true'&&env.VD_LIFECYCLE_AUTO_POLICY!=='DEMO-AUTO-001')throw Error('LIFECYCLE_AUTOPILOT_DISABLED');
 let c=await service.get(caseId);if(!c)throw Error('LIFECYCLE_CASE_NOT_FOUND');
 let move=pilot.nextMove(c);
 if(!RUNNABLE.includes(move.kind))return {case:c,did:null,next:move};
 const live=env.AI_ENABLED==='true';
 const runAgent=async()=>{
  const O=Orchestrator||require('./lifecycle-orchestrator').LifecycleOrchestrator;
  let note=null;
  try{await new O(service).next({caseId:c.id,expectedVersion:c.version,allowAutoAdvance:false,automated:true,...(move.retry?{retry:true}:{})},actor);}
  catch(e){if(!/^(LIFECYCLE_AGENT_|STALE_LIFECYCLE_VERSION|LIFECYCLE_AI_DISABLED)/.test(e.message||''))throw e;note=e.message;}
  c=await service.get(caseId);
  return {case:c,did:{kind:'AGENT_RUN',id:move.id,stepId:move.stepId,by:move.by,note,...(move.retry?{retry:true}:{})},next:pilot.nextMove(c)};
 };
 // The agent runs first unless its answer is already on the case or a person did the step by hand since it last ran.
 if(move.kind==='AGENT'&&live&&!pilot.agentReady(c,move.id)&&!pilot.manualBy(c,move.stepId))return runAgent();
 try{
  c=await service.act({caseId:c.id,expectedVersion:c.version,key:'autopilot-'+c.version+'-'+move.id,action:{type:'AUTOPILOT',step:move.id,...(move.kind==='AGENT'&&!live?{simulate:true}:{})}},actor,{automated:true});
 }catch(e){
  const msg=String(e.message||'');
  // The agent's answer went stale between reading the case and acting on it: run the agent again rather than stop.
  if(/AUTOPILOT_AGENT_NOT_READY/.test(msg)&&move.kind==='AGENT'&&live){c=await service.get(caseId);return runAgent();}
  // A step that a connector or the rules could not finish becomes a failed step on the case, so the screen offers
  // Retry and Do it by hand with the reason, instead of an autopilot that pauses with no way forward.
  const s=steps.find(move.stepId),blocked=msg.replace(/^LIFECYCLE_ACTION_BLOCKED:/,'');
  if(move.kind==='ACT'&&s&&s.kind!=='HUMAN'&&/^LIFECYCLE_ACTION_BLOCKED:/.test(msg)){
   const fresh=await service.get(caseId);
   if(fresh&&!steps.failureOf(fresh)&&fresh.stage===s.stage){
    c=await service.act({caseId:fresh.id,expectedVersion:fresh.version,key:'autopilot-fail-'+fresh.version+'-'+move.id,action:{type:'FAIL_STEP',stepId:move.stepId,reason:steps.reasonText(blocked)}},actor,{automated:true});
    return {case:c,did:{kind:'FAIL',id:move.id,stepId:move.stepId,by:move.by,note:blocked},next:pilot.nextMove(c)};
   }
  }
  throw e;
 }
 return {case:c,did:move,next:pilot.nextMove(c)};
}
/** After a person does a failed step by hand, record that step on the autopilot at once, so the step list shows it done
 *  and the next press (or the next beat) goes on to the step after it. No agent runs here. */
async function recordManual(service,caseId,{env=process.env,actor='Workflow orchestrator'}={}){
 const c=await service.get(caseId);if(!c?.autopilot?.on||c.control==='HUMAN')return c;
 const move=pilot.nextMove(c);if(!RUNNABLE.includes(move.kind)||!pilot.manualBy(c,move.stepId))return c;
 return (await tick(service,caseId,{env,actor})).case;
}
module.exports={tick,recordManual};
