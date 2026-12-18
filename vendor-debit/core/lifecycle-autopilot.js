/* Autopilot: carries one case from the programme email to a closed recovery, one step at a time.
   A named agent or connector does each step under demo policy DEMO-AUTO-001. A person is asked only when an
   agent fails, a value is uncertain, or a vendor reply cannot be matched with confidence. The person works on the
   same screen, and the autopilot carries on from the next step once they finish. Everything it does is simulated
   outside the app: no SAP, AP or vendor system is touched. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const model=node?require('./lifecycle-model'):root.LifecycleModel;
const steps=node?require('./lifecycle-steps'):root.LifecycleSteps;
const POLICY='DEMO-AUTO-001';
// Subject tags a demo email can carry, e.g. "[dispute]" or "[fail:sap]".
const SCENARIO_TAGS=Object.freeze({credit:'CREDIT_NOTE',clubbed:'CLUBBED_CREDIT_NOTE',dispute:'DISPUTE',partial:'PARTIAL_CREDIT',split:'SPLIT_CREDIT',overpaid:'OVERPAYMENT',overpayment:'OVERPAYMENT',wrongref:'WRONG_REFERENCE','wrong-ref':'WRONG_REFERENCE',rejected:'REJECTED',reject:'REJECTED',noreply:'NO_RESPONSE','no-reply':'NO_RESPONSE'});
// Server agent tasks that count for each agent move.
const AGENT_TASKS=Object.freeze({quality:['program-validation'],claimqa:['claim-preparation'],review:['collection-review','dispute-investigation','fo-correction-review'],reconcile:['reconciliation'],postqa:['closure-quality']});
// Steps a planned demo failure can be set on: the ones the autopilot itself runs.
// Commercial validation is left out: it never stops a case on its own.
const FAILABLE=Object.freeze(['sap','sales','claim','claimqa','issue','response','route','reconcile','postqa','post','close']);
const AGENT_OF=Object.freeze({quality:'policy_analysis',claimqa:'debit_preparation',review:'vendor_response',reconcile:'exposure_analysis',postqa:'quality_control'});
// What each step is for, shown to the person who takes over.
const PURPOSE=Object.freeze({
 receive:'Save the PM/GTM email and its attachments, and open one case for it.',
 classify:'Decide whether the email is a new programme, an amendment or not a request.',
 extract:'Read the programme, vendor, dates and every SKU line from the email.',
 completeness:'Check that every required field and the vendor and SKUs are known.',
 calculate:'Work out the funding for each SKU line from the approved price basis.',
 quality:'Commercial validation: the AI explains the rule check results and flags a real blocker. If the AI is unavailable, the step passes on the rule checks with a note.',
 verify:'Confirm the loaded values match the email. Demo policy approves this when every check passes.',
 sap:'Create the programme agreement in SAP (simulated) and keep the load receipt.',
 readback:'The verification agent reads the agreement back from SAP and confirms it matches the approved programme.',
 sales:'Commercial activity, between Front Office and Back Office: Ingram sells against the loaded programme (simulated), and only the sold units become eligible for the claim.',
 claim:'Build the claim from eligible sales only, and check it against the programme.',
 claimqa:'Have the claim agent look for duplicates, returns and anything that does not match.',
 approve:'Approve the debit. Demo policy approves it when every claim check passes.',
 issue:'Create the debit note and email it to the vendor.',
 send:'Send the debit note and follow up until the vendor replies.',
 response:'Read the vendor\'s reply to the debit note (the vendor\'s action, simulated): credit note, short payment, dispute or no reply.',
 match:'Match the credit to the debit note, or settle the difference with the vendor.',
 confirm:'Confirm the claim is fully recovered. Demo policy confirms it when the balance is zero.',
 route:'Hand the matched credit to AP with the exact allocation.',
 reconcile:'Have the reconciliation agent tie the balance to the documents.',
 postqa:'Have the quality check agent review the posting instruction and the case trail.',
 post:'Post the credit to AP (simulated) and keep the posting receipt.',
 clear:'Confirm the debit and credit have cleared. Demo policy confirms it when the posting matches.',
 close:'Close the case with the full trail.'
});
const now=()=>new Date().toISOString();
const trailOf=c=>c.autopilot?.trail||[];
const did=(c,id,stage=c.stage)=>trailOf(c).some(t=>t.move===id&&t.stage===stage);
const label=s=>(model.VENDOR_REPLY_LABELS&&model.VENDOR_REPLY_LABELS[s])||s;
function tags(text){
 const out={};
 for(const m of String(text||'').matchAll(/\[([a-z-]+)(?::([a-z]+))?\]/gi)){
  const k=m[1].toLowerCase(),v=(m[2]||'').toLowerCase();
  if(k==='fail'&&FAILABLE.includes(v))out.failAt=v;
  else if(SCENARIO_TAGS[k])out.vendorScenario=SCENARIO_TAGS[k];
 }
 return out;
}
// A case opened by a received email, including one that named a sample programme.
const mailed=c=>c.origin==='EMAIL'||!!c.sourceEmail?.messageId;
function subjectOf(c){return [c.sourceEmail?.subject,c.messages?.[0]?.subject].filter(Boolean).join(' ');}
function note(c,kind,title,text){const a=c.autopilot;a.notices=(a.notices||[]).slice(-9);a.notices.push({id:c.id+'-'+(a.trail.length+1)+'-'+kind,kind,title,text,stage:c.stage,at:now()});}
function record(c,move,{by,title,detail,taskId,stage=c.stage,stepId=move.stepId}={}){
 c.autopilot.trail.push({move:move.id,stage,stepId,by:by||move.by,title:title||steps.find(stepId)?.name||move.id,detail:detail||'',taskId:taskId||null,at:now()});
}
// The intake agent reads the email when it arrives; these moves put what it found on the case one step at a time.
const INTAKE=Object.freeze({classify:{id:'classify',stepId:'classify',by:'Intake agent'},extract:{id:'extract',stepId:'extract',by:'Intake agent'}});
const REQUEST_LABEL={NEW_PROGRAM:'New programme',NEW:'New programme',AMENDMENT:'Amendment',EXTENSION:'Extension'};
function classifyText(c){const f=model.fo(c)||{},t=REQUEST_LABEL[f.requestType]||String(f.requestType||'New programme').replace(/_/g,' ').toLowerCase();return t.charAt(0).toUpperCase()+t.slice(1)+' request from a PM/GTM sender'+(f.amendmentIntent?' ('+String(f.amendmentIntent).replace(/_/g,' ').toLowerCase()+')':'')+'.';}
function extractText(c){return 'Read '+(c.readLines?.length||c.frontOffice?.requestedLines?.length||0)+' SKU line(s) for '+(c.program||'the programme')+(c.vendor?' from '+c.vendor:'')+'.';}
function completenessText(c){const req=model.foChecks(c).filter(x=>x.key!=='pricing'),ok=req.filter(x=>x.status==='VALID').length,bad=req.filter(x=>x.status!=='VALID'&&x.status!=='NA');return bad.length?ok+' of '+req.length+' checks pass. Open: '+bad[0].reason:'Required fields, vendor and SKUs found. '+ok+' of '+req.length+' checks pass.';}
function calculateText(c){return 'Funding worked out for '+(c.frontOffice?.requestedLines?.length||1)+' line(s): '+model.totals(c).authorized+' '+c.currency+'.';}
function start(c,{actor='Workflow orchestrator',text,stepMode}={}){
 if(c.stage===4)throw Error('Closed case is read-only');
 if(c.operational)throw Error('AUTOPILOT_NOT_SUPPORTED');
 const t=tags(text??subjectOf(c)),a=c.autopilot=c.autopilot||{policy:POLICY,trail:[],failed:{},notices:[]};
 a.on=true;a.checkpoints=true;if(stepMode!==undefined)a.stepMode=!!stepMode;a.vendorScenario=t.vendorScenario||a.vendorScenario||'CREDIT_NOTE';if(t.failAt)a.failAt=t.failAt;a.startedAt=a.startedAt||now();
 // Work done before the autopilot started stays on the record as done.
 // Step by step records only the opened case, so each later step, reading and checks included, gets its own press.
 if(c.stage===0&&!a.trail.length&&mailed(c)){
  record(c,{id:'receive',stepId:'receive',by:'Email agent'},{detail:'Email saved and case '+c.id+' opened.'});
  if(!a.stepMode){record(c,INTAKE.classify,{detail:classifyText(c)});record(c,INTAKE.extract,{detail:extractText(c)});}
 }
 model.event(c,a.stepMode?'Step by step on':'Autopilot on',(a.stepMode?'Each step runs when you press Run next step, under demo policy '+POLICY+'.':'Agents run each step under demo policy '+POLICY+'.')+' A person is asked only when an agent fails or is unsure.'+(c.stage>=1?' Vendor reply to simulate at Collection: '+label(a.vendorScenario)+'.':'')+(a.failAt?' Demo failure planned at: '+steps.find(a.failAt).name+'.':''),actor);
 return c;
}
function configure(c,{vendorScenario,failAt,stepMode}={},actor='Workflow orchestrator'){
 const a=c.autopilot;if(!a)throw Error('AUTOPILOT_NOT_STARTED');
 // Step by step: the same steps, but each one runs only when a person presses Run next step.
 if(stepMode!==undefined&&!!stepMode!==!!a.stepMode){a.stepMode=!!stepMode;model.event(c,a.stepMode?'Step by step on':'Step by step off',a.stepMode?'Each step now runs when you press Run next step.':'The autopilot runs each step by itself again.',actor);}
 if(vendorScenario===undefined&&failAt===undefined)return c;
 if(vendorScenario!==undefined){if(!model.VENDOR_REPLIES.includes(vendorScenario))throw Error('Unknown vendor reply');if(model.recovery&&c.stage>=2&&(c.recovery?.credits?.length||c.recovery?.dispute||c.recovery?.noResponse))throw Error('The vendor has already replied');a.vendorScenario=vendorScenario;}
 if(failAt!==undefined){if(failAt&&!FAILABLE.includes(failAt))throw Error('Choose a step an agent or connector does');a.failAt=failAt||null;if(failAt)delete a.failed[failAt];}
 model.event(c,'Autopilot settings changed',(c.stage>=1||vendorScenario!==undefined?'Vendor reply to simulate at Collection: '+label(a.vendorScenario)+'. ':'')+'Demo failure: '+(a.failAt?steps.find(a.failAt).name:'none')+'.',actor);
 return c;
}
function stop(c,actor){if(!c.autopilot?.on)throw Error('AUTOPILOT_NOT_STARTED');c.autopilot.on=false;model.event(c,'Autopilot off','Steps are now done by people from the workbench.',actor);return c;}
function agentReady(c,id){
 const ids=AGENT_TASKS[id]||[],used=new Set(trailOf(c).map(t=>t.taskId).filter(Boolean));
 // The reply review must read the vendor reply, so it counts only work done after the reply arrived.
 const after=id==='review'?Date.parse(trailOf(c).filter(t=>t.move==='response'&&t.stage===c.stage).at(-1)?.at||0):0;
 return (c.agentWorkflow?.tasks||[]).filter(t=>(t.stage??c.stage)===c.stage&&ids.includes(t.stepId)&&['COMPLETED','MANUAL'].includes(t.status)&&!used.has(t.taskId)&&Date.parse(t.finishedAt||t.startedAt||0)>=after).at(-1)||null;
}
const halt=(stepId,reason,extra={})=>({kind:'STOP',stepId,reason,...extra});
/** What the vendor-side settlement needs next, at Collections. */
function settle(c){
 const r=model.recovery(c),d=r.dispute,x=r.credits;
 if(x.some(k=>k.wrongRef&&!k.matched))return halt('match','The vendor credit note quotes a debit note we do not have. The Collection agent is not confident enough to match it.',{lowConfidence:true,compare:'credit',actions:[['apcompare','Compare and validate'],['matchcredit','Match by amount and programme']]});
 if(x.some(k=>k.clubbed&&!k.matched))return {kind:'ACT',id:'match-lines',stepId:'match',by:'Collection agent',title:'One credit note matched line by line'};
 if(x.some(k=>k.overpayment&&!k.resolution))return {kind:'ACT',id:'refund-excess',stepId:'match',by:'Collection agent',title:'Excess refunded to the vendor'};
 if(r.shortPayment?.state==='OPEN')return r.followups.length?{kind:'ACT',id:'vendor-balance',stepId:'match',by:'Vendor · simulated',title:'Vendor paid the balance'}:{kind:'ACT',id:'follow-up',stepId:'match',by:'Email agent',title:'Reminder sent for the short payment'};
 if(r.noResponse&&!x.length)return r.followups.length?{kind:'ACT',id:'vendor-credit',stepId:'match',by:'Vendor · simulated',title:'Vendor sent the credit note'}:{kind:'ACT',id:'follow-up',stepId:'match',by:'Email agent',title:'Reminder sent to the vendor'};
 if(d&&d.state==='OPEN')return {kind:'ACT',id:'investigate',stepId:'match',by:'Disputes agent',title:'Dispute investigated against SAP sales'};
 if(d&&d.state==='INVESTIGATED'&&d.rejected)return halt('match','The vendor rejected the whole claim. Contesting it or writing it off is a decision for a person.',{lowConfidence:true,compare:'dispute',actions:[['apcompare','Compare and validate'],['resubmit','Contest the claim'],['writeoff','Write it off']]});
 if(d&&d.state==='INVESTIGATED')return {kind:'ACT',id:'contest',stepId:'match',by:'Disputes agent',title:'Dispute contested with the SAP evidence'};
 if(d&&d.state==='RESUBMITTED')return {kind:'ACT',id:'vendor-supplement',stepId:'match',by:'Vendor · simulated',title:'Vendor credited the contested balance'};
 return null;
}
function sequence(c){
 const s=c.stage;
 if(s===0)return [...(mailed(c)?[{kind:'ACT',...INTAKE.classify},{kind:'ACT',...INTAKE.extract}]:[]),{kind:'ACT',id:'completeness',stepId:'completeness',by:'Program validation agent'},{kind:'ACT',id:'calculate',stepId:'calculate',by:'Program validation agent'},{kind:'AGENT',id:'quality',stepId:'quality',by:'Commercial validation agent'},{kind:'ACT',id:'verify',stepId:'verify',by:'Commercial validation agent',policy:true},{kind:'ACT',id:'sap',stepId:'sap',by:'SAP connector'},{kind:'ACT',id:'readback',stepId:'readback',by:'Verification agent'}];
 if(s===1)return [{kind:'ACT',id:'sales',stepId:'sales',by:'SAP connector'},{kind:'ACT',id:'claim',stepId:'claim',by:'Claim agent'},{kind:'AGENT',id:'claimqa',stepId:'claimqa',by:'Claim agent'},{kind:'ACT',id:'approve',stepId:'approve',by:'Claim agent',policy:true},{kind:'ACT',id:'issue',stepId:'issue',by:'Email agent'}];
 if(s===2)return [{kind:'ACT',id:'response',stepId:'response',by:'Vendor · simulated'},{kind:'AGENT',id:'review',stepId:'response',by:'Collection agent'},{kind:'SETTLE',id:'settle',stepId:'match'},{kind:'ACT',id:'confirm',stepId:'confirm',by:'Collection agent',policy:true},{kind:'ACT',id:'route',stepId:'route',by:'AP connector'}];
 if(s===3)return [{kind:'AGENT',id:'reconcile',stepId:'reconcile',by:'Reconciliation agent'},{kind:'AGENT',id:'postqa',stepId:'postqa',by:'Quality check agent'},{kind:'ACT',id:'post',stepId:'post',by:'AP connector'},{kind:'ACT',id:'clear',stepId:'clear',by:'Reconciliation agent',policy:true},{kind:'ACT',id:'close',stepId:'close',by:'Quality check agent'}];
 return [];
}
// A pause at each workbench handover, so the audience sees one workbench finish before the next starts.
// Keyed by the first move after the handover; a person presses the button to go on.
const CHECKPOINTS=Object.freeze({
 sales:{from:'Front Office',to:'Back Office',button:'Start Back Office',title:'Programme loaded in SAP',text:c=>'Programme '+c.program+' is loaded in SAP and read back. Commercial activity: resellers now sell under this programme (simulated here: '+c.sold+' eligible units on invoice '+c.invoice+'). Back Office can now build the claim.'},
 response:{from:'Back Office',to:'Collection',button:'Start Collection',title:'Debit note sent to the vendor',text:c=>'Debit note '+((c.debitNotes||[]).map(d=>d.id).join(', ')||c.debit)+' for '+model.totals(c).claim+' '+c.currency+' is with '+c.vendor+'. Collection now waits for the vendor reply and matches its credit to the debit.'},
 reconcile:{from:'Collection',to:'AP Posting',button:'Start AP Posting',title:'Vendor credit confirmed',text:c=>'The vendor credit of '+model.totals(c).credit+' '+c.currency+' is matched and the balance is zero. AP Posting now posts the credit against the debit and clears it.'},
 close:{from:'AP Posting',to:'Closed',button:'Close the case',title:'Credit posted and cleared',text:()=>'AP posted and cleared the credit. Closing the case files the full trail and ends the recovery.'}
});
function checkpoint(c,m){
 const k=CHECKPOINTS[m.id],a=c.autopilot;if(!k||a.handovers?.[m.id]||did(c,m.id))return null;
 // Cases that were already running before these pauses existed pause only at a handover not yet begun.
 if(!a.checkpoints&&trailOf(c).some(t=>t.stage===c.stage&&t.move!=='send'))return null;
 return {kind:'HANDOVER',id:'handover-'+m.id,before:m.id,stepId:m.stepId,from:k.from,to:k.to,title:k.title,reason:k.text(c),button:k.button,actions:[['aphandover',k.button]]};
}
/** A person starts the next workbench after a handover pause. */
function handover(c,actor='Workflow orchestrator'){
 // While a person holds the case they can still start the next workbench, and then do its steps by hand.
 const ctl=c.control;let m;try{c.control='AI';m=nextMove(c);}finally{c.control=ctl;}if(m.kind!=='HANDOVER')throw Error('AUTOPILOT_NO_HANDOVER');
 (c.autopilot.handovers=c.autopilot.handovers||{})[m.before]=now();
 model.event(c,m.to==='Closed'?'Case close started':m.to+' started',m.reason,actor);
 return c;
}
/** The one next thing the autopilot will do, or why it is waiting for a person. Pure: changes nothing. */
function nextMove(c){
 const a=c.autopilot;
 if(c.stage===4)return {kind:'DONE'};
 if(!a?.on)return {kind:'OFF'};
 if(c.operational)return {kind:'OFF'};
 const first=sequence(c).find(m=>m.kind==='SETTLE'||!did(c,m.id))||{};
 if(c.control==='HUMAN')return halt(first.stepId,'You took over this case. Do the next step by hand here, or hand the case back to the autopilot.',{paused:true,actions:[['stepbyhand','Do it by hand'],['returnai','Hand back to the autopilot']]});
 if(c.paused)return halt(first.stepId,'The case was returned for rework. Record the correction to continue.',{actions:[['resume','Record correction']]});
 const f=steps.failureOf(c);
 // A busy or slow AI service gets one automatic retry before a person is asked (and rules finish it if that fails too).
 if(f&&f.taskId){const last=(c.agentWorkflow?.tasks||[]).at(-1),m=last?.taskId===f.taskId&&last.status==='FAILED'&&(last.attempt||1)<2&&steps.transient(last)&&sequence(c).find(x=>x.stepId===f.stepId&&x.kind==='AGENT');if(m)return {...m,retry:true,retryOf:f.taskId};}
 if(f)return halt(f.stepId,f.reason,{failed:true,agent:f.agent||null,taskId:f.taskId||null,asked:f.asked||'',fix:f.fix||'',byHand:f.byHand||'',ran:f.ran||'',actions:f.taskId?[['agentretry','Retry the agent'],['stepmanual','Do it by hand']]:[['stepretry','Retry the step'],['stepmanual','Do it by hand']]});
 if(c.pendingChange)return halt(first.stepId||'extract','A reply from the requester changes the terms. Accept the change or keep the current terms.',{lowConfidence:true,actions:[['acceptchange','Accept the change'],['keepcurrent','Keep current terms']]});
 if(c.clarificationPending)return halt('completeness','Waiting for the requester to answer the clarification email. The case resumes when the reply arrives.',{waiting:true,actions:[]});
 const reviewField=c.extraction?.reviewRequired||Object.values(c.frontOffice?.fieldReviews||{}).some(x=>x.status==='REVIEW');
 const lastTask=(c.agentWorkflow?.tasks||[]).filter(t=>(t.stage??c.stage)===c.stage).at(-1);
 if(c.stage===0&&(reviewField||lastTask?.status==='WAITING_HUMAN'))return halt('verify','The agents are not confident about a value read from the email. Check the highlighted field against the email.',{lowConfidence:true,compare:'source',actions:[['apcompare','Compare and validate']]});
 for(const m of sequence(c)){
  if(m.kind==='SETTLE'){const x=settle(c);if(x){if(x.kind==='STOP')return x;return planned(c,x);}continue;}
  if(did(c,m.id))continue;
  if(m.policy){const b=model.blockers(c).filter(x=>!/^Validate the applicable/.test(x));if(b.length)return halt(m.stepId,b[0],{lowConfidence:true,actions:[]});}
  if(m.id==='claim'){const bad=model.boChecks(c).find(x=>!x.ok);if(bad)return halt('claim',bad.reason,{lowConfidence:true,actions:[]});}
  if(['confirm','route'].includes(m.id)){const bad=model.recoveryChecks(c).find(x=>!x.ok);if(bad)return halt(m.stepId,bad.reason,{lowConfidence:true,actions:[]});}
  const h=checkpoint(c,m);if(h)return h;
  return planned(c,m);
 }
 return {kind:'DONE'};
}
// A planned demo failure fires once, the first time its step comes up.
function planned(c,m){const a=c.autopilot;if(a.failAt&&a.failAt===m.stepId&&!a.failed?.[m.stepId]&&steps.find(m.stepId).kind!=='HUMAN')return {...m,kind:'FAIL',plannedFailure:true};return m;}
function manualBy(c,stepId){const x=c.manualSteps?.[stepId];return x&&Date.parse(x.at)>=Date.parse(trailOf(c).filter(t=>t.stepId===stepId).at(-1)?.at||0)?x:null;}
function simulatedTask(c,m){
 const id=AGENT_TASKS[m.id][c.stage===2&&c.recovery?.dispute?1:0];
 const summary={quality:'Commercial validation: every rule check passes (completeness, dates, SKUs and the discount on each line). Nothing stops the load to SAP.',claimqa:'Claim lines match eligible sales once each. No duplicates or returns found.',review:'Vendor reply read and compared with the debit note.',reconcile:'Credit, allocations and balance tie to the debit documents.',postqa:'Posting instruction and case trail are complete.'}[m.id];
 const t={taskId:'sim-'+c.id+'-'+c.stage+'-'+m.id+'-'+(c.agentWorkflow?.tasks?.length||0),stepId:id,agentId:AGENT_OF[m.id],kind:'PROPOSAL',stage:c.stage,status:'COMPLETED',attempt:1,startedAt:now(),finishedAt:now(),output:{summary,findings:[],nextActions:[]},execution:{mode:'SIMULATED_AGENT'}};
 (c.agentWorkflow=c.agentWorkflow||{version:'lifecycle-handoff-1',tasks:[]}).tasks.push(t);
 model.event(c,'Agent completed',AGENT_OF[m.id]+': '+summary+' (simulated in this browser)','Workflow orchestrator',{taskId:t.taskId});
 return t;
}
/** A person finishes the next step themselves, in any mode, even while they hold the case. The step is done as the
 *  autopilot would do it, recorded as done by that person with what they said. For Send debit note the person may
 *  edit the email's subject and body first; it still goes only to the vendor's demo address (simulated). */
