"use strict";
/** Test/local unified case, communication, task and event ledger.
 * This instance is in-memory and is NOT suitable as Vercel serverless persistence. */
const correlation=require("./communication-index");
const taskRuntime=require("./agent-task-runtime");
class MemoryCaseLedger{
 constructor(){this.index=correlation.createIndex();this.journal=new Map();this.taskStates=new Map();this.nextEventId=1;}
 _event(caseId,type,payload){const items=this.journal.get(caseId)||[];const item={eventId:this.nextEventId++,caseId,type,actor:payload.actor||"INTAKE_ENGINE",payload:structuredClone(payload),sequence:items.length+1};items.push(item);this.journal.set(caseId,items);return item;}
 async ingestMessage(raw){
  const r=correlation.ingest(this.index,raw);
  if(r.decision!=="DUPLICATE_DELIVERY"){
   if(r.decision!=="RELATED_MESSAGE")this._event(r.caseId,"CASE_CREATED",{actor:"CORRELATION_ENGINE",decision:r.decision});
   this._event(r.caseId,"EMAIL_INDEXED",{actor:"CORRELATION_ENGINE",messageId:r.messageId,source:r.source,decision:r.decision,correlationReasons:r.reasons});
   if(r.decision==="HUMAN_REVIEW"){
    const taskId=r.caseId+":CORRELATION";
    let state=taskRuntime.create(r.caseId);
    state=taskRuntime.dispatch(state,{type:"PROPOSE",taskId,key:taskId+":PROPOSE",agentId:"case_management",actor:"ORCHESTRATOR",inputRefs:[r.messageId],handoffTo:"HUMAN"});
    state=taskRuntime.dispatch(state,{type:"ESCALATE",taskId,key:taskId+":ESCALATE",actor:"case_management",reason:"AMBIGUOUS_CASE_CORRELATION"});
    this.taskStates.set(r.caseId,state);
    this._event(r.caseId,"HITL_CORRELATION_OPENED",{actor:"CASE_MANAGEMENT",taskId,relatedCases:r.relatedCases});
   }
  }
  return {...r,persistence:"MEMORY_ONLY"};
 }
 async ingestBatch(messages){if(!Array.isArray(messages))throw Error("INVALID_BATCH");const results=[];for(const m of messages)results.push(await this.ingestMessage(m));return results;}
 async executeTask(caseId,event){
  if(!this.index.groups.some(g=>g.id===caseId))throw Error("UNKNOWN_CASE");
  const prior=this.taskStates.get(caseId)||taskRuntime.create(caseId);
  const next=taskRuntime.dispatch(prior,event);
  if(next!==prior){this.taskStates.set(caseId,next);this._event(caseId,"TASK_"+event.type,{actor:event.actor||"UNKNOWN",taskId:event.taskId,reason:event.reason||null,rationale:event.rationale||null});}
  return taskRuntime.inspection(next);
 }
 async getCase(caseId,{offset=0,limit=50}={}){
  if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>200)throw Error("INVALID_PAGE");
  const g=this.index.groups.find(c=>c.id===caseId);if(!g)return null;
  const journal=this.journal.get(caseId)||[],taskState=this.taskStates.get(caseId)||taskRuntime.create(caseId);
  const result={caseId:g.id,vendor:g.vendor,status:g.status,messageCount:g.messages.length,taskCount:taskState.tasks.length,
   messages:g.messages.slice(offset,offset+limit).map(m=>({...m})),
   events:journal.slice(offset,offset+limit),tasks:structuredClone(taskState.tasks),
   totalEvents:journal.length,nextOffset:offset+limit<Math.max(g.messages.length,journal.length)?offset+limit:null,persistence:"MEMORY_ONLY"};
  return result;
 }
 async listCases({offset=0,limit=50}={}){
  const r=correlation.snapshot(this.index,{offset,limit,includeMessages:false,includeDecisions:false});
  return {cases:r.cases,totalCases:r.totalCases,nextOffset:r.nextOffset,persistence:"MEMORY_ONLY"};
 }
}
module.exports={MemoryCaseLedger};
