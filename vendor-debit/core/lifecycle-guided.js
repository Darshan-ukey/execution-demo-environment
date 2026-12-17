(function(root,factory){const api=factory(typeof module!=='undefined'&&module.exports?require('./lifecycle-model'):root.LifecycleModel,typeof module!=='undefined'&&module.exports?require('./lifecycle-autopilot'):root.LifecycleAutopilot,typeof module!=='undefined'&&module.exports?require('./lifecycle-steps'):root.LifecycleSteps);if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LifecycleGuided=api;})(typeof window!=='undefined'?window:globalThis,function(model,pilot,steps){
'use strict';
// Guided scenarios: a fixed script built from the demo master data and the DTP flows.
// Nothing here calls an AI model, Gmail or a database. The same case and the same
// choices always give the same steps and the same checks, so a demo cannot fail on a key.
const clone=x=>JSON.parse(JSON.stringify(x));
const ME='You';
const SCENARIOS=Object.freeze([
 {id:'G01',title:'Clean claim, full credit note',story:'Every unit approved is sold. The vendor pays the full claim with one credit note.',base:'VD-011',sold:100,reply:'CREDIT_NOTE'},
 {id:'G02',title:'Claim capped at actual sales',story:'100 units approved, 75 sold. The claim covers the 75 sold units only.',base:'VD-011',reply:'CREDIT_NOTE'},
 {id:'G03',title:'One credit note covering several lines',story:'The vendor clubs every debit note line into one credit note. Collections matches it line by line.',base:'VD-011',reply:'CLUBBED_CREDIT_NOTE'},
 {id:'G04',title:'Partial credit, balance chased',story:'The vendor pays short with no reason. The email agent sends a reminder and the balance follows.',base:'VD-011',reply:'PARTIAL_CREDIT'},
 {id:'G05',title:'Dispute on quantity',story:'The vendor disputes part of the claim. The Disputes agent checks SAP sales and contests it.',base:'VD-011',reply:'DISPUTE'},
 {id:'G06',title:'Dispute on a percentage price claim',story:'A 15% price programme. The vendor disputes part of the claim and the Disputes agent contests it with the price basis.',base:'VD-031',reply:'DISPUTE'},
 {id:'G07',title:'No vendor reply, reminder sent',story:'The vendor does not answer the debit note. The email agent sends a reminder and the credit note follows.',base:'VD-011',reply:'NO_RESPONSE'},
 {id:'G08',title:'New programme, person validates a field',story:'A new cost programme. The intake agent is only 62% sure of the reseller, so a person compares it with the email before SAP load.',base:'VD-021',reply:'CREDIT_NOTE',decide:{type:'REVIEW_FIELD',field:'reseller',label:'Confirm the reseller',reason:'Compared the reseller with the original email line.'}},
 {id:'G09',title:'Wrong reference, person corrects it',story:'The credit note quotes a debit note we do not have. A person compares and confirms the match.',base:'VD-011',reply:'WRONG_REFERENCE',decide:{type:'MATCH_CREDIT',label:'Confirm the match',reason:'Amount, vendor and programme agree; the reference is a vendor typo.'}},
 {id:'G10',title:'SAP posting fails, person completes it',story:'The SAP load fails. A person checks the evidence, completes the load and the agents carry on.',base:'VD-011',reply:'CREDIT_NOTE',failAt:'sap',decide:{type:'MANUAL_STEP',label:'Validate and push to SAP',reason:'Checked the agreement against the email and loaded it by hand.'}},
 {id:'G11',title:'Vendor rejects the whole claim',story:'The vendor rejects the claim. A person reviews the evidence and contests it, and the vendor credits it.',base:'VD-011',reply:'REJECTED',decide:{type:'RESUBMIT',label:'Contest the claim',reason:'SAP sales lines support every claimed unit.'}},
 {id:'G12',title:'Claim issued to the vendor portal, email still sent',story:'This vendor takes claims in its portal. The system issues the claim there and the email agent still sends the debit note.',base:'VD-022',reply:'CREDIT_NOTE',confident:true}
]);
const WB=['Front Office','Back Office','Collections','AP & reconciliation','Closed'];
const R={pass:'pass',flag:'flag',info:'info'};
const chk=(field,value,source,rule,result=R.pass)=>({field,value:Array.isArray(value)?value.join(' → '):String(value??'—'),source,rule,result});
const money=(c,n)=>Number(n||0).toFixed(2)+' '+c.currency;
function emailOf(c){
 const body=typeof model.programEmail==='function'?model.programEmail(c):'';
 return {from:'pm@'+String(c.vendorCode||'demo').toLowerCase()+'.example.test',to:'vendor-debit-intake@example.test',subject:'Programme load request · '+c.program,body};
}
function lineNo(body,key){const i=String(body).split('\n').findIndex(l=>l.startsWith(key+':'));return i<0?'Email body':'Email line '+(i+1);}
function intakeFrames(c,scn){
 const e=emailOf(c),f=model.foFacts?model.foFacts(c):{},snap=clone(c);
 return [
  {stepId:'receive',agent:'Email agent',title:'Email received',summary:'A programme load request lands in the intake mailbox.',checks:[chk('From',e.from,'Mail header','Sender domain is on the intake allow list'),chk('Subject',e.subject,'Mail header','Subject names a programme'),chk('Received','Intake mailbox','Mail server','Not a reply to an open case',R.pass),chk('Attachment','Approval PDF optional','Mail body','Approval PDF is optional for the demo',R.info)],email:e,after:snap},
  {stepId:'classify',agent:'Intake agent',title:'Case created and classified',summary:'The orchestrator opens case '+c.id+' and the intake agent decides what kind of request it is.',checks:[chk('Case',c.id,'Workflow orchestrator','One case per request'),chk('Request type','Programme load','Email text','Words match a programme load, not a claim or a reply'),chk('Vendor',c.vendor+' ('+c.vendorCode+')','Vendor master','Vendor exists and is active'),chk('Duplicate','None found','Open cases','No open case has the same programme')],after:snap},
  {stepId:'extract',agent:'Intake agent',title:'Details extracted from the email',summary:'Each value is read from the email and tied to the line it came from.',checks:Object.entries(f).map(([k,v])=>chk(k,v,lineNo(e.body,k),'Value read exactly as written in the email')),after:snap}
 ];
}
function checksFor(m,c,prev){
 const t=model.totals(c),r=c.stage>=2||prev.stage>=2?model.recovery(c):null,last=c.history.at(-1)||{};
 switch(m.id){
  case 'quality':return model.foChecks(c).map(x=>chk(x.key,x.actual,'Email and programme reference',x.reason,x.status==='VALID'?R.pass:R.flag));
  case 'verify':return [chk('Checks passed',model.foChecks(c).filter(x=>x.status==='VALID').length+' of '+model.foChecks(c).length,'Program validation agent','Every check must pass'),chk('Decision','Approved for SAP load','Demo policy '+pilot.POLICY,'Approve automatically when every check passes')];
  case 'sap':{const l=c.frontOffice?.loadReceipt;return [chk('Agreement',l?.id||'Not loaded','SAP (simulated)','SAP returns an agreement number',l?R.pass:R.flag),chk('Approved quantity',c.approved+' units','Programme','Units loaded match the email'),chk('Funding',money(c,t.authorized),'Programme','Amount loaded matches quantity × funding')];}
  case 'sales':{const lines=model.backOffice(c).preparedLines||[];return [...lines.map(l=>chk(l.sku,l.quantity+' units × '+l.rate,'SAP sales '+l.invoice,'Sale dated '+l.date+' is inside the programme dates')),chk('Eligible quantity',c.sold+' of '+c.approved+' units','SAP sales','Claim only units actually sold, capped at the approved quantity'),chk('Claim eligible',money(c,t.claim),'Commercial simulation','Programme is now eligible for a claim')];}
  case 'claim':return model.boChecks(c).map(x=>chk(x.key,x.ok?'Matches':'Mismatch','Claim and SAP sales',x.reason,x.ok?R.pass:R.flag));
  case 'claimqa':return [chk('Quantity',c.sold+' ≤ '+c.approved,'Claim and programme','Claimed units never exceed approved units'),chk('Amount',money(c,t.claim),'Claim','Amount equals sold units × funding'),chk('Claim registry','Not claimed before','Claim registry','The same invoice and programme are claimed once'),chk('Payee',c.payee||c.vendor,'Vendor master','Payee matches the vendor')];
  case 'approve':return [chk('Claim checks','All pass','Claim agent','Every claim check must pass'),chk('Decision','Debit approved','Demo policy '+pilot.POLICY,'Approve automatically when every check passes')];
  case 'issue':{const docs=c.debitNotes||[],mail=c.debitNoteEmail||{},sys=(model.VENDORS.find(v=>v.code===c.vendorCode)||{}).claimChannel==='SYSTEM';return [...docs.map(d=>chk('Debit note '+d.id,d.quantity+' units · '+money(c,d.amount),'Claim','Debit note created from the approved claim')),...(sys?[chk('Vendor portal','Claim issued by the system','Vendor master','This vendor takes claims in its portal',R.info)]:[]),chk('Email to vendor',mail.to||'Vendor claims team','Vendor master','Every vendor gets the debit note by email'+(sys?', portal or not':''))];}
  case 'response':{const x=r?.credits||[];return [chk('Vendor reply',last.title||'Reply received','Vendor email (simulated)','Reply is linked to the debit note email thread',R.info),...x.map(k=>chk('Credit note '+k.id,money(c,k.amount),'Vendor credit note','Quotes '+(k.debitRef||k.reference||'the debit note'),k.wrongRef?R.flag:R.pass)),...(r?.dispute?[chk('Dispute',r.dispute.reason||'Part of the claim disputed','Vendor email','Disputes go to the Disputes agent',R.flag)]:[]),...(r?.noResponse?[chk('Reply','None yet','Vendor mailbox','No reply by the due date',R.flag)]:[])];}
  case 'review':{const x=r?.credits||[],cr=t.credit,claim=t.claim;return [chk('Claimed',money(c,claim),'Debit note','What we asked for'),chk('Credited',money(c,cr),'Vendor credit notes','Credit must equal the claim',cr===claim?R.pass:R.flag),chk('References',x.length?x.map(k=>k.wrongRef?'Unknown reference':'Matches').join(', '):'No credit note','Debit note register','Every credit note quotes one of our debit notes',x.some(k=>k.wrongRef)||!x.length?R.flag:R.pass)];}
  case 'confirm':return [chk('Open balance',money(c,t.residual),'Collections','Nothing left to recover',t.residual?R.flag:R.pass),chk('Decision','Recovery confirmed','Demo policy '+pilot.POLICY,'Confirm automatically when the balance is zero')];
  case 'route':return [chk('AP instruction','Created','AP connector','Credit is routed to AP once'),chk('Amount',money(c,t.credit),'Collections','AP amount equals the credit received')];
  case 'reconcile':return [chk('Debit vs credit',money(c,t.claim)+' vs '+money(c,t.credit),'Debit notes and credit notes','Every debit note is settled by a credit',t.residual?R.flag:R.pass),chk('Duplicates','None','AP ledger','A credit is applied once')];
  case 'postqa':return [chk('Posting lines','Tie to the credit','AP instruction','Posting amount equals the credit'),chk('Accounts','Vendor and recovery account','Chart of accounts','Accounts match the claim family')];
  case 'post':return [chk('AP posting','Posted (simulated)','AP connector','SAP returns a posting reference')];
  case 'clear':return [chk('Clearing','Debit cleared','Reconciliation agent','Open items cleared to zero'),chk('Decision','Clear approved','Demo policy '+pilot.POLICY,'Clear automatically when everything ties')];
  case 'close':return [chk('Case',c.id+' closed','Workflow orchestrator','Every workbench complete')];
  case 'match-lines':return (r?.credits||[]).map(k=>chk('Credit note '+k.id,money(c,k.amount),'Debit note lines','Split across the debit note lines and matched to each one'));
  case 'refund-excess':return [chk('Excess',last.detail||'Excess found','Credit vs claim','Only the claim amount is applied; the rest is refunded',R.info)];
  case 'follow-up':return [chk('Reminder','Sent to the vendor','Email agent (simulated)','Open amount and debit note references go in the reminder',R.info),chk('Open amount',money(c,t.residual),'Collections','Chase until the balance is zero',R.flag)];
  case 'investigate':{const f=r?.dispute?.findings||{};return [chk('Claim',money(c,f.originalClaim),'Debit note','What we claimed'),chk('Evidence',f.sourceReference||'SAP sales','SAP sales lines','Sales support the claimed units'),chk('Recommendation',f.recommendation||'Contest the dispute','Disputes agent','Contest when the evidence supports the claim')];}
  case 'contest':return [chk('Contest','Sent with SAP evidence','Disputes agent','Only the open balance is contested; no new claim',R.info)];
  default:return [chk(m.title||m.id,last.detail||'Done',m.by||'Agent',last.title||'Step complete',R.info)];
 }
}
function titleOf(m){return m.title||({quality:'Programme validated',verify:'Approved for SAP load',sap:'Programme loaded to SAP',sales:'Commercial simulation: sales pulled from SAP',claim:'Claim built from sold units',claimqa:'Claim checked',approve:'Debit approved',issue:'Debit note created and emailed',response:'Vendor reply received',review:'Vendor reply reviewed',confirm:'Recovery confirmed',route:'Credit routed to AP',reconcile:'Debit and credit reconciled',postqa:'Posting checked',post:'Posted to AP',clear:'Open items cleared',close:'Case closed'})[m.id]||m.id;}
/** Build the full script for one scenario. Deterministic for a given case and choices. */
function build(id,{makeCases=model.makeCases}={}){
 const scn=SCENARIOS.find(s=>s.id===id);if(!scn)throw Error('Unknown guided scenario');
 const base=makeCases().find(c=>c.id===scn.base);if(!base)throw Error('Guided base case missing');
 const c=clone(base);if(model.upgradeFo)model.upgradeFo(c);
 if(scn.sold){c.sold=scn.sold;if(c.frontOffice)delete c.frontOffice.sales;}
 c.control='AI';c.mode='Touchless';
 if(scn.confident)for(const f of Object.values(c.frontOffice?.fieldReviews||{}))Object.assign(f,{status:'VALID',confidence:0.97,reason:'Read with high confidence'});
 const frames=intakeFrames(c,scn);
 pilot.start(c,{actor:'Workflow orchestrator',text:''});pilot.configure(c,{vendorScenario:scn.reply,failAt:scn.failAt||null});
 let decided=false;
 for(let n=0;n<80;n++){
  const m=pilot.nextMove(c);
  if(m.kind==='DONE')break;
  if(m.kind==='STOP'){
   if(!scn.decide||decided)throw Error('Guided scenario '+id+' stopped: '+m.reason);
   const prev=clone(c);
   frames.push({stage:c.stage,stepId:m.stepId,agent:m.agent?steps.agentName(m.agent):(steps.OWNER?.[m.stepId]?steps.agentName(steps.OWNER[m.stepId]):'Agent'),title:(m.failed?'Step failed: ':'Needs a person: ')+((steps.find(m.stepId)||{}).name||m.stepId),summary:m.reason,handover:{reason:m.reason,purpose:pilot.PURPOSE?.[m.stepId]||'',decision:scn.decide.label,failed:!!m.failed},checks:handoverChecks(c,m),after:prev});
   const s=scn.decide;
   decide(c,s);decided=true;
   frames.push({stage:c.stage,stepId:m.stepId,agent:ME,title:s.label+' · done by you',summary:s.reason,checks:[chk('Decision',s.label,'Person','A person validated the evidence and pushed the step'),chk('Hand back','Agents continue','Workflow orchestrator','Remaining steps run on autopilot',R.info)],after:clone(c),person:true});
   continue;
  }
  const prev=clone(c),stage=c.stage;
  pilot.step(c,{expected:m.id,simulateAgents:true});
  if(m.kind==='FAIL')continue;
  const tr=(c.autopilot.trail||[]).at(-1)||{};
  frames.push({stage,stepId:m.stepId,agent:tr.by||m.by,title:titleOf(m),summary:tr.detail||'',checks:checksFor(m,c,prev),after:clone(c)});
 }
 if(c.stage!==4)throw Error('Guided scenario '+id+' did not close');
 frames.forEach((f,i)=>{f.n=i+1;f.stage=f.stage??0;f.workbench=WB[f.stage];});
 return {scenario:scn,caseId:c.id,frames,checks:frames.reduce((n,f)=>n+f.checks.length,0)};
}
function handoverChecks(c,m){
 const r=c.stage>=2?model.recovery(c):null,t=model.totals(c);
 if(m.compare==='source')return Object.entries(c.frontOffice?.fieldReviews||{}).filter(([,f])=>f.status==='REVIEW').map(([k,f])=>chk(k,f.value,'Email: “'+(f.source?.quote||'')+'”','Read with '+Math.round((f.confidence||0)*100)+'% confidence; below 80% a person confirms',R.flag));
 if(m.compare==='credit')return (r.credits||[]).map(k=>chk('Credit note '+k.id,money(c,k.amount)+' · quotes '+(k.debitRef||k.reference||'unknown'),'Vendor credit note','Reference must match one of our debit notes',k.wrongRef?R.flag:R.pass)).concat([chk('Amount',money(c,t.claim),'Debit note','Amount and vendor agree',R.pass)]);
 if(m.compare==='dispute')return [chk('Vendor reply','Rejects the whole claim','Vendor email','A full rejection needs a person',R.flag),chk('Evidence',(r.dispute?.findings?.sourceReference)||'SAP sales '+c.invoice,'SAP sales lines','Sales support every claimed unit',R.pass)];
 return [chk((steps.find(m.stepId)||{}).name||m.stepId,'Failed','SAP connector (simulated)',m.reason,R.flag),chk('Agreement data','Ready to load','Validated programme','Every Front Office check passed',R.pass)];
}
// A person's decision, applied with the same model functions the workbench buttons use.
function decide(c,s){if(s.type==='MATCH_CREDIT')model.matchCredit(c,ME);else if(s.type==='RESUBMIT')model.resubmitDispute(c,ME,s.reason);else if(s.type==='REVIEW_FIELD'){model.reviewFoField(c,s.field,ME,s.reason);c.version++;}else if(s.type==='MANUAL_STEP')steps.manual(c,ME,s.reason);else throw Error('Unknown guided decision');}
return {SCENARIOS,build,WB};
});