function byHand(c,{stepId,actor,reason,email,values,handBack=false}={}){
 if(!c.autopilot)throw Error('AUTOPILOT_OFF');
 if(!actor)throw Error('AUTOPILOT_ACTOR_REQUIRED');
 const text=String(reason||'').trim();if(text.length<8)throw Error('Say what you did, in at least 8 characters');
 const ctl=c.control;c.control='AI';
 try{
  let m=nextMove(c);
  // A workbench pause before this step: doing the step by hand starts the next workbench too.
  if(m.kind==='HANDOVER'&&m.stepId===stepId){handover(c,actor);m=nextMove(c);}
  // A value the agents were unsure of: the person confirms it against the email, and the steps go on from there.
  if(m.kind==='STOP'&&m.compare==='source'&&m.stepId===stepId){
   const open=Object.entries(model.foReviewFields(c)).filter(([,f])=>f.status==='REVIEW');
   for(const [k] of open)model.reviewFoField(c,k,actor,text);
   if(c.agentWorkflow?.tasks?.length){const t=c.agentWorkflow.tasks.filter(x=>(x.stage??c.stage)===c.stage).at(-1);if(t?.status==='WAITING_HUMAN'){t.status='MANUAL';t.finishedAt=now();}}
   (c.handDone=c.handDone||{})[c.stage+':review']={by:actor,at:now(),reason:text};
   model.event(c,'Values confirmed by a person',open.map(([k,f])=>k+' '+f.value).join(', ')+' confirmed against the email. '+text,actor);
   return {move:m,case:c};
  }
  if(!['ACT','AGENT','FAIL'].includes(m.kind)||m.stepId!==stepId)throw Error('STEP_NOT_CURRENT');
  applyEdits(c,stepId,values,actor);
  (c.handDone=c.handDone||{})[c.stage+':'+stepId]={by:actor,at:now(),reason:text};
  const s=steps.find(stepId);
  if(s.kind==='HUMAN')(c.manualSteps=c.manualSteps||{})[stepId]={by:actor,reason:text,at:now()};
  else model.stepAction(c,'HAND_STEP',{stepId,actor,reason:text});
  step(c,{expected:nextMove(c).id,actor});
  if(stepId==='issue'&&email&&c.debitNoteEmail){
   const subject=String(email.subject||'').trim().slice(0,200),body=String(email.body||'').trim().slice(0,5000);
   if(subject)c.debitNoteEmail.subject=subject;if(body)c.debitNoteEmail.body=body;
   c.debitNoteEmail.sentBy=actor;
   model.event(c,'Debit note email sent by hand · simulated','Sent by '+actor+' to '+c.debitNoteEmail.to+' (demo vendor address, simulated).',actor);
  }
  return {move:m,case:c};
 }finally{if(c.control==='AI'&&ctl!=='AI'){c.control=ctl;if(handBack&&ctl==='HUMAN'&&c.stage<4&&!c.paused)model.returnToAI(c,actor);}}
}
/** Do the next move. expected guards against two screens racing; simulateAgents is for the browser-only demo. */
function step(c,{expected,actor='Workflow orchestrator',simulateAgents=false}={}){
 const m=nextMove(c);
 if(!['ACT','AGENT','FAIL'].includes(m.kind))throw Error('AUTOPILOT_NOTHING_TO_DO:'+(m.reason||m.kind));
 if(expected&&expected!==m.id)throw Error('AUTOPILOT_STEP_CHANGED');
 const a=c.autopilot,hand=manualBy(c,m.stepId),who=hand?hand.by:m.by,policy='Approved under demo policy '+POLICY+': every check passed.';
 if(m.kind==='FAIL'){a.failed=a.failed||{};a.failed[m.stepId]=true;const r=steps.fail(c,m.stepId,steps.find(m.stepId).fault+' (planned demo failure)');model.event(c,r.title,r.detail,m.by,{stepId:m.stepId});note(c,'handover',steps.find(m.stepId).name+' failed','Handed to a person with the context and evidence.');return {move:m,case:c};}
 if(m.kind==='AGENT'){
  let t=agentReady(c,m.id);
  if(!t&&hand){record(c,m,{by:hand.by,detail:'Done by hand: '+hand.reason});return {move:m,case:c};}
  if(!t&&simulateAgents)t=simulatedTask(c,m);
  if(!t)throw Error('AUTOPILOT_AGENT_NOT_READY');
  const by=t.status==='MANUAL'?(c.manualSteps?.[m.stepId]?.by||'You'):steps.agentName(t.agentId);
  // Cases started before completeness and calculation were moves of their own still get both on the record.
  if(m.id==='quality'){if(!did(c,'completeness'))record(c,{id:'completeness',stepId:'completeness',by:'Program validation agent'},{detail:completenessText(c)});if(!did(c,'calculate'))record(c,{id:'calculate',stepId:'calculate',by:'Program validation agent'},{detail:calculateText(c)});}
  record(c,m,{by,taskId:t.taskId,detail:(t.status==='MANUAL'?'Done by hand. ':'')+(t.output?.summary||'')});
  return {move:m,case:c};
 }
 switch(m.id){
  case 'classify':record(c,m,{by:who,detail:hand?'Done by hand: '+hand.reason:classifyText(c)});break;
  case 'extract':record(c,m,{by:who,detail:hand?'Done by hand: '+hand.reason:extractText(c)});break;
  case 'completeness':{const checks=model.foChecks(c);model.event(c,'Completeness checked',completenessText(c),who,{checks});record(c,m,{by:who,detail:hand?'Done by hand: '+hand.reason:completenessText(c)});break;}
  case 'calculate':model.event(c,'Funding calculated',calculateText(c),who);record(c,m,{by:who,detail:hand?'Done by hand: '+hand.reason:calculateText(c)});break;
  case 'verify':c.reviewed=true;model.event(c,'Verified under demo policy',policy,hand?who:m.by+' · '+POLICY);record(c,m,{by:who,detail:hand?'Done by hand: '+hand.reason:policy});break;
  case 'sap':{
   const e=model.loadToSap(c,who);
   if(e&&e.state==='FAILED'){const r=steps.fail(c,'sap','SAP rejected the agreement (simulated)');model.event(c,r.title,r.detail,m.by,{stepId:'sap'});note(c,'handover','Create SAP agreement failed','Handed to a person with the context and evidence.');break;}
   record(c,m,{by:who,detail:hand?'Done by hand: '+hand.reason:e?'Agreement '+e.receipt.id+' created · '+c.approved+' units · '+model.totals(c).authorized+' '+c.currency+' authorised.':'Return context: no promotional agreement is created in SAP.'});break;}
  case 'readback':{
   const rb=model.readBack(c);if(!rb.ok){const r=steps.fail(c,'readback','SAP read-back does not match: '+rb.checks.filter(x=>!x.ok).map(x=>x.label).join(', '));model.event(c,r.title,r.detail,m.by,{stepId:'readback'});break;}
   c.reviewed=true;model.advance(c,{actor:who});
   record(c,m,{stage:0,by:who,detail:(hand?'Done by hand: '+hand.reason+'. ':'')+(rb.id||c.program)+' read back from SAP: '+rb.checks.length+' of '+rb.checks.length+' fields match.'});
   note(c,'loaded','Programme loaded and verified','Agreement '+c.frontOffice.loadReceipt.id+' is in SAP (simulated) and matches the approved programme. Front Office is done.');break;}
  case 'sales':{const b=model.backOffice(c),lines=b.preparedLines,units=lines.reduce((n,l)=>n+l.quantity,0),value=model.totals(c).claim;model.event(c,'Eligible sales pulled from SAP · simulated','Resellers sold '+units+' units on '+lines.length+' line(s) under '+c.program+' (invoice '+c.invoice+'). Only these sold units can be claimed from the vendor.',who,{sales:lines.map(l=>({id:l.id,sku:l.sku,quantity:l.quantity,rate:l.rate}))});record(c,m,{by:who,detail:units+' units sold on '+lines.length+' line(s), invoice '+c.invoice+'.'});note(c,'sales','Eligible sales pulled from SAP',units+' units sold under '+c.program+' (simulated). The Claim agent builds the claim from these sales next.');break;}
  case 'claim':{const checks=model.boChecks(c);model.event(c,'Claim built and checked',checks.length+' of '+checks.length+' claim checks pass. Claim '+model.totals(c).claim+' '+c.currency+' for '+c.sold+' sold units.',who,{checks});record(c,m,{by:who,detail:'Claim '+model.totals(c).claim+' '+c.currency+' for '+c.sold+' units; '+checks.length+' checks pass.'});break;}
  case 'approve':c.reviewed=true;model.event(c,'Debit approved under demo policy',policy,hand?who:m.by+' · '+POLICY);record(c,m,{by:who,detail:hand?'Done by hand: '+hand.reason:policy});break;
  case 'issue':{c.reviewed=true;model.advance(c,{actor:who});record(c,m,{stage:1,by:who,detail:(c.debitNotes||[]).map(d=>d.id+' '+d.amount+' '+d.currency).join(', ')+' created.'});record(c,{id:'send',stepId:'send'},{stage:2,by:'Email agent',detail:'Debit note emailed to '+(c.debitNoteEmail?.to||'the vendor')+'.'});note(c,'debit','Debit note sent to the vendor',(c.debitNotes||[]).map(d=>d.id).join(', ')+' emailed to '+(c.debitNoteEmail?.to||'the vendor')+'. Waiting for the vendor reply.');break;}
  case 'response':{if(c.issue==='rtv'&&model.recovery(c).route!=='CREDIT')model.selectRecovery(c,'CREDIT',m.by);model.vendorReply(c,a.vendorScenario,'Vendor · simulated');const h=c.history.at(-1);record(c,m,{by:hand?hand.by:'Vendor · simulated',title:'Vendor reply received',detail:(hand?'Done by hand: '+hand.reason+'. ':'')+h.title.replace(/ · simulated$/,'')+': '+h.detail});note(c,'vendor','Vendor replied: '+label(a.vendorScenario),h.detail);break;}
  case 'match-lines':model.matchCredit(c,who);record(c,m,{by:who,title:m.title,detail:c.history.at(-1).detail});break;
  case 'refund-excess':model.resolveUnmatched(c,who);record(c,m,{by:who,title:m.title,detail:c.history.at(-1).detail});break;
  case 'follow-up':model.followUp(c,who);record(c,m,{by:who,title:m.title,detail:c.history.at(-1).detail});break;
  case 'vendor-balance':model.balanceCredit(c,'Vendor · simulated');record(c,m,{title:m.title,detail:c.history.at(-1).detail});note(c,'vendor',m.title,c.history.at(-1).detail);break;
  case 'vendor-credit':model.receiveCredit(c);model.event(c,'Vendor credit note received · simulated',c.credit+' for the full claim after the reminder.','Vendor · simulated');record(c,m,{title:m.title,detail:c.credit+': '+model.totals(c).credit+' '+c.currency+'.'});note(c,'vendor',m.title,c.credit+' received for the full claim.');break;
  case 'investigate':model.investigateDispute(c,who);record(c,m,{by:who,title:m.title,detail:c.recovery.dispute.findings?.recommendation||c.history.at(-1).detail});break;
  case 'contest':model.resubmitDispute(c,who,c.recovery.dispute.findings?.recommendation||'SAP sales lines support every unit claimed');record(c,m,{by:who,title:m.title,detail:'Outstanding '+model.totals(c).residual+' '+c.currency+' contested; the original debit is kept.'});break;
  case 'vendor-supplement':model.receiveCredit(c,{supplement:true});record(c,m,{title:m.title,detail:c.credit+'-SUP: balance credited after the contest.'});note(c,'vendor',m.title,'The vendor accepted the contest and credited the balance.');break;
  case 'confirm':c.reviewed=true;model.event(c,'Recovery confirmed under demo policy','Balance is zero and every recovery check passes.',hand?who:m.by+' · '+POLICY);record(c,m,{by:who,detail:hand?'Done by hand: '+hand.reason:'Claim '+model.totals(c).claim+', credited '+model.totals(c).credit+', balance 0 '+c.currency+'.'});break;
  case 'route':{c.reviewed=true;model.advance(c,{actor:who});record(c,m,{stage:2,by:who,detail:'AP instruction '+(c.recovery?.ap?.instruction?.id||'')+' prepared with the exact allocation.'});note(c,'ap','Recovery handed to AP','Credit matched and the AP instruction is ready. Posting next.');break;}
  case 'post':model.acknowledgeAP(c,who);record(c,m,{by:who,detail:'Posted '+c.recovery.ap.ack.id+' (simulated).'});break;
  case 'clear':{const bad=model.recoveryChecks(c,{posting:true}).find(x=>!x.ok);if(bad)throw Error(bad.reason);c.reviewed=true;model.event(c,'Clearing confirmed under demo policy','Posting matches the instruction and allocations.',hand?who:m.by+' · '+POLICY);record(c,m,{by:who,detail:hand?'Done by hand: '+hand.reason:'Posting matches the instruction; nothing left open.'});break;}
  case 'close':{c.reviewed=true;model.advance(c,{actor:who});record(c,m,{stage:3,by:who,detail:'Case closed with the full trail.'});note(c,'closed','Case closed',c.id+' recovered '+model.totals(c).credit+' '+c.currency+' and closed. Open Case 360 for every step.');break;}
  default:throw Error('AUTOPILOT_UNKNOWN_STEP');
 }
 return {move:m,case:c};
}
/** Steps of one stage for the screen, with who did each and what it produced. */
function view(c,stage){
 const list=steps.STEPS[stage]||[],past=stage<c.stage||c.stage===4||!!c.pastView,t=trailOf(c).filter(x=>x.stage===stage),m=past?null:nextMove(c);
 const at=m?.stepId?list.findIndex(s=>s.id===m.stepId):-1;
 return list.map((s,i)=>{
  const mine=t.filter(x=>x.stepId===s.id),last=mine.at(-1);
  let status=past?'done':at<0?(mine.length?'done':'pending'):i<at?'done':i>at?(mine.length?'done':'pending'):m.kind==='STOP'||m.kind==='HANDOVER'?(m.failed?'failed':'waiting'):'current';
  const by=last?.by||steps.OWNER?.[s.id]||'';
  const noteText=i===at&&m.kind==='HANDOVER'?'Waiting for you to start '+m.to+'.':i===at&&m.kind==='STOP'?m.reason:mine.map(x=>x.title!==s.name?x.title+': '+x.detail:x.detail).filter(Boolean).join(' · ');
  return {id:s.id,name:s.name,kind:s.kind,by,status,note:noteText,entries:mine};
 });
}
/* The step screen, the same for an agent and a person. Each step lists the values it works on; a person who holds
   the case can edit the ones marked editable and mark the step complete, and each value an agent checked carries
   the check it passed. Edits are recorded as made by that person. */
