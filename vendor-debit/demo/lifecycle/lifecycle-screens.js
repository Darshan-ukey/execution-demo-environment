/* Team-specific panels: what each team needs to see before deciding. */
(function(root){
'use strict';
function tracker(title,steps,foot){
 const done=steps.every(s=>s[1]==='ok'),bad=steps.some(s=>s[1]==='bad');
 return `<div class="sap ${bad?'failed':done?'done':''}"><div class="eyebrow">${title}</div><ol>${steps.map(([label,state])=>`<li class="${state||''}">${label}</li>`).join('')}</ol>${foot?`<small>${foot}</small>`:''}</div>`;
}
const figures=items=>`<div class="figures">${items.map(([k,v,tone])=>`<div class="${tone||''}"><span>${k}</span><strong>${v}</strong></div>`).join('')}</div>`;

/** True once the commercial activity has run. Under the autopilot it is its own step; a case moved by hand gets its sales with the programme load. */
function salesDone(c){const a=c.autopilot;return c.stage>1||!a||!a.on&&!(a.trail||[]).length||(a.trail||[]).some(t=>t.move==='sales'&&t.stage===1);}
/** Commercial activity: what happens between the programme load (Front Office) and the claim (Back Office). */
function commercial(c,h){
 const ok=salesDone(c)&&(!h.ran||h.ran('sales')),rcpt=c.frontOffice?.loadReceipt?.id,unsold=Math.max(0,(Number(c.approved)||0)-(Number(c.sold)||0));
 return tracker('Commercial activity · simulated · between Front Office and Back Office',[['Programme '+h.esc(c.program)+' loaded in SAP'+(rcpt?' ('+h.esc(rcpt)+')':''),'ok'],[ok?'Sales made against the programme: '+c.sold+' units, invoice '+h.esc(c.invoice):'Sales against the programme: waiting for the commercial simulation',ok?'ok':''],[ok?'Eligible sales handed to Back Office for the claim':'Hand-off to Back Office waits for the sales',ok?'ok':'']],
  'Ingram\'s own sales against the loaded programme, simulated. Only units sold can be claimed; unsold entitlement is never claimed.')
  +figures([['Approved in the programme',String(c.approved)],['Sold against it',ok?String(c.sold):'Waiting'],['Not sold, not claimed',ok?String(unsold):'Waiting']]);
}
function claim(c,h){
 const sent=c.stage>1||c.outputIssued,ok=salesDone(c)&&(!h.ran||h.ran('sales')),built=ok&&(!h.ran||h.ran('claim')),docs=built?h.model.boDocuments(c):[],bad=built&&h.model.boChecks(c).some(x=>!x.ok);
 const system=h.model.vendorChannel?.(c)==='SYSTEM';
 return commercial(c,h)+tracker('Debit note · simulated',[[ok?'Sales pulled from SAP':'Sales not pulled yet',ok?'ok':''],[built?'Debit note drafted by AI agent':'Debit note not drafted yet',bad?'bad':built?'ok':''],[sent?'Approved':'Approval pending',sent?'ok':''],[sent?'Emailed to vendor by email agent':'Email not sent yet',sent?'ok':'']],
  docs.map(d=>`${h.esc(d.id)} · ${d.quantity} units · ${h.money(c,d.amount)}`).join(' &nbsp;|&nbsp; ')+(system?' &nbsp;|&nbsp; This vendor also gets the claim from the system; the email still goes out':''))
  +figures([['Approved units',String(c.approved)],['Sold (SAP)',ok?String(c.sold):'Waiting'],['Claimable',built?h.money(c,h.totals(c).claim):ok?'After step 2':'Waiting',built?'good':'']]);
}
function collection(c,h){
 const r=h.model.recovery(c),t=h.totals(c),repl=r.route==='REPLACEMENT',got=repl?c.delivery:t.credit>0;
 return tracker(repl?'Replacement recovery · simulated':'Recovery from vendor · simulated',
   [['Debit note emailed','ok'],[r.dispute?(r.dispute.rejected?'Vendor rejected the claim':'Vendor disputed part'):r.credits.some(x=>(x.clubbed||x.wrongRef)&&!x.matched)?'Credit note to match':r.shortPayment?.state==='OPEN'?'Short payment'+(r.followups.length?' · '+r.followups.length+' reminder(s)':''):r.credits.some(x=>x.overpayment&&!x.resolution)?'Overpaid: refund the excess':r.followups.length?r.followups.length+' reminder(s) sent':r.noResponse?'No reply after 30 days':'Awaiting vendor reply',r.dispute||r.noResponse&&!r.followups.length&&!r.credits.length?'bad':r.shortPayment?.state==='OPEN'?'':r.followups.length||got||r.credits.length?'ok':''],[repl?'Goods delivered':'Credit received',got?'ok':''],[t.residual===0||(repl&&c.delivery)?'Fully recovered':'Open balance',t.residual===0||(repl&&c.delivery)?'ok':'']],
   r.documents.map(d=>h.esc(d.id)).join(' / '))
  +figures([['Claimed',h.money(c,t.claim)],[repl?'Replaced':'Credited',h.money(c,repl&&c.delivery?t.claim:t.credit)],['Still open',h.money(c,repl&&c.delivery?0:t.residual),t.residual&&!(repl&&c.delivery)?'warn':'good']]);
}
function dispute(c,h){
 const r=h.model.recovery(c),d=r.dispute,t=h.totals(c);if(!d)return collection(c,h);
 const investigated=d.state!=='OPEN',resolved=d.state.startsWith('RESOLVED');
 const rows=[['What we claimed',h.money(c,t.claim),`${c.sold} units × ${h.money(c,c.rate)} · program ${h.esc(c.program)}`],['What the vendor credited',h.money(c,t.credit),h.esc(r.credits.filter(x=>x.matched).map(x=>x.id).join(', ')||'No credit yet')],['Difference',h.money(c,t.claim-t.credit),h.esc(d.reason||'Vendor response differs from our claim')]];
 const wo=r.adjustments.filter(x=>x.kind==='WRITE_OFF');if(wo.length)rows.push(['Written off',h.money(c,wo.reduce((n,x)=>n+x.amount,0)),h.esc(wo[0].reason)]);
 if(d.findings&&d.findings.proposedCorrection)rows.push(['Approved source supports',h.money(c,t.claim-d.findings.proposedCorrection),`${h.esc(d.findings.sourceReference)} · correction of ${h.money(c,d.findings.proposedCorrection)} proposed`]);
 return tracker('Dispute · simulated',[['Raised','ok'],['Investigated',investigated?'ok':''],['Decision',resolved||d.state==='RESUBMITTED'?'ok':''],[resolved?'Closed':d.state==='RESUBMITTED'?'With vendor':'Open',resolved?'ok':'']],'')
  +`<div class="lines"><div class="eyebrow">Where the difference comes from</div><table><tbody>${rows.map(([k,v,n])=>`<tr><td>${k}<small>${n}</small></td><td><strong>${v}</strong></td></tr>`).join('')}</tbody></table></div>`;
}
function posting(c,h){
 const r=h.model.recovery(c),t=h.totals(c),repl=r.route==='REPLACEMENT',balanced=repl?!!c.delivery:t.residual===0,posted=!!r.ap.ack,cleared=!!r.ap.clearing||c.stage===4;
 return tracker('AP posting and clearing · simulated',[[repl?'Delivery matched':'Credit matched',balanced?'ok':''],['Instruction ready',r.ap.instruction||posted?'ok':''],[posted?'Posted '+h.esc(r.ap.ack.id):'Not posted',posted?'ok':''],[cleared?'Cleared':'Not cleared',cleared?'ok':'']],'')
  +figures([['Claimed',h.money(c,t.claim)],[repl?'Replacement value':'Credit matched',h.money(c,repl&&c.delivery?t.claim:t.credit)],['Adjustment',h.money(c,t.adjustment)],['Unmatched credits',String(r.credits.filter(x=>!x.matched&&!x.resolution).length),r.credits.some(x=>!x.matched&&!x.resolution)?'warn':'good']]);
}
function stagePanel(c,stage,workbench,h){
 if(stage===1)return claim(c,h);
 if(stage===2)return workbench==='Disputes'?dispute(c,h):collection(c,h);
 if(stage===3)return posting(c,h);
 return '';
}
const KIND={SYSTEM:'System',AI:'AI',RULE:'Rule',HUMAN:'Person'};
const MARK={done:'✓',current:'●',waiting:'…',failed:'✕',pending:'○'};
/** Says what really ran. Sample cases are simulated; only an email read by a model is labelled AI. */
function labels(c){
 // A case opened by a received email (Gmail or the demo inbox) is labelled from how that email was read,
 // also when the email named a sample programme.
 if(c.origin!=='EMAIL'&&!c.sourceEmail?.messageId)return {kind:s=>KIND[s.kind]+(s.kind==='HUMAN'?'':' · simulated'),note:'Sample case: system, rule and AI steps are simulated.'};
 const run=c.extractionRun||{},ex=c.extraction?.execution||{},ai=run.mode==='AI_READER'||ex.mode==='LIVE_MODEL',model=run.model||ex.model||'';
 const live=(c.agentWorkflow?.tasks||[]).some(t=>['AI_PROPOSAL','LIVE_MODEL'].includes(t.execution?.mode)&&['COMPLETED','MANUAL'].includes(t.status)),why=run.fallbackReason||ex.fallbackReason;
 const ruled=(c.agentWorkflow?.tasks||[]).some(t=>t.execution?.mode==='RULES_FALLBACK'&&t.status==='COMPLETED');
 const agents=(live?' Agent checks run on the AI model.':'')+(ruled?' When the AI service was unavailable, a check ran by rules.':'');
 return {kind:s=>s.kind==='AI'?(ai&&s.id==='extract'?'AI':s.id==='quality'||s.id==='claimqa'||s.id==='response'||s.id==='postqa'?(live?'AI':'Rule'):'Rule'):KIND[s.kind],note:(ai?`Email read by AI${model?' ('+model+')':''}; checks and amounts by rules.`:`Email read by rules, AI not used${why?': '+String(why).replaceAll('_',' ').toLowerCase():''}.`)+agents};
}
// What a person taking over a failed step needs: what the agents did, what failed and where, and what is left.
function handover(c,list,failed,h){
 const e=h.esc,f=h.steps.failureOf(c)||{},done=(c.agentWorkflow?.tasks||[]).filter(t=>t.status==='COMPLETED').slice(-3);
 const left=list.slice(list.indexOf(failed)+1).filter(s=>s.status!=='done').map(s=>s.name+(s.by?' ('+s.by+')':''));
 return `<div class="step-failed"><strong>${e(failed.name)} failed · handed to you</strong><p>${e(failed.note)}</p>`
  +`<dl class="handover"><dt>Failed at</dt><dd>${e(failed.name)}${failed.by?' · '+e(failed.by):''} · attempt ${f.attempts||1} of 3${f.at?' · '+e(new Date(f.at).toLocaleTimeString('en-GB')):''}</dd>`
  +(f.asked?`<dt>What the agent was asked to check</dt><dd>${e(f.asked)}${f.ran?` <small>Ran on ${e(f.ran)}.</small>`:''}</dd>`:'')
  +(f.fix?`<dt>How to fix it</dt><dd>${e(f.fix)}</dd>`:'')
  +(f.byHand?`<dt>To do it by hand</dt><dd>${e(f.byHand)}</dd>`:'')
  +`<dt>Done so far</dt><dd>${done.length?done.map(t=>`<p><strong>${e(h.steps.agentName(t.agentId))}</strong> ${e(t.output?.summary||'')}</p>`).join(''):'Steps above marked done. No AI agent result yet on this case.'}</dd>`
  +`<dt>Still to do</dt><dd>${left.length?e(left.join(' → ')):'Nothing else on this stage.'}</dd></dl>`
  +`<small>Retry the step, or do it by hand and say what you did. Every agent run, with what it checked and produced, is under Agent work.</small></div>`;
}
function stepStrip(c,stage,h,live){
 const label=labels(c);
 // On autopilot the steps show who did each one and what it produced; the handover sits in the autopilot panel above.
 if(c.autopilot&&root.LifecycleAutopilotUI&&root.LifecycleAutopilot){const x=root.LifecycleAutopilotUI.stepItems(c,stage,h),done=x.list.filter(s=>s.status==='done').length;return `<div class="steps ap"><div class="eyebrow">${h.esc(h.STAGES[stage])} steps · ${done} of ${x.list.length} done</div>${x.html}<small>${h.esc(label.note)}</small></div>`;}
 const list=h.steps.view(c,stage,{blocked:live&&h.blockers(c).length>0,waiting:live&&(!!c.clarificationPending||/^Awaiting/.test(h.status(c)))}),failed=list.find(s=>s.status==='failed'),done=list.filter(s=>s.status==='done').length;
 return `<div class="steps"><div class="eyebrow">Steps · ${done} of ${list.length} done</div><ol>${list.map(s=>`<li class="${s.status}${h.picked===s.id?' picked':''}" title="${h.esc(s.note||s.name)}"><button class="step-tile" data-stepout="${h.esc(s.id)}"><i>${MARK[s.status]}</i><span>${h.esc(s.name)}</span><em class="kind ${label.kind(s)==='Rule'?'RULE':s.kind}">${label.kind(s)}</em>${s.by?`<b class="by">${h.esc(s.by)}</b>`:''}</button></li>`).join('')}</ol><small>${h.esc(label.note)}</small>${failed&&live?handover(c,list,failed,h):''}${list.filter(s=>s.note&&s.status!=='failed').map(s=>`<small>${h.esc(s.note)}</small>`).join('')}</div>`;
}
function teamLoad(cases,h){
 const open=cases.filter(c=>c.stage<4),row=(name,list)=>{const late=list.filter(c=>h.tat(c).state==='breached').length,oldest=Math.max(0,...list.map(c=>h.tat(c).inQueue));return `<tr><td>${name}</td><td>${list.length}</td><td>${list.filter(c=>h.bucket(c)==='needs').length}</td><td>${list.filter(c=>h.bucket(c)==='waiting').length}</td><td class="${late?'late':''}">${late}</td><td>${list.length?h.span(oldest):'—'}</td></tr>`;};
 const head='<thead><tr><th></th><th>Open</th><th>Need a person</th><th>Waiting</th><th>Past TAT</th><th>Longest in queue</th></tr></thead>';
 const owners=[...new Set(open.map(c=>c.owner))].sort();
 return `<div class="two-col"><div class="panel"><div class="panel-head"><h3>Load by team</h3></div><div class="table-scroll"><table class="load">${head}<tbody>${h.STAGES.slice(0,4).map((n,i)=>row(n,open.filter(c=>c.stage===i))).join('')}</tbody></table></div></div><div class="panel"><div class="panel-head"><h3>Load by person</h3></div><div class="table-scroll"><table class="load">${head}<tbody>${owners.map(o=>row(h.esc(o),open.filter(c=>c.owner===o))).join('')}</tbody></table></div></div></div>`;
}
/** One page for the whole story of a case. Reads only what the case already holds; it never creates records. */
function case360(c,h){
 const t=h.totals(c),e=h.esc,money=v=>h.money(c,v),when=x=>x?new Date(x).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'';
 const r=c.recovery,claimed=c.stage>0&&!c.closedEarly;
 const table=(title,head,rows,empty)=>`<div class="panel"><div class="panel-head"><h3>${title}</h3></div><div class="panel-body">${rows.length?`<div class="lines table-scroll"><table><thead><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:`<small>${empty}</small>`}</div></div>`;
 const summary=figures([['Program loaded',money(t.authorized)],['Claimed',claimed?money(t.claim):'Not yet'],['Credit received',money(t.credit)],['Still open',claimed?money(t.residual):'—',claimed&&t.residual?'warn':'good']]);
 const entered=i=>i===0?h.tat(c).received:(c.valueReceipts||[]).find(x=>x.stageBefore<i&&x.stageAfter>=i)?.at;
 const journey=h.STAGES.map((name,i)=>[e(name),c.closedEarly&&i>0?'Not reached':i<c.stage?'Done':i===c.stage?(c.stage===4?'Closed':'Current · '+e(h.status(c))):'Not reached',i<=c.stage?when(entered(i))||'—':'']);
 const mails=(c.messages?.length?c.messages:c.sourceEmail?[c.sourceEmail]:[]).map(m=>[when(m.at),'Received',e(m.sender||''),e(m.subject||'')]);
 const ask=c.pendingClarification;
 if(ask)mails.push([when(ask.sentAt),ask.status==='SENT'?'Sent':ask.status==='SENT_SIMULATED'?'Sent · simulated':'Prepared, not sent',e(ask.recipient||''),e(ask.subject||'Request for information')]);
 for(const f of r?.followups||[])mails.push([when(f.at),'Sent · simulated',e(f.to),'Payment reminder '+f.sequence]);
 const docs=[],approval=c.frontOffice?.approvalEvidence,load=c.frontOffice?.loadReceipt;
 if(approval?.present)docs.push(['Approval PDF',e(approval.name||''),e(approval.source||'')]);
 if(load)docs.push(['SAP agreement load',e(load.id),`${load.quantity} units · simulated`]);
 for(const d of c.debitNotes||(c.outputIssued?r?.documents:[])||[])docs.push(['Debit note',e(d.id),money(d.amount)+' · simulated']);
 for(const x of r?.credits||[])docs.push(['Vendor credit note',e(x.id),money(x.amount)+(x.matched?' · matched':' · not matched')]);
 if(r?.ap?.ack)docs.push(['AP posting',e(r.ap.ack.id),'Simulated']);
 return summary+table('Journey',['Stage','Position','Reached'],journey,'')
  +table('Emails and messages',['When','Direction','Who','Subject'],mails,c.origin==='EMAIL'||c.sourceEmail?.messageId?'No messages recorded.':'Sample case: see Case source for its program email.')
  +table('Documents',['Type','Reference','Detail'],docs,'No documents yet.')+(root.LifecycleAutopilotUI?root.LifecycleAutopilotUI.trailTable(c,h):'');
}
const API={stagePanel,stepStrip,teamLoad,tracker,case360};
if(typeof module!=='undefined'&&module.exports)module.exports=API;root.LifecycleScreens=API;
})(typeof window!=='undefined'?window:globalThis);
