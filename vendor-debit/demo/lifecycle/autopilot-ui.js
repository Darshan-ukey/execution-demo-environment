/* Autopilot on the case screen: what runs next and who does it, and, when a person is needed, the handover on the same screen. */
(function(root){
'use strict';
const AP=()=>root.LifecycleAutopilot;
const LABEL={agentretry:'Retry the agent',stepretry:'Retry the step',stepmanual:'Do it by hand',acceptchange:'Accept the change',keepcurrent:'Keep current terms',matchcredit:'Match by amount and programme',resubmit:'Contest the claim',writeoff:'Write it off',returnai:'Hand back to the autopilot',resume:'Record correction',apcompare:'Compare and validate',extractionreview:'Confirm the fields'};
const when=x=>x?new Date(x).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'';
function options(list,value,label){return list.map(k=>`<option value="${k}"${k===value?' selected':''}>${label(k)}</option>`).join('');}
// The vendor's reply is the vendor's own action: it comes after the debit note is emailed, at Collection.
const replied=c=>c.stage>=2&&!!(c.recovery?.credits?.length||c.recovery?.dispute||c.recovery?.noResponse);
function vendorLine(c,h){const a=c.autopilot,l=h.model.VENDOR_REPLY_LABELS[a.vendorScenario]||a.vendorScenario;return c.stage<1?'':replied(c)?' Vendor replied: '+l+'.':' Vendor reply to simulate at Collection: '+l+'.';}
function controls(c,h){
 const a=c.autopilot,steps=h.steps,M=h.model;
 return `<div class="ap-controls"><label>How it runs<select data-apset="stepMode"><option value="auto"${a.stepMode?'':' selected'}>Autopilot</option><option value="step"${a.stepMode?' selected':''}>Step by step</option></select></label>`
  +(c.stage>=1?`<label>Vendor's reply at Collection (simulated)<select data-apset="vendorScenario"${replied(c)?' disabled':''}>${options(M.VENDOR_REPLIES,a.vendorScenario,k=>h.esc(M.VENDOR_REPLY_LABELS[k]))}</select></label>`:'')
  +`<label>Demo failure<select data-apset="failAt"><option value="">None</option>${options(AP().FAILABLE,a.failAt,k=>h.esc(steps.find(k).name+' · '+h.model.STAGES[steps.find(k).stage]))}</select></label>`
  +(a.stepMode?'':`<label>Pace<select data-appace="1">${[[3,'Fast · about 3 s a step'],[8,'Presenter · about 8 s a step'],[15,'Slow · about 15 s a step']].map(([v,l])=>`<option value="${v}"${(h.pace||8)===v?' selected':''}>${l}</option>`).join('')}</select></label>`)
  +(a.on?`<button class="small" data-act="apstop">Pause autopilot</button>`:`<button class="small primary" data-act="apstart">Resume autopilot</button>`)+`</div>`;
}
/** The handover: the step that needs a person, what it is for, what was done before it, the evidence, and what happens after. */
function handover(c,move,h){
 const e=h.esc,list=h.steps.STEPS[c.stage]||[],i=Math.max(0,list.findIndex(s=>s.id===move.stepId)),s=list[i]||{name:'This step'};
 const trail=(c.autopilot?.trail||[]).filter(t=>t.stage===c.stage);
 const task=(c.agentWorkflow?.tasks||[]).filter(t=>(t.stage??c.stage)===c.stage).at(-1);
 const evidence=[];
 
 if(task?.output?.summary)evidence.push(`<p><strong>${e(h.steps.agentName(task.agentId))}</strong> ${e(task.output.summary)}</p>`);
 if(move.compare)evidence.push(`<p>Open <strong>Compare and validate</strong> to see the source and our record side by side.</p>`);
 const after=list.slice(i+1).map(x=>x.name+' ('+(x.kind==='HUMAN'?'demo policy':h.steps.OWNER[x.id]||'agent')+')');
 const head=move.failed?'failed · handed to you':move.paused?'you have control':move.waiting?'waiting for the requester':'needs your check';
 const acts=(move.actions||[]).map(([k,l])=>`<button class="small${k==='apcompare'?' primary':''}" data-act="${k}">${e(l||LABEL[k]||k)}</button>`).join('');
 return `<div class="ap-handover ${move.failed?'failed':'review'}"><strong>Step ${i+1} of ${list.length} · ${e(s.name)} · ${head}</strong>`
  +`<dl class="handover"><dt>Why it stopped</dt><dd>${e(move.reason)}</dd>`
  +(move.failed&&move.asked?`<dt>What the agent was asked to check</dt><dd>${e(move.asked)}${move.ran?` <small>Ran on ${e(move.ran)}.</small>`:''}</dd>`:`<dt>What this step does</dt><dd>${e(AP().PURPOSE[s.id]||s.name)}</dd>`)
  +(move.failed&&move.fix?`<dt>How to fix it</dt><dd>${e(move.fix)}</dd>`:'')
  +(move.failed&&move.byHand?`<dt>To do it by hand</dt><dd>${e(move.byHand)}</dd>`:'')
  +`<dt>Done so far</dt><dd>${trail.length?trail.map(t=>`<p><strong>${e(t.title)}</strong> · ${e(t.by)}${t.detail?': '+e(t.detail):''}</p>`).join(''):'Earlier workbenches are done. Nothing on this one yet.'}</dd>`
  +(evidence.length?`<dt>Evidence</dt><dd>${evidence.join('')}</dd>`:'')
  +`<dt>After you</dt><dd>${after.length?e(after.join(' → '))+'. The autopilot carries on by itself.':'The case moves to the next workbench by itself.'}</dd></dl>`
  +(acts?`<div class="ap-actions">${acts}</div>`:'')+`</div>`;
}
/** What one press of Run next step did: the step, who did it, what it was asked to check and what it produced, or why it failed. */
function describe(before,after,did,steps){
 const known=new Set((before?.agentWorkflow?.tasks||[]).map(t=>t.taskId+':'+t.status)),at=new Date().toISOString();
 const task=(after?.agentWorkflow?.tasks||[]).filter(t=>!known.has(t.taskId+':'+t.status)&&t.status!=='RUNNING').at(-1);
 if(task){const x=steps.explain(task),s=steps.find(steps.TASK_STEP[task.stepId]),ok=!['FAILED','STALE'].includes(task.status);
  return {at,ok,stepId:s?.id||'',stage:s?.stage,step:s?.name||task.stepId,by:steps.agentName(task.agentId),ran:x.ran||'',asked:x.asked,status:ok?(task.status==='COMPLETED'?'done':task.status.replace(/_/g,' ').toLowerCase()):'failed',summary:ok?task.output?.summary||'':x.why,findings:ok?(task.output?.findings||[]):[],next:ok?(task.output?.nextActions||[]):[],fix:ok?'':x.fix,byHand:ok?'':x.byHand};}
 if(did&&did.kind!=='AGENT_RUN'){const t=(after?.autopilot?.trail||[]).at(-1),s=steps.find(did.stepId),by=t?.by||did.by||'';
  return {at,ok:!(did.kind==='FAIL'),stepId:did.stepId||'',stage:s?.stage,step:s?.name||did.title||did.id,by,ran:s?.kind==='RULE'?'Rules (no AI call)':s?.kind==='SYSTEM'?'Connector':s?.kind==='HUMAN'?'Demo policy':/agent/i.test(by)?'Recorded by the demo (no AI call)':'',status:did.kind==='FAIL'?'failed':'done',summary:[t?.title&&t.title!==s?.name?t.title:'',t?.detail||''].filter(Boolean).join('. ')||did.title||'',findings:[],next:[]};}
 if(did?.kind==='AGENT_RUN')return {at,ok:false,stepId:did.stepId||'',stage:steps.find(did.stepId)?.stage,step:steps.find(did.stepId)?.name||did.id,by:did.by||'',ran:'',status:'not run',summary:did.note?steps.reasonText(did.note):'The agent did not start.',findings:[],next:[]};
 return null;
}
function lastRun(r,h){
 if(!r)return '';const e=h.esc,list=x=>`<ul>${x.map(v=>`<li>${e(v)}</li>`).join('')}</ul>`;
 return `<div class="ap-handover ${r.ok?'review':'failed'} ap-last"><strong>What just happened · ${e(r.step)} · ${e(r.status)}</strong><dl class="handover">`
  +`<dt>Done by</dt><dd>${e(r.by||'—')}${r.ran?` <small>${e(r.ran)}</small>`:''}</dd>`
  +(r.asked?`<dt>What it was asked to check</dt><dd>${e(r.asked)}</dd>`:'')
  +`<dt>${r.ok?'What it produced':'Why'}</dt><dd>${e(r.summary||'—')}</dd>`
  +(r.findings?.length?`<dt>What it found</dt><dd>${list(r.findings)}</dd>`:'')
  +(r.next?.length?`<dt>What it suggests next</dt><dd>${list(r.next)}</dd>`:'')
  +(r.fix?`<dt>How to fix it</dt><dd>${e(r.fix)}</dd>`:'')
  +(r.byHand?`<dt>To do it by hand</dt><dd>${e(r.byHand)}</dd>`:'')
  +`</dl></div>`;
}
// "What just happened" belongs to the case's latest step only. A result kept from an earlier press (say Front Office
// step 2, before the case went on autopilot) is not shown against a later step of another workbench.
function current(c,move,r){
 if(!r.stepId)return false;
 const last=(c.autopilot?.trail||[]).at(-1);
 if(r.ok===false)return move.stepId===r.stepId&&c.stage===r.stage;
 return !!last&&last.stepId===r.stepId&&last.stage===r.stage;
}
/** Between Front Office and Back Office: the simulated commercial activity, shown plainly before Start Back Office. */
/** The summary that closes a workbench: every step ticked, then the Start button for the next one. */
function workbenchDone(c,move,h){const S=root.LifecycleSteps,P=root.LifecycleAutopilot;if(!S?.STEPS||!P?.view)return '';
 const stage=S.STEPS.findIndex(l=>l.some(s=>s.id===move.stepId)),prev=move.to==='Closed'?stage:stage-1;if(prev<0)return '';
 const list=P.view({...c,pastView:prev<c.stage||c.pastView},prev).filter(s=>prev<c.stage||s.id!==move.stepId),done=list.filter(s=>s.status==='done').length;
 return `<section class="ap-complete"><strong>✓ ${h.esc(move.from)} complete</strong><span>${done} of ${list.length} steps done${done===list.length?'':' (the rest were skipped)'}. Nothing moves on until you press ${h.esc(move.button)}.</span></section>`;}
function commercialActivity(c,move,h){
 if(move.before!=='sales'||c.operational)return '';const e=h.esc;let claim='';try{claim=h.money(c,h.totals(c).claim);}catch{}
 return `<div class="ap-activity" role="status"><div class="eyebrow">Commercial activity simulated</div><strong>${e(String(c.sold))} units sold under ${e(c.program)}${claim?', '+e(claim)+' claimable':''}</strong>`
  +`<dl><div><dt>Programme</dt><dd>${e(c.program)}</dd></div><div><dt>Units sold</dt><dd>${e(String(c.sold))} of ${e(String(c.approved))} approved</dd></div><div><dt>Invoice</dt><dd>${e(c.invoice||'—')}</dd></div>${claim?`<div><dt>Claimable</dt><dd>${e(claim)}</dd></div>`:''}</dl>`
  +`<small>Resellers sold under the programme after it was loaded in SAP. Back Office step 1 pulls these sales to build the claim.</small></div>`;
}
function panel(c,h){
 if(!AP()||c.operational)return '';
 if(!c.autopilot)return c.stage<4?`<div class="ap-bar off"><div><strong>Autopilot</strong><small>Agents run every step to AP close. A person is asked only when an agent fails or is unsure. Step by step runs one step each time you press Run next step and shows what it did.</small></div><div class="ap-controls"><button class="primary" data-act="apstart">Run on autopilot</button><button data-act="apstartstep">Run step by step</button></div></div>`:'';
 const move=AP().nextMove(c),e=h.esc,a=c.autopilot,stepper=a.on&&a.stepMode&&c.stage<4&&['ACT','AGENT','FAIL'].includes(move.kind);
 const state=move.kind==='DONE'?['done','Finished: every step done and the case is closed.']:move.kind==='OFF'?['off','Paused. Steps wait for a person until you resume.']:move.kind==='HANDOVER'?['review',move.from+' is done. Press '+move.button+' below when you are ready to go on.']:move.kind==='STOP'?[move.failed?'failed':'review',move.paused?'Paused while you have control.':'Waiting for you on '+(h.steps.find(move.stepId)?.name||'this step')+'.']
  :['run',(move.retry?'The AI service was busy or slow. Retrying once: ':'Next: ')+(move.title||h.steps.find(move.stepId)?.name||move.id)+' · '+(move.kind==='FAIL'?h.steps.OWNER[move.stepId]:move.by)+(a.stepMode?'. Press Run next step.':(move.kind==='AGENT'?' (agent working)':'')+'. Each result stays on screen about '+(h.pace||8)+' s.')];
 const done=(a.trail||[]).length;
 return `<div class="ap-bar ${state[0]}"><div><strong>${a.stepMode?'Step by step':'Autopilot'} · demo policy ${e(a.policy||AP().POLICY)}</strong><small>${e(state[1])} ${done} step${done===1?'':'s'} recorded.${e(vendorLine(c,h))}</small></div>${c.stage<4?controls(c,h):''}</div>`
  +(stepper?`<div class="ap-stepper"><button class="primary" data-act="apnext">Run next step</button><small>Runs ${e(h.steps.find(move.stepId)?.name||move.title||'the next step')} only, then shows what it checked and produced.</small></div>`:'')
  +((r=>r&&current(c,move,r)&&(r.ok!==false||move.failed)?lastRun(r,h):'')(h.lastStep?.(c.id)))
  +(move.kind==='HANDOVER'?workbenchDone(c,move,h)+commercialActivity(c,move,h)+`<div class="ap-stepper ap-start"><button class="primary" data-act="aphandover">${e(move.button)}</button><small>${e(move.title+'. '+move.reason)}</small></div>`:'')
  +(move.kind==='STOP'&&move.paused&&held(c)?.kind==='HANDOVER'?`<div class="ap-stepper ap-start"><button class="primary" data-act="aphandover">${e(held(c).button)}</button><small>${e(held(c).from+' is done. Start '+held(c).to+' and do its steps by hand, or hand the case back to the autopilot.')}</small></div>`:'')
  +(move.kind==='STOP'?handover(c,move,h):'');
}
// What the autopilot would do if the person handed the case back: a workbench pause shows its Start button while held too.
function held(c){if(c.control!=='HUMAN')return null;const ctl=c.control;try{c.control='AI';return AP().nextMove(c);}finally{c.control=ctl;}}
/** The step list on autopilot: who did each step and what it produced. */
function stepItems(c,stage,h){
 const v=AP().view(c,stage),MARK={done:'✓',current:'●',waiting:'…',failed:'✕',pending:'○'};
 const pick=h.picked||'',run=h.running?.(),busy=s=>run&&run.caseId===c.id&&run.stepId===s.id&&s.status!=='done';
 return {list:v,html:`<ol class="ap-steps">${v.map((s,i)=>`<li class="${busy(s)?'running':s.status}${pick===s.id?' picked':''}"><button class="step-tile" data-stepout="${h.esc(s.id)}" title="Show what this step did"><i>${busy(s)?'<span class="spin" aria-label="Running"></span>':MARK[s.status]}</i><span>${i+1}. ${h.esc(s.name)}</span><b class="by">${h.esc(s.by)}</b>${busy(s)?`<small>Working… <span data-elapsed="${run.at}">${Math.max(0,Math.round((Date.now()-run.at)/1000))} s</span></small>`:s.note?`<small>${h.esc(s.note)}</small>`:''}</button></li>`).join('')}</ol>`};
}
/** Dual screen: the source on the left, our record on the right, for a person to validate. */
function compare(c,move,h){
 const e=h.esc,money=v=>h.money(c,v),r=c.recovery||{},col=(title,body)=>`<section><h3>${title}</h3>${body}</section>`;
 const rows=list=>`<table><tbody>${list.map(([k,v])=>`<tr><td>${e(k)}</td><td><strong>${v}</strong></td></tr>`).join('')}</tbody></table>`;
 const ours=rows([['Programme',e(c.program)],['Vendor',e(c.vendor+' · '+c.vendorCode)],['Units sold (SAP)',String(c.sold)],['Claim',money(h.totals(c).claim)],...(c.debitNotes||r.documents||[]).map(d=>['Debit note '+d.id,money(d.amount)])]);
 let left='',right=col('Our record',ours),buttons=move.actions||[];
 if(move.compare==='credit'){const x=(r.credits||[]).find(k=>k.wrongRef&&!k.matched)||{};left=col('Vendor credit note',rows([['Credit note',e(x.id)],['Quotes debit note',`<mark>${e(x.quotedRef||'none')}</mark>`],['Programme',e(x.program||c.program)],['Units',String(x.quantity??'')],['Amount',money(x.amount||0)]])+`<p>${e(x.reason||'')}</p>`);}
 else if(move.compare==='dispute'){const d=r.dispute||{};left=col('Vendor reply',rows([['Dispute',e(d.id)],['Units disputed',String(d.disputedUnits??'')],['Amount',money(d.amount||0)]])+`<p><mark>${e(d.reason||'')}</mark></p>`+(d.findings?.recommendation?`<p><strong>Disputes agent:</strong> ${e(d.findings.recommendation)}</p>`:''));}
 else{const m=c.messages?.[0]||c.sourceEmail||{},review=Object.entries(c.frontOffice?.fieldReviews||{}).filter(([,f])=>f.status==='REVIEW');
  left=col('Email from '+e(m.sender||m.from||'the requester'),`<pre class="ap-mail">${e(m.body||h.model.programEmail(c))}</pre>`);
  right=col('Values the agents read',rows(Object.entries(h.model.foFacts(c)).map(([k,v])=>[k,review.some(([f])=>f===k)?`<mark>${e(v)}</mark>`:e(v)])));
  buttons=review.map(([k])=>['review:'+k,'Confirm '+k]);if(c.extraction?.reviewRequired)buttons.push(['extractionreview','Confirm the fields']);}
 const btn=([k,l])=>k.startsWith('review:')?`<button class="ap-decide primary" data-review-fo-field="${e(k.slice(7))}">${e(l)}</button>`:`<button class="ap-decide${k==='matchcredit'?' primary':''}" data-act="${k}">${e(l||LABEL[k]||k)}</button>`;
 return `<h2>Compare and validate · ${e(c.id)}</h2><p>${e(move.reason)}</p><div class="ap-compare">${left}${right}</div><div class="modal-actions"><button id="cancelModal">Close</button>${buttons.filter(([k])=>k!=='apcompare').map(btn).join('')}</div>`;
}
function trailTable(c,h){
 const t=c.autopilot?.trail||[];if(!t.length)return '';
 return `<div class="panel"><div class="panel-head"><h3>What happened at each step</h3><small>Autopilot trail · demo policy ${h.esc(c.autopilot.policy||'')}</small></div><div class="panel-body"><div class="lines table-scroll"><table><thead><tr><th>When</th><th>Workbench</th><th>Step</th><th>Done by</th><th>Output</th></tr></thead><tbody>${t.map(x=>`<tr><td>${when(x.at)}</td><td>${h.esc(h.model.STAGES[x.stage])}</td><td>${h.esc(x.title)}</td><td>${h.esc(x.by)}</td><td>${h.esc(x.detail)}</td></tr>`).join('')}</tbody></table></div></div></div>`;
}
/** A short pop-up for each new notice, such as the commercial simulation after a programme load. */
function notify(doc,n,c){
 let box=doc.getElementById('apNotices');if(!box){box=doc.createElement('div');box.id='apNotices';box.setAttribute('aria-live','polite');doc.body.appendChild(box);}
 const card=doc.createElement('div');card.className='ap-notice '+n.kind;
 const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 card.innerHTML=`<strong>${esc(n.title)}</strong><p>${esc(n.text)}</p><small>${esc(c.id)} · ${esc(c.vendor)}</small><div><button class="small" data-open="${esc(c.id)}">Open case</button><button class="small" data-dismiss>Dismiss</button></div>`;
 card.querySelector('[data-dismiss]').onclick=()=>card.remove();
 box.appendChild(card);while(box.children.length>4)box.firstChild.remove();
 root.setTimeout(()=>card.remove(),12000);
}
/** The step's values, on the same screen for the agent and for a person. form:true gives inputs for the editable
 *  values. Once the step is done, each value the agent checked has a green tick naming the check; values a person
 *  changed say so, with what they were before. */
function whoDid(c,stepId,steps){
 const st=steps.find(stepId)?.stage,hand=c.handDone?.[st+':'+stepId],t=(c.autopilot?.trail||[]).filter(x=>x.stepId===stepId&&x.stage===st).at(-1);
 if(hand)return {by:hand.by,hand:true};if(t)return {by:t.by,hand:/^Done by hand/.test(t.detail||'')};return null;
}
function stepValues(c,stepId,h,{form=false}={}){
 const P=AP();if(!P?.form||c.operational)return '';const e=h.esc,fields=P.form(c,stepId);if(!fields.length)return '';
 const who=form?null:whoDid(c,stepId,h.steps),cur=c.currency;
 const show=f=>f.unit===cur&&typeof f.value==='number'?h.money(c,f.value):e(f.value)+(f.unit&&f.unit!==cur&&f.value!=='—'?' '+e(f.unit):'');
 const tick=f=>{if(!f.check)return '';
  if(form)return `<span class="vmark pending" title="${e('The agent checks this here: '+f.check+'. It passes with this value.')}">✓</span>`;
  if(!who)return '';return who.hand?`<span class="vmark hand" title="${e('Confirmed by '+who.by+' by hand ('+f.check+')')}">✓</span>`:`<span class="vmark" title="${e('Checked by '+who.by+': '+f.check)}">✓</span>`;};
 const edited=f=>f.edited?`<span class="vedited" title="${e('Was '+f.edited.from+', changed by '+f.edited.by)}">edited by ${e(f.edited.by)}</span>`:'';
 const input=f=>{const v=f.value==='—'?'':f.value;
  if(f.edit==='select')return `<select data-vfield="${e(f.key)}">${(f.options||[]).map(([k,l])=>`<option value="${e(k)}"${k===f.value?' selected':''}>${e(l)}</option>`).join('')}</select>`;
  if(f.edit==='textarea')return `<textarea data-vfield="${e(f.key)}" rows="8">${e(v)}</textarea>`;
  return `<input data-vfield="${e(f.key)}" type="${f.edit==='number'?'number':'text'}"${f.edit==='number'?' step="any" min="0"':''} value="${e(v)}">${f.unit?' <small>'+e(f.unit)+'</small>':''}`;};
 const rows=fields.map(f=>`<tr><td>${e(f.label)}${f.quote?`<br><small>Email says: “${e(f.quote)}”</small>`:''}</td><td>${form&&f.edit?input(f):`<strong>${show(f)}</strong>`} ${tick(f)} ${edited(f)}</td></tr>`).join('');
 const note=form?'Change a value if it is wrong, then mark the step complete. A tick is a check the agent runs here.':who?(who.hand?'Done by '+who.by+' by hand.':'Done by '+who.by+'. Ticks show what it checked; hover for the check.'):'';
 return `<div class="step-values"><table><tbody>${rows}</tbody></table>${note?`<small>${e(note)}</small>`:''}</div>`;
}
const API={stepValues,whoDid,current,panel,stepItems,compare,trailTable,notify,describe,lastRun,LABEL};
if(typeof module!=='undefined'&&module.exports)module.exports=API;root.LifecycleAutopilotUI=API;
})(typeof window!=='undefined'?window:globalThis);
