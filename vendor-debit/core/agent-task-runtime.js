"use strict";
/** In-memory task execution simulation. Explicitly no durable database or financial authority. */
const {getPersona}=require("./agent-personas");
const {getContract}=require("./agent-contracts");
const SAFE_ACTIONS=new Set(["PROPOSE","COMPLETE","HOLD","ESCALATE","REVIEW_APPROVE","REVIEW_REJECT","RESUME"]);
const states=new Set(["READY","RUNNING","WAIT_HUMAN","COMPLETED","REJECTED","HELD"]);
function create(caseId){
 if(!/^[A-Za-z0-9_-]{2,48}$/.test(caseId))throw Error("INVALID_CASE_ID");
 return {caseId,version:0,tasks:[],events:[],keys:[]};
}
function dispatch(state,event){
 if(!state||!SAFE_ACTIONS.has(event?.type)||!event.key||!event.actor||!event.taskId)throw Error("INVALID_TASK_EVENT");
 if(state.keys.includes(event.key))return state;
 const tasks=state.tasks.map(t=>({...t}));
 const i=tasks.findIndex(t=>t.id===event.taskId),previous=i<0?null:tasks[i],isNew=!previous;
 if(isNew&&event.type!=="PROPOSE")throw Error("UNKNOWN_TASK");
 if(event.type==="PROPOSE"){
  if(!isNew)throw Error("TASK_ALREADY_EXISTS");
  const persona=getPersona(event.agentId),contract=getContract(event.agentId);
  if(persona.forbidden.some(f=>event.permission===f))throw Error("PROHIBITED_AGENT_ACTION");
  if(event.permission&&!contract.allowedActions.includes(event.permission))throw Error("AGENT_ACTION_NOT_ALLOWED");
  tasks.push({id:event.taskId,caseId:state.caseId,agentId:persona.id,persona:persona.name,owner:persona.name,state:"READY",inputRefs:Array.isArray(event.inputRefs)?event.inputRefs:[],output:null,handoffTo:event.handoffTo||null,review:null,contractVersion:contract.contractVersion});
 } else {
  const t=tasks[i],before=t.state;
  const valid={
   COMPLETE:["READY","RUNNING"], HOLD:["READY","RUNNING"], ESCALATE:["READY","RUNNING","HELD"],
   REVIEW_APPROVE:["WAIT_HUMAN"],REVIEW_REJECT:["WAIT_HUMAN"],RESUME:["HELD","REJECTED"]
  };
  if(!valid[event.type]?.includes(before))throw Error("INVALID_TASK_TRANSITION");
  if(event.type==="COMPLETE"){
   if(event.actor!==t.agentId&&event.actor!=="HUMAN")throw Error("WRONG_TASK_ACTOR");
   if(!event.output||typeof event.output!=="object")throw Error("OUTPUT_REQUIRED");
   t.output=structuredClone(event.output);t.state="COMPLETED";
  }
  if(event.type==="HOLD")t.state="HELD";
  if(event.type==="ESCALATE")t.state="WAIT_HUMAN";
  if(event.type.startsWith("REVIEW_")){
   if(event.actor!=="HUMAN"||!String(event.rationale||"").trim())throw Error("HUMAN_RATIONALE_REQUIRED");
   t.review={approved:event.type==="REVIEW_APPROVE",rationale:event.rationale,actor:event.actor};
   t.state=event.type==="REVIEW_APPROVE"?"HELD":"REJECTED";
  }
  if(event.type==="RESUME"){
   if(event.actor!=="ORCHESTRATOR")throw Error("RESUME_REQUIRES_ORCHESTRATOR");
   t.state="RUNNING";
  }
 }
 if(!states.has(tasks.at(-1).state))throw Error("UNKNOWN_TASK_STATE");
 const entry={sequence:state.events.length+1,key:event.key,type:event.type,taskId:event.taskId,actor:event.actor,reason:event.reason||null,rationale:event.rationale||null,contractVersion:i<0?"1.0":tasks[i].contractVersion,before:previous?.state||null,after:tasks.find(t=>t.id===event.taskId).state};
 return {...state,version:state.version+1,tasks,keys:[...state.keys,event.key],events:[...state.events,entry]};
}
function inspection(state){return {caseId:state.caseId,version:state.version,tasks:state.tasks,history:state.events,active:state.tasks.filter(t=>t.state!=="COMPLETED"),completed:state.tasks.filter(t=>t.state==="COMPLETED").length};}
module.exports={create,dispatch,inspection};