const clone=x=>JSON.parse(JSON.stringify(x));
const LINE_STEPS=['extract','completeness','calculate'];
const okFo=(c,keys)=>{const list=model.foChecks(c);const hit=list.filter(x=>keys.includes(x.key)&&x.status==='VALID');return hit.length?hit.map(x=>x.reason).join('; '):'';};
const okIn=(list,keys)=>{const hit=list.filter(x=>keys.includes(x.key)&&x.ok);return hit.length&&hit.length===list.filter(x=>keys.includes(x.key)).length?hit.map(x=>x.reason).join('; '):'';};
const num=v=>Math.round(Number(v)*100)/100;
function foLines(c){return (c.frontOffice?.requestedLines||[]);}
function boLines(c){return c.stage>=1||c.backOffice?model.backOffice(c).preparedLines:[];}
/** The values a step shows. Each field: key, label, value, edit ('number'|'select'|'text'|'textarea'|null), options, check. */
function form(c,stepId){
 const F=[],add=(key,label,value,o={})=>F.push({key,label,value:value==null||value===''?'—':value,edit:null,check:'',...o});
 const cur=c.currency||'',email=c.origin==='EMAIL',f=c.frontOffice||{},t=c.operational?{}:model.totals(c);
 const lineFields=(editable)=>{const chk=okFo(c,['approved','pricing','completeness']);
  foLines(c).forEach(l=>{add('qty:'+l.id,l.sku+' · units approved',l.quantity,{edit:editable?'number':null,check:chk,unit:'units'});
   if(email||foLines(c).length===1)add('rate:'+l.id,l.sku+' · funding per unit',l.rate,{edit:editable?'number':null,check:chk,unit:cur});});
  if(!email&&foLines(c).length>1)add('rate',"Funding per unit (all lines)",c.rate,{edit:editable?'number':null,check:chk,unit:cur});};
 const editFo=LINE_STEPS.includes(stepId)&&c.stage===0&&!c.frontOffice?.loadReceipt;
 switch(stepId){
  case 'receive':{const m=c.sourceEmail||(c.messages||[])[0];if(m){add('from','From',m.sender||m.from);add('subject','Subject',m.subject);}else add('source','Came in through','Scenario library');add('case','Case number',c.id);break;}
  case 'classify':add('requestType','Request type',String(f.requestType||'NEW').replace(/_/g,' ').toLowerCase(),{check:okFo(c,['program','amendment'])});add('vendor','Vendor',c.vendor,{check:okFo(c,['program'])});add('pricingMode','Pricing mode',String(f.pricingMode||c.pricingMode||'').toLowerCase(),{check:okFo(c,['pricing'])});break;
  case 'extract':add('program','Programme',c.program,{check:okFo(c,['program'])});add('approval','Approval',c.approval,{check:okFo(c,['approval'])});add('validFrom','Valid from',f.validFrom,{check:okFo(c,['dates'])});add('validTo','Valid to',f.validTo,{check:okFo(c,['dates'])});lineFields(editFo);break;
  case 'completeness':model.foChecks(c).filter(x=>x.status!=='NOT_APPLICABLE').forEach(x=>add('chk:'+x.key,x.reason,x.actual==null?(x.status==='VALID'?'Present':'Missing'):x.actual,{check:x.status==='VALID'?x.reason:''}));lineFields(editFo);break;
  case 'calculate':lineFields(editFo);foLines(c).forEach(l=>add('fund:'+l.id,l.sku+' · funding',num(l.quantity*l.rate),{unit:cur,check:'Units × funding per unit'}));add('authorized','Total funding authorised',t.authorized,{unit:cur,check:'Sum of the lines'});break;
  case 'quality':model.foChecks(c).filter(x=>x.status!=='NOT_APPLICABLE').forEach(x=>add('chk:'+x.key,x.reason,x.status==='VALID'?'Passes':'Fails',{check:x.status==='VALID'?x.reason:''}));break;
  case 'verify':Object.entries(model.foReviewFields(c)).filter(([,x])=>x.status==='REVIEW').forEach(([k,x])=>add('review:'+k,k+' (agent unsure, '+Math.round((x.confidence||0)*100)+'% sure)',x.value,{quote:x.source?.quote||''}));add('program','Programme',c.program);add('units','Units approved',c.approved,{unit:'units'});add('authorized','Funding authorised',t.authorized,{unit:cur});add('validity','Valid',(f.validFrom||'')+' to '+(f.validTo||''));break;
  case 'sap':add('agreement','Agreement',f.loadReceipt?.id||'Created at this step');add('lines','Lines',foLines(c).length);add('units','Units',c.approved,{unit:'units'});add('authorized','Funding',t.authorized,{unit:cur});break;
  case 'readback':{const rb=model.readBack(c);rb.checks.forEach(x=>add('rb:'+x.label,x.label,x.found,{check:x.ok?'Matches the approved programme ('+x.expected+')':''}));break;}
  case 'sales':{const done=did(c,'sales',1),chk=c.stage>=1?okIn(model.boChecks(c),['lines','quantity']):'';boLines(c).forEach(l=>add('sold:'+l.id,l.sku+' · units sold (invoice '+l.invoice+')',l.quantity,{edit:c.stage===1&&!done?'number':null,unit:'units',check:chk}));add('sold','Total units sold',c.sold,{unit:'units',check:chk});break;}
  case 'claim':case 'claimqa':{const chk=model.boChecks(c);boLines(c).forEach(l=>add('line:'+l.id,l.sku+' · '+l.quantity+' × '+l.rate,num(l.quantity*l.rate),{unit:cur,check:okIn(chk,['lines'])}));add('claim','Claim amount',t.claim,{unit:cur,check:okIn(chk,['quantity','lines'])});if(stepId==='claimqa'){add('duplicates','Duplicate lines',(model.backOffice(c).excluded||[]).length?'Excluded':'None',{check:okIn(chk,['lines','completeness'])});add('grouping','Grouping',model.backOffice(c).groupingPolicy?.id,{check:okIn(chk,['grouping'])});}break;}
  case 'approve':add('claim','Claim amount',t.claim,{unit:cur,check:okIn(model.boChecks(c),['quantity','lines'])});add('payee','Payee',model.backOffice(c).payee,{check:okIn(model.boChecks(c),['payee'])});add('docs','Debit notes',(c.debitNotes||model.boDocuments(c)).map(d=>d.id).join(', '));break;
  case 'issue':{const m=model.debitNoteEmail(c),editable=c.stage===1;add('to','To (demo vendor address)',m.to);add('mailSubject','Subject',(c.debitNoteEmail||m).subject,{edit:editable?'text':null});add('mailBody','Email',(c.debitNoteEmail||m).body,{edit:editable?'textarea':null});break;}
  case 'send':add('to','Sent to',c.debitNoteEmail?.to||'—');break;
  case 'response':{const r=c.recovery,replied=!!(r?.credits?.length||r?.dispute||r?.noResponse);add('vendorReply','Vendor reply'+(replied?'':' to simulate'),c.autopilot?.vendorScenario||'CREDIT_NOTE',{edit:c.stage===2&&!replied?'select':null,options:model.VENDOR_REPLIES.map(k=>[k,model.VENDOR_REPLY_LABELS[k]])});add('claim','Debit sent',t.claim,{unit:cur});if(replied)add('credit','Credit received',t.credit,{unit:cur});break;}
  case 'match':(c.recovery?.credits||[]).forEach(x=>add('credit:'+x.id,'Credit '+x.id,x.amount,{unit:cur,check:x.matched?'Matched to '+(x.debitRefs||[]).join(', '):''}));add('residual','Balance',t.residual,{unit:cur});break;
  case 'confirm':case 'reconcile':{const chk=model.recoveryChecks(c,{posting:stepId==='reconcile'});add('claim','Claim',t.claim,{unit:cur,check:okIn(chk,['documents'])});add('credit','Credited',t.credit,{unit:cur,check:okIn(chk,['creditIdentity','allocations'])});add('residual','Balance',t.residual,{unit:cur,check:okIn(chk,['residual'])});break;}
  case 'route':case 'post':case 'postqa':{const ap=c.recovery?.ap||{};add('instruction','AP instruction',ap.instruction?.id||'Prepared at Hand to AP');add('credit','Credit to post',t.credit,{unit:cur});if(stepId!=='route')add('posting','Posting',ap.ack?.id||'Not posted yet');break;}
  case 'clear':add('residual','Balance after clearing',t.residual,{unit:cur,check:t.residual===0?'Balance is zero':''});break;
  case 'close':add('status','Case',c.stage===4?'Closed':'Ready to close');add('trail','Steps on the record',(c.autopilot?.trail||[]).length);break;
 }
 const edits=c.handEdits?.[stepId]||{};F.forEach(x=>{if(edits[x.key])x.edited=edits[x.key];});
 return F;
}
/** A person's edits to a step's values, checked and recorded before the step is done. Returns what changed. */
function applyEdits(c,stepId,values,actor){
 const fields=form(c,stepId),changes=[];if(!values||typeof values!=='object')return changes;
 const trial=clone(c),before=new Set();
 const boFails=x=>model.boChecks(x).filter(k=>!k.ok).map(k=>k.reason),foFails=x=>model.foChecks(x).filter(k=>k.status==='FAIL').map(k=>k.reason);
 const stage1=trial.stage===1;(stage1?boFails(c):c.stage===0?foFails(c):[]).forEach(r=>before.add(r));
 for(const [key,raw] of Object.entries(values)){
  const fd=fields.find(x=>x.key===key);if(!fd||!fd.edit||['mailSubject','mailBody'].includes(key))continue;
  const val=fd.edit==='number'?Number(raw):String(raw).trim();if(String(val)===String(fd.value))continue;
  if(fd.edit==='number'&&(!Number.isFinite(val)||val<0))throw Error(fd.label+' must be a number of 0 or more');
  const [kind,id]=key.split(':');
  if(kind==='qty'){if(!Number.isSafeInteger(val)||val<1)throw Error(fd.label+' must be a whole number of 1 or more');for(const k of ['requestedLines','preparedLines'])(trial.frontOffice[k]||[]).forEach(l=>{if(l.id===id)l.quantity=val;});trial.approved=foLines(trial).reduce((n,l)=>n+l.quantity,0);}
  else if(kind==='rate'){if(val<=0)throw Error(fd.label+' must be more than 0');const sku=id?foLines(trial).find(l=>l.id===id)?.sku:null;for(const k of ['requestedLines','preparedLines'])(trial.frontOffice[k]||[]).forEach(l=>{if(!id||l.id===id)l.rate=val;});if(!id||foLines(trial).length===1)trial.rate=val;(trial.salesLines||[]).forEach(l=>{if(!sku||l.sku===sku)l.rate=val;});}
  else if(kind==='sold'){if(!Number.isSafeInteger(val))throw Error(fd.label+' must be a whole number');const b=model.backOffice(trial);for(const k of ['sourceLines','preparedLines'])b[k].forEach(l=>{if(l.id===id){if(l.grossQuantity!==undefined)l.grossQuantity=val+(l.returned||0)+(l.cancelled||0);l.quantity=val;}});const i=b.preparedLines.findIndex(l=>l.id===id);if(trial.salesLines?.[i])trial.salesLines[i].quantity=val;trial.sold=b.preparedLines.reduce((n,l)=>n+l.quantity,0);}
  else if(key==='vendorReply'){if(!model.VENDOR_REPLIES.includes(val))throw Error('Pick one of the listed vendor replies');trial.autopilot.vendorScenario=val;}
  else continue;
  changes.push({key,label:fd.label,from:fd.value,to:val});
 }
 if(!changes.length)return changes;
 // FO quantities cannot fall below what the demo will later sell under the programme.
 if(trial.stage===0&&trial.sold>trial.approved)throw Error('Approved units ('+trial.approved+') cannot be fewer than the '+trial.sold+' units the demo sells under this programme');
 if(trial.stage===0&&trial.origin==='EMAIL')for(const s of trial.salesLines||[]){const l=foLines(trial).find(x=>x.sku===s.sku);if(l&&s.quantity>l.quantity)throw Error(l.sku+': approved units ('+l.quantity+') cannot be fewer than the '+s.quantity+' units the demo sells');}
 const after=stage1?boFails(trial):trial.stage===0?foFails(trial):[],fresh=after.find(r=>!before.has(r));
 if(fresh)throw Error('That change does not pass the agent\'s check: '+fresh);
 Object.keys(c).forEach(k=>delete c[k]);Object.assign(c,trial);
 const at=now(),log=((c.handEdits=c.handEdits||{})[stepId]=c.handEdits[stepId]||{});
 changes.forEach(x=>{log[x.key]={from:x.from,to:x.to,by:actor,at};});
 model.event(c,'Edited by a person',changes.map(x=>x.label+': '+x.from+' → '+x.to).join('; '),actor,{stepId,edits:clone(changes)});
 return changes;
}
/* ---- Simulated replies from people outside the company ----
   Wherever a case waits on the requester, the vendor or AP, one button plays their reply. The rules choose what the
   reply says (an outcome the programme allows, with the real references and amounts), an AI agent may word it, and the
   wording is checked against those facts before it is used. If the AI is off, fails or writes something that does not
   match, a varied template is used instead. Nothing is sent outside the app. */
