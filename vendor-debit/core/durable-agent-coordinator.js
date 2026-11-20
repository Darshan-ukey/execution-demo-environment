"use strict";
/** Durable, synthetic-only advisory task execution: same case journal, no real settlement. */
const {getContract,validateInvocation,validateProposal}=require("./agent-contracts");
async function run({caseId,agentId,runKey},{ledger,invoke,workbench=require("../../api/workbench")}={}){
 if(!ledger||typeof ledger.executeTask!=="function"||typeof invoke!=="function")throw Error("INVALID_AGENT_ADAPTER");
 if(typeof caseId!=="string"||!/^[A-Za-z0-9_-]{2,48}$/.test(caseId)||typeof runKey!=="string"||!/^[A-Za-z0-9_-]{8,40}$/.test(runKey))throw Error("INVALID_AGENT_RUN");
 const contract=getContract(agentId);
 if(contract.financialAuthority!=="NONE")throw Error("PROHIBITED_AGENT_AUTHORITY");
 const w=ledger.workspace,taskId="AG-"+runKey;
 const replay=await ledger.pool.query("SELECT scenario_key,actions FROM vd_demo_replays WHERE workspace_id=$1 AND case_id=$2",[w,caseId]);
 if(!replay.rows.length)throw Error("SYNTHETIC_REPLAY_REQUIRED");
 const state=await ledger.getCase(caseId,{limit:1});
 if(!state)throw Error("UNKNOWN_CASE");
 const prior=(state.tasks||[]).find(x=>x.id===taskId);
 if(prior&&prior.agentId!==agentId)throw Error("CONFLICTING_AGENT_RUN_KEY");
 if(prior&&["READY","RUNNING"].includes(prior.state))return {caseId,taskId,state:prior.state,reason:"TASK_ALREADY_ACTIVE_OR_RECOVERY_REQUIRED",idempotent:true,invoked:false,persistence:"POSTGRES",financialWrites:false};
 if(prior&&["COMPLETED","WAIT_HUMAN","REJECTED"].includes(prior.state))
  return {caseId,taskId,state:prior.state,result:prior.output||null,idempotent:true,invoked:false,persistence:"POSTGRES",financialWrites:false};
 const source=workbench.result(replay.rows[0].scenario_key,replay.rows[0].actions);
 if(!source.synthetic||source.id!==caseId)throw Error("SYNTHETIC_REPLAY_MISMATCH");
 const refs=(source.documents||[]).filter(d=>d.present&&typeof d.ref==="string").map(d=>d.ref.slice(0,180)).slice(0,30);
 if(!refs.length)refs.push("CASE:"+caseId);
 validateInvocation({agentId,action:contract.allowedActions[0],inputRefs:refs});
 if(!prior){
  let proposed;
  try{proposed=await ledger.executeTask(caseId,{type:"PROPOSE",key:runKey+":PROPOSE",taskId,agentId,actor:"ORCHESTRATOR",inputRefs:refs,handoffTo:contract.handoffTarget});}
  catch(err){if(err.message!=="TASK_ALREADY_EXISTS")throw err;return {caseId,taskId,state:"READY",reason:"TASK_ALREADY_ACTIVE_OR_RECOVERY_REQUIRED",idempotent:true,invoked:false,persistence:"POSTGRES",financialWrites:false};}
  if(proposed.idempotent)return {caseId,taskId,state:"READY",reason:"TASK_ALREADY_ACTIVE_OR_RECOVERY_REQUIRED",idempotent:true,invoked:false,persistence:"POSTGRES",financialWrites:false};
 }
 const input=JSON.stringify({synthetic:true,caseId,agentId,status:source.status,ruleId:source.ruleId,sourceRefs:refs,blocked:!!source.blocker,objective:contract.deliverable,financialAuthority:"NONE"});
 let advice;
 try{advice=await invoke(agentId,input);}
 catch{advice={mode:"DETERMINISTIC_FALLBACK",reason:"PROVIDER_FAILURE",appliedActions:[]};}
 if(advice?.mode!=="AI_PROPOSAL"||!advice.proposal||!Array.isArray(advice.appliedActions)||advice.appliedActions.length)
 {
  const decision=await ledger.executeTask(caseId,{type:"ESCALATE",key:runKey+":HITL",taskId,agentId,actor:agentId,reason:String(advice?.reason||"UNSAFE_AGENT_PROPOSAL").slice(0,180)});
  return {caseId,taskId,state:"WAIT_HUMAN",reason:advice?.reason||"UNSAFE_AGENT_PROPOSAL",version:decision.version,invoked:true,persistence:"POSTGRES",financialWrites:false};
 }
 const proposal=advice.proposal;
 try{
  validateProposal({summary:proposal.summary,findings:proposal.findings,nextActions:proposal.nextActions,evidenceRefs:refs,uncertainty:"Human validation required"});
 }catch{
  const decision=await ledger.executeTask(caseId,{type:"ESCALATE",key:runKey+":HITL",taskId,agentId,actor:agentId,reason:"AGENT_OUTPUT_SCHEMA_INVALID"});
  return {caseId,taskId,state:"WAIT_HUMAN",reason:"AGENT_OUTPUT_SCHEMA_INVALID",version:decision.version,invoked:true,persistence:"POSTGRES",financialWrites:false};
 }
 const output={summary:proposal.summary.slice(0,2000),findings:proposal.findings.slice(0,12),nextActions:proposal.nextActions.slice(0,12),sourceRefs:refs,provider:advice.provider||null,model:advice.model||null,runId:advice.runId||null,requiresHumanReview:true,financialAuthority:"NONE",synthetic:true};
 const next=await ledger.executeTask(caseId,{type:"COMPLETE",key:runKey+":COMPLETE",taskId,agentId,actor:agentId,output});
 return {caseId,taskId,state:"COMPLETED",version:next.version,result:output,invoked:true,persistence:"POSTGRES",financialWrites:false};
}
module.exports={run};
