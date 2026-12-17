(function(root){
'use strict';
const decisions=new Set(['VALIDATE','SUBMIT','REVIEW_FO_FIELD','TAKE_OVER','RETURN_TO_AI','REJECT','RESOLVE','ADJUST','AP_ACK','RESUBMIT','RESOLVE_UNMATCHED','MATCH_CREDIT','DISPUTE_WRITE_OFF','RECOVERY_ROUTE','EDIT','EXTRACTION_REVIEW','RETRY_STEP','MANUAL_STEP','EMAIL_CORRECT','CLOSE_EARLY','ACCEPT_CHANGE','KEEP_CURRENT','ACK_NOTICE']);
const time=x=>typeof x==='string'?Date.parse(x):NaN;
function record(c,{key,action,origin,stageBefore,status,at=new Date().toISOString(),fromCreation=false}){
 c.valueReceipts=c.valueReceipts||[];
 if(c.valueReceipts.some(r=>r.key===key))return;
 if(!c.valueTrackingStartedAt)c.valueTrackingStartedAt=at;
 if(fromCreation&&c.stage===0)c.valueCoverage='FROM_INTAKE';
 c.valueReceipts.push({key,action,origin,stageBefore,stageAfter:c.stage,status,at});
}
function measure(c){
 const unique=[...new Map((c.valueReceipts||[]).map(r=>[r.key,r])).values()],tasks=c.agentWorkflow?.tasks||[];
 const human=unique.filter(r=>r.origin==='HUMAN'&&decisions.has(r.action));
 const transitions=origin=>unique.filter(r=>r.origin===origin&&r.stageAfter>r.stageBefore).length;
 const intervals=tasks.map(t=>[time(t.startedAt),time(t.finishedAt)]).filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&b>=a).sort((a,b)=>a[0]-b[0]);
 let observedAgentMs=0,end=-Infinity;for(const [a,b] of intervals){observedAgentMs+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b);}
 let waitingMs=0,waitingIntervals=0;for(let i=1;i<unique.length;i++){const a=unique[i-1],b=unique[i],d=time(b.at)-time(a.at);if(/^Awaiting (information|vendor|delivery|AP)$/.test(a.status||'')&&Number.isFinite(d)&&d>=0){waitingMs+=d;waitingIntervals++;}}
 const start=time(c.valueTrackingStartedAt),last=time(unique.at(-1)?.at);
 return {caseId:c.id,scope:'INSTRUMENTED_ACTIONS_ONLY',coverage:c.valueCoverage||'PARTIAL',receiptCount:unique.length,humanDecisions:human.length,automaticStageTransitions:transitions('AUTOMATION'),policyStageTransitions:transitions('POLICY_TRANSITION'),completedSpecialists:tasks.filter(t=>t.status==='COMPLETED').length,failedSpecialists:tasks.filter(t=>t.status==='FAILED').length,observedAgentMs,elapsedToLastActionMs:Number.isFinite(start)&&Number.isFinite(last)&&last>=start?last-start:null,waitingMs:waitingIntervals?waitingMs:null,waitingIntervals,humanEffortMs:null,manualBaselineMs:null,savingsMs:null,closed:c.stage===4&&!c.closedEarly,closedEarly:!!c.closedEarly};
}
function compare(c,baseline){
 const m=measure(c);
 if(!baseline||!Number.isInteger(baseline.manualDecisions)||baseline.manualDecisions<0||typeof baseline.label!=='string'||!baseline.label.trim())return {...m,comparison:null};
 return {...m,comparison:{basis:'ASSUMED_MANUAL_DECISIONS',label:baseline.label,manualDecisions:baseline.manualDecisions,observedDecisions:m.humanDecisions,difference:m.closed&&m.coverage==='FROM_INTAKE'?baseline.manualDecisions-m.humanDecisions:null}};
}
function aggregate(cases){
 const rows=cases.map(measure),sum=k=>rows.reduce((a,r)=>a+(r[k]||0),0);
 return {cases:rows.length,instrumentedCases:rows.filter(r=>r.receiptCount).length,completeClosedCases:rows.filter(r=>r.closed&&r.coverage==='FROM_INTAKE').length,humanDecisions:sum('humanDecisions'),completedSpecialists:sum('completedSpecialists'),failedSpecialists:sum('failedSpecialists'),automaticStageTransitions:sum('automaticStageTransitions'),policyStageTransitions:sum('policyStageTransitions'),observedAgentMs:sum('observedAgentMs'),waitingMs:rows.some(r=>r.waitingMs!==null)?sum('waitingMs'):null,waitingIntervals:sum('waitingIntervals'),rows};
}
const api={record,measure,compare,aggregate};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LifecycleValue=api;
})(typeof globalThis!=='undefined'?globalThis:this);