const SIM_VENDOR_MIX=[['CREDIT_NOTE',5],['PARTIAL_CREDIT',1],['SPLIT_CREDIT',1],['CLUBBED_CREDIT_NOTE',1],['WRONG_REFERENCE',1],['OVERPAYMENT',1],['REJECTED',0.5]];
const SIM_VENDOR_PLANNED={short:['DISPUTE'],dup:['CREDIT_NOTE','SPLIT_CREDIT'],rtv:['CREDIT_NOTE']};
function simWaits(c){
 const out=[];if(!c||c.stage>=4||c.closedEarly||c.operational||c.pendingChange||c.postCloseNotice)return out;
 const f=model.fo(c);
 if(c.stage===0&&f.amendmentVariant?.state==='WAIT_SOURCE')out.push({kind:'amendment',who:'The requester',stepId:'completeness',label:'Simulate the requester\u2019s reply'});
 else if(c.stage===0&&c.clarificationPending)out.push({kind:'clarification',who:'The requester',stepId:'completeness',label:'Simulate the requester\u2019s reply',email:c.origin==='EMAIL'||!!c.requiresExtraction});
 if(c.stage===2){const r=model.recovery(c);
  if(r.route==='CREDIT'&&!r.credits.length&&!r.dispute)out.push({kind:'vendor',who:c.vendor,stepId:'response',label:'Simulate the vendor\u2019s reply'});
  if(r.route==='REPLACEMENT'&&!c.delivery&&!r.credits.length)out.push({kind:'delivery',who:c.vendor,stepId:'response',label:'Simulate the vendor\u2019s delivery proof'});
  if(r.shortPayment?.state==='OPEN'&&r.followups?.length)out.push({kind:'balance',who:c.vendor,stepId:'response',label:'Simulate the vendor\u2019s answer on the balance'});
  if(r.dispute?.state==='RESUBMITTED')out.push({kind:'supplement',who:c.vendor,stepId:'response',label:'Simulate the vendor\u2019s answer to the resubmission'});
 }
 return out;
}
const simPick=(list,rnd)=>{const total=list.reduce((s,x)=>s+x[1],0);let n=rnd()*total;for(const [v,w] of list){if((n-=w)<0)return v;}return list[0][0];};
const simVendorKey=c=>{const V=mailApi()?.VENDORS||{};return Object.keys(V).find(k=>V[k].name===c.vendor||String(c.vendorCode||'').toUpperCase().includes(k))||null;};
function mailApi(){return node?require('./lifecycle-mail'):root.LifecycleMail;}
/** Chooses what the outside party says. Only outcomes the programme and the case allow are chosen. */
function simPlan(c,kind,rnd=Math.random){
 const w=simWaits(c).find(x=>x.kind===kind)||simWaits(c)[0];if(!w)throw Error('LIFECYCLE_NOTHING_TO_REPLY');
 const plan={kind:w.kind,who:w.who,stepId:w.stepId,email:!!w.email};
 if(w.kind==='vendor'){
  const allowed=SIM_VENDOR_MIX.filter(([s])=>{if(['PARTIAL_CREDIT','SPLIT_CREDIT'].includes(s)&&c.sold<2)return false;if(s==='CLUBBED_CREDIT_NOTE'&&model.recovery(c).documents.length<2)return false;return true;});
  const planned=SIM_VENDOR_PLANNED[c.issue];plan.outcome=planned?planned[Math.floor(rnd()*planned.length)]:simPick(allowed,rnd);
 }
 if(w.kind==='balance')plan.outcome=rnd()<0.6?'BALANCE_CREDIT':'BALANCE_REFUSED';
 if(w.kind==='clarification'&&w.email){
  const fields=(c.pendingClarification?.fields||[]).filter(k=>k!=='approvalPdf'),key=simVendorKey(c),V=key?mailApi().VENDORS[key]:null,values={};
  for(const k of fields){
   if(k==='reseller'&&V)values.Reseller=V.resellers[Math.floor(rnd()*V.resellers.length)];
   else if(k==='validFrom'||k==='validTo'||k==='valid')values.Valid=(model.fo(c).validFrom||'2026-12-01')+' to '+(model.fo(c).validTo||'2026-12-31');
   else if(k==='vendor'&&V)values.Vendor=V.name;
   else if(k==='program'&&c.program)values.Program=c.program;
   else if(k==='approval')values.Approval=c.approval||('APR-'+(key||'VND')+'-'+(100+Math.floor(rnd()*900)));
   else if(k==='tat'&&V)values.TAT=V.tat;
  }
  plan.values=values;plan.unanswered=fields.filter(k=>!['reseller','validFrom','validTo','valid','vendor','program','approval','tat'].includes(k)||(k==='reseller'&&!V));
  if((c.pendingClarification?.fields||[]).includes('approvalPdf'))plan.unanswered.push('approvalPdf');
 }
 return plan;
}
const simClone=x=>JSON.parse(JSON.stringify(x));
/** Applies the planned reply to a copy of the case so the wording can quote exactly what the rules will record. */
function simFacts(c,plan){
 const t=simClone(c),before=(t.history||[]).length;
 if(plan.kind==='clarification'&&!plan.email)model.reply(t);
 else if(plan.kind==='amendment')model.amendmentReply(t,'Simulated reply');
 else if(plan.kind==='vendor')model.vendorReply(t,plan.outcome,'Simulated reply');
 else if(plan.kind==='delivery')model.receiveDelivery(t,'Simulated reply');
 else if(plan.kind==='balance')(plan.outcome==='BALANCE_CREDIT'?model.balanceCredit:model.refuseBalance)(t,'Simulated reply');
 else if(plan.kind==='supplement')model.receiveCredit(t,{supplement:true});
 const r=t.stage>=2?model.recovery(t):null,old=c.stage>=2?model.recovery(c).credits.map(x=>x.id):[];
 const credits=r?r.credits.filter(x=>!old.includes(x.id)).map(x=>({id:x.id,amount:x.amount,quotes:x.wrongRef?[x.quotedRef]:x.debitRefs||[]})):[];
 return {program:c.program,vendor:c.vendor,currency:c.currency,claim:c.stage>=2?model.totals(c).claim:null,debitNotes:c.stage>=2?model.recovery(c).documents.map(d=>d.id):[],
  credits,dispute:r?.dispute&&!model.recovery(c).dispute?{amount:r.dispute.amount,reason:r.dispute.reason}:null,
  values:plan.values||null,basis:plan.kind==='clarification'&&!plan.email?{basis:c.basis,percent:c.percent,base:c.base}:null,
  events:(t.history||[]).slice(before).map(e=>e.title+': '+(e.detail||'')).slice(0,4)};
}
const simMoney=v=>Number(v).toFixed(2);
const simHas=(body,v)=>{const b=String(body).replace(/,(?=\d{3}\b)/g,'');return b.includes(simMoney(v))||b.includes(String(v));};
/** The wording must carry every reference and amount the rules will record, and nothing that looks like a link. */
function simCheck(plan,facts,mail){
 if(!mail||typeof mail.subject!=='string'||typeof mail.body!=='string')return 'no subject or body';
 if(!mail.subject.trim()||mail.subject.length>200||mail.body.length<20||mail.body.length>2500)return 'length out of range';
 if(/https?:\/\/|www\./i.test(mail.body))return 'contains a link';
 for(const x of facts.credits){if(!mail.body.includes(x.id))return 'credit note '+x.id+' missing';if(!simHas(mail.body,x.amount))return 'amount '+x.amount+' missing';}
 if(facts.dispute&&!simHas(mail.body,facts.dispute.amount))return 'disputed amount missing';
 if(plan.kind==='vendor'&&!facts.credits.length&&!facts.dispute)return null;
 if(facts.values){const read=mailApi().read(mail.subject,mail.body);for(const [k,v] of Object.entries(facts.values)){if(k==='Valid'){if(read.fields.validFrom?.value!==v.slice(0,10))return 'dates not readable';}else if(!mail.body.includes(v))return k+' missing';}if(facts.values.Reseller&&read.fields.reseller?.value!==facts.values.Reseller)return 'reseller not readable';}
 if(facts.basis&&!mail.body.includes(String(facts.basis.percent)))return 'discount percentage missing';
 return null;
}
const SIM_PROMPT='You write one short, realistic business email reply for a demo of a vendor debit process. Write as the party named in "from". Use only the facts given. Quote every reference and amount exactly as given, with two decimals for amounts. Do not invent other numbers, references, dates or links. Keep "Label: value" lines exactly as given when "values" are present. Vary the tone and wording using "style". Return JSON only: {"subject":"...","body":"..."}';
function simPromptBody(c,plan,facts,rnd=Math.random){
 const styles=['brief and formal','friendly and apologetic for the delay','matter-of-fact','polite but firm','busy, two or three lines'];
 return JSON.stringify({from:plan.kind==='clarification'||plan.kind==='amendment'?'the programme manager who sent the original request':'the accounts receivable team at '+c.vendor,to:'Vendor Debit team',about:plan.kind,outcome:plan.outcome||null,style:styles[Math.floor(rnd()*styles.length)],facts});
}
/** A varied reply worded by rules, used when the AI is off or its wording fails the check. */
function simTemplate(c,plan,facts,rnd=Math.random){
 const pick=a=>a[Math.floor(rnd()*a.length)],cur=c.currency,greet=pick(['Hello','Hi','Dear Vendor Debit team,','Good day']),sign=plan.kind==='clarification'||plan.kind==='amendment'?pick(['Regards,\nProduct manager','Thanks,\nPM / GTM team','Best,\nProgramme manager']):pick(['Regards,\nAccounts receivable, '+c.vendor,'Thanks,\n'+c.vendor+' finance','Kind regards,\nCredit control, '+c.vendor]);
 const notes=facts.debitNotes.join(', '),cn=x=>x.id+' for '+simMoney(x.amount)+' '+cur;let subject,lines=[];
 if(plan.kind==='clarification'&&plan.email){subject='Re: '+(c.sourceEmail?.subject||('Price support program '+c.program)).replace(/^\s*re\s*:\s*/i,'');lines=[pick(['Sorry, I left this out.','Apologies, here is the missing detail.','Here you go, sorry for the gap.']),'',...Object.entries(facts.values||{}).map(([k,v])=>k+': '+v)];if(plan.unanswered?.length)lines.push('',pick(['I will send the rest separately.','The other item follows in a separate mail.']));}
 else if(plan.kind==='clarification'){subject='Re: Price basis for '+c.program;lines=[pick(['Confirming the price basis for','To confirm, for','As requested, for'])+' '+c.program+': the discount is '+facts.basis.percent+'% off '+(Number.isFinite(Number(facts.basis.basis))?'a list price of '+facts.basis.basis+' '+cur:'the '+(facts.basis.basis||'list price'))+(facts.basis.base?', with a base cost of '+facts.basis.base+' '+cur:'')+'.',pick(['Please go ahead.','You can load it now.','Let me know if anything else is missing.'])];}
 else if(plan.kind==='amendment'){subject='Re: Amendment for '+c.program;lines=[pick(['Confirming the authorised amendment for','Here is the authorised revision for'])+' '+c.program+'.',pick(['The cap stays as approved.','Please use this revision going forward.'])];}
 else if(plan.kind==='delivery'){subject='Replacement delivered: '+c.program;lines=[pick(['The replacement units for','We have delivered the replacement stock for'])+' '+c.program+' '+pick(['were delivered this week.','are now with you.']),'Our reference: '+notes+'.'];}
 else if(facts.dispute){subject=pick(['Re: Debit note ','Re: Your claim ','Dispute: '])+notes;lines=[pick(['We cannot accept this claim in full.','We are disputing this debit.','Our team has reviewed the debit and does not agree.']),'Disputed amount: '+simMoney(facts.dispute.amount)+' '+cur+'.',pick(['Our reason: ','Reason given: '])+String(facts.dispute.reason||'').replace(/^Vendor /,'')+'.'];}
 else if(facts.credits.length){subject=pick(['Credit note for ','Re: Debit note ','Payment advice: '])+notes;lines=[facts.credits.length>1?pick(['We have issued these credit notes:','Please find our credit notes below:']):pick(['We have issued credit note','Please find attached credit note','Our credit note is'])+' '+cn(facts.credits[0])+'.',...(facts.credits.length>1?facts.credits.map(x=>'- '+cn(x)+(x.quotes.length?' (against '+x.quotes.join(', ')+')':'')):[facts.credits[0].quotes.length?'It refers to '+facts.credits[0].quotes.join(', ')+'.':'']),plan.outcome==='PARTIAL_CREDIT'?pick(['This is what we can credit for now.','The rest is under review on our side.']):plan.outcome==='OVERPAYMENT'?'Please check the total on your side.':''];}
 else{subject='Re: '+notes;lines=[pick(['We have received your debit note.','Noted, thank you.'])];}
 return {from:plan.kind==='clarification'||plan.kind==='amendment'?(c.sourceEmail?.sender||'pm-gtm@example.test'):'ar@'+String(c.vendor||'vendor').toLowerCase().replace(/[^a-z]+/g,'')+'.example.test',subject,body:greet+'\n\n'+lines.filter(x=>x!==undefined).join('\n').replace(/\n{3,}/g,'\n\n')+'\n\n'+sign};
}
/** Records the reply on the case exactly as the rules planned it. */
function simApply(c,plan,mail,actor='Simulated reply'){
 if(plan.kind==='clarification'&&plan.email)throw Error('LIFECYCLE_EMAIL_REPLY_REQUIRED');
 const recordOn=c=>model.event(c,(plan.kind==='clarification'||plan.kind==='amendment'?'Requester':'Vendor')+' reply received · simulated',mail.subject+'\n\n'+mail.body,actor,{simulatedReply:{from:mail.from||null,subject:mail.subject,body:mail.body,writtenBy:mail.writtenBy||'template',outcome:plan.outcome||null}});
 recordOn(c);
 if(plan.kind==='clarification')model.reply(c);
 else if(plan.kind==='amendment')model.amendmentReply(c,actor);
 else if(plan.kind==='vendor'&&c.autopilot?.on){c.autopilot.vendorScenario=plan.outcome;byHand(c,{stepId:'response',actor,reason:'Vendor reply simulated: '+String(model.VENDOR_REPLY_LABELS[plan.outcome]||plan.outcome).toLowerCase(),values:{vendorReply:plan.outcome}});}
 else if(plan.kind==='vendor'){model.vendorReply(c,plan.outcome,actor);if(c.autopilot)c.autopilot.vendorScenario=plan.outcome;}
 else if(plan.kind==='delivery')model.receiveDelivery(c,actor);
 else if(plan.kind==='balance')(plan.outcome==='BALANCE_CREDIT'?model.balanceCredit:model.refuseBalance)(c,actor);
 else if(plan.kind==='supplement')model.receiveCredit(c,{supplement:true});
 return c;
}

const API={simWaits,simPlan,simFacts,simCheck,simTemplate,simApply,simPromptBody,SIM_PROMPT,form,applyEdits,POLICY,SCENARIO_TAGS,FAILABLE,AGENT_TASKS,PURPOSE,CHECKPOINTS,tags,start,configure,stop,nextMove,step,view,agentReady,manualBy,handover,byHand,settle};
if(node)module.exports=API;root.LifecycleAutopilot=API;
})(typeof window!=='undefined'?window:globalThis);
