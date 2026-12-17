/* Autopilot on the case screen: what runs next and who does it, and, when a person is needed, the handover on the same screen. */
(function(root){
'use strict';
const AP=()=>root.LifecycleAutopilot;
const LABEL={agentretry:'Retry the agent',stepretry:'Retry the step',stepmanual:'Do it by hand',acceptchange:'Accept the change',keepcurrent:'Keep current terms',matchcredit:'Match by amount and programme',resubmit:'Contest the claim',writeoff:'Write it off',returnai:'Hand back to the autopilot',resume:'Record correction',apcompare:'Compare and validate',extractionreview:'Confirm the fields'};
const when=x=>x?new Date(x).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'';
function options(list,value,label){return list.map(k=>`<option value="${k}"${k===value?' selected':''}>${label(k)}</option>`).join('');}
function controls(c,h){
 const a=c.autopilot,steps=h.steps,M=h.model;
 return `<div class="ap-controls"><label>Vendor reply to simulate<select data-apset="vendorScenario"${c.stage>=2&&(c.recovery?.credits?.length||c.recovery?.dispute||c.recovery?.noResponse)?' disabled':''}>${options(M.VENDOR_REPLIES,a.vendorScenario,k=>h.esc(M.VENDOR_REPLY_LABELS[k]))}</select></label>`
  +`<label>Demo failure<select data-apset="failAt"><option value="">None</option>${options(AP().FAILABLE,a.failAt,k=>h.esc(steps.find(k).name+' · '+h.model.STAGES[steps.find(k).stage]))}</select></label>`
  +(a.on?`<button class="small" data-act="apstop">Pause autopilot</button>`:`<button class="small primary" data-act="apstart">Resume autopilot</button>`)+`</div>`;
}
/** The handover: the step that needs a person, what it is for, what was done before it, the evidence, and what happens after. */
function handover(c,move,h){
 const e=h.esc,list=h.steps.STEPS[c.stage]||[],i=Math.max(0,list.findIndex(s=>s.id===move.stepId)),s=list[i]||{name:'This step'};
 const trail=(c.autopilot?.trail||[]).filter(t=>t.stage===c.stage);
 const task=(c.agentWorkflow?.tasks||[]).filter(t=>(t.stage??c.stage)===c.stage).at(-1);
 const evidence=[];
 if(move.failed&&move.agent)evidence.push(`<p><strong>${e(move.agent)}</strong> ${e(move.reason)}</p>`);
 if(task?.output?.summary)evidence.push(`<p><strong>${e(h.steps.agentName(task.agentId))}</strong> ${e(task.output.summary)}</p>`);
 if(move.compare)evidence.push(`<p>Open <strong>Compare and validate</strong> to see the source and our record side by side.</p>`);
 const after=list.slice(i+1).map(x=>x.name+' ('+(x.kind==='HUMAN'?'demo policy':h.steps.OWNER[x.id]||'agent')+')');
 const head=move.failed?'failed · handed to you':move.paused?'you have control':move.waiting?'waiting for the requester':'needs your check';
 const acts=(move.actions||[]).map(([k,l])=>`<button class="small${k==='apcompare'?' primary':''}" data-act="${k}">${e(l||LABEL[k]||k)}</button>`).join('');
 return `<div class="ap-handover ${move.failed?'failed':'review'}"><strong>Step ${i+1} of ${list.length} · ${e(s.name)} · ${head}</strong>`
  +`<dl class="handover"><dt>Why it stopped</dt><dd>${e(move.reason)}</dd>`
  +`<dt>What this step does</dt><dd>${e(AP().PURPOSE[s.id]||s.name)}</dd>`
  +`<dt>Done so far</dt><dd>${trail.length?trail.map(t=>`<p><strong>${e(t.title)}</strong> · ${e(t.by)}${t.detail?': '+e(t.detail):''}</p>`).join(''):'Earlier workbenches are done. Nothing on this one yet.'}</dd>`
  +(evidence.length?`<dt>Evidence</dt><dd>${evidence.join('')}</dd>`:'')
  +`<dt>After you</dt><dd>${after.length?e(after.join(' → '))+'. The autopilot carries on by itself.':'The case moves to the next workbench by itself.'}</dd></dl>`
  +(acts?`<div class="ap-actions">${acts}</div>`:'')+`</div>`;
}
function panel(c,h){
 if(!AP()||c.operational)return '';
 if(!c.autopilot)return c.stage<4?`<div class="ap-bar off"><div><strong>Autopilot</strong><small>Agents run every step to AP close. A person is asked only when an agent fails or is unsure.</small></div><button class="primary" data-act="apstart">Run on autopilot</button></div>`:'';
 const move=AP().nextMove(c),e=h.esc,a=c.autopilot;
 const state=move.kind==='DONE'?['done','Finished: every step done and the case is closed.']:move.kind==='OFF'?['off','Paused. Steps wait for a person until you resume.']:move.kind==='STOP'?[move.failed?'failed':'review',move.paused?'Paused while you have control.':'Waiting for you on '+(h.steps.find(move.stepId)?.name||'this step')+'.']
  :['run','Next: '+(move.title||h.steps.find(move.stepId)?.name||move.id)+' · '+(move.kind==='FAIL'?h.steps.OWNER[move.stepId]:move.by)+(move.kind==='AGENT'?' (agent working)':'')];
 const done=(a.trail||[]).length;
 return `<div class="ap-bar ${state[0]}"><div><strong>Autopilot · demo policy ${e(a.policy||AP().POLICY)}</strong><small>${e(state[1])} ${done} step${done===1?'':'s'} recorded. Simulated vendor reply: ${e(h.model.VENDOR_REPLY_LABELS[a.vendorScenario]||a.vendorScenario)}.</small></div>${c.stage<4?controls(c,h):''}</div>`
  +(move.kind==='STOP'?handover(c,move,h):'');
}
/** The step list on autopilot: who did each step and what it produced. */
function stepItems(c,stage,h){
 const v=AP().view(c,stage),MARK={done:'✓',current:'●',waiting:'…',failed:'✕',pending:'○'};
 return {list:v,html:`<ol class="ap-steps">${v.map((s,i)=>`<li class="${s.status}"><i>${MARK[s.status]}</i><span>${i+1}. ${h.esc(s.name)}</span><b class="by">${h.esc(s.by)}</b>${s.note?`<small>${h.esc(s.note)}</small>`:''}</li>`).join('')}</ol>`};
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
const API={panel,stepItems,compare,trailTable,notify,LABEL};
if(typeof module!=='undefined'&&module.exports)module.exports=API;root.LifecycleAutopilotUI=API;
})(typeof window!=='undefined'?window:globalThis);
