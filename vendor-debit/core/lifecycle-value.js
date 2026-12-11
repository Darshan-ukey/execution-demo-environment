'use strict';
const decisions=new Set(['VALIDATE','SUBMIT','REVIEW_FO_FIELD','TAKE_OVER','RETURN_TO_AI','REJECT','RESOLVE','ADJUST','AP_ACK','RESUBMIT','RESOLVE_UNMATCHED','RECOVERY_ROUTE','EDIT','EXTRACTION_REVIEW']);
const time=x=>typeof x==='string'?Date.parse(x):NaN;
function measure(c){
 const receipts=c.valueReceipts||[],tasks=c.agentWorkflow?.tasks||[];
 const unique=[...new Map(receipts.map(r=>[r.key,r])).values()];
 const human=unique.filter(r=>r.origin==='HUMAN'&&decisions.has(r.action));
 const automatic=unique.filter(r=>r.origin==='AUTOMATION'&&r.stageAfter>r.stageBefore);
 const completed=tasks.filter(t=>t.status==='COMPLETED');
 const intervals=tasks.map(t=>[time(t.startedAt),time(t.finishedAt)]).filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&b>=a).sort((a,b)=>a[0]-b[0]);
 let observedAgentMs=0,end=-Infinity;for(const [a,b] of intervals){observedAgentMs+=Math.max(0,b-Math.max(a,end));end=Math.max(end,b);}
 const start=time(c.valueTrackingStartedAt),last=time(unique.at(-1)?.at);
 return {caseId:c.id,scope:'INSTRUMENTED_ACTIONS_ONLY',humanDecisions:human.length,automaticStageTransitions:automatic.length,policyStageTransitions:unique.filter(r=>r.origin==='POLICY_TRANSITION'&&r.stageAfter>r.stageBefore).length,completedSpecialists:completed.length,failedSpecialists:tasks.filter(t=>t.status==='FAILED').length,observedAgentMs,elapsedToLastActionMs:Number.isFinite(start)&&Number.isFinite(last)&&last>=start?last-start:null,waitingMs:null,humanEffortMs:null,manualBaselineMs:null,savingsMs:null,closed:c.stage===4};
}
function compare(c,baseline){
 const m=measure(c);
 if(!baseline||!Number.isFinite(baseline.manualDecisions)||baseline.manualDecisions<0||!baseline.label?.trim())return {...m,comparison:null};
 return {...m,comparison:{basis:'ASSUMED_MANUAL_DECISIONS',label:baseline.label,manualDecisions:baseline.manualDecisions,observedDecisions:m.humanDecisions,difference:c.stage===4&&c.valueTrackingStartedAt?baseline.manualDecisions-m.humanDecisions:null}};
}
module.exports={measure,compare};
