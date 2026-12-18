(function(root){
'use strict';
// Guided scenario player: the picker, the controls and the live agent pane.
// The workbench screen itself is drawn by lifecycle.js, so it is the real screen.
const esc=x=>String(x??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const MARK={pass:'✓',flag:'!',info:'i'};
function card(s,i){return `<article class="gd-card"><small>Guided scenario ${i+1}${s.special?' · '+esc(s.kind):''}</small><h3>${esc(s.title)}</h3><p>${esc(s.story)}</p>${s.decide?'<span class="pill amber">A person validates one step</span>':'<span class="pill green">Fully automatic</span>'}<button class="primary" data-guided="run" data-gid="${s.id}">Run</button></article>`;}
function picker(G){
 const all=G.SCENARIOS.map((s,i)=>[s,i]),core=all.filter(([s])=>!s.special),sp=all.filter(([s])=>s.special);
 return `<div class="intro gd-intro"><div><div class="eyebrow">Guided scenario</div><h2>Watch the agents work a case from email to close</h2><p>Each run is a fixed script built from the demo master data and the DTP flows. Nothing calls an AI model or a mailbox, so it plays the same way every time. Live cases from email run separately.</p></div></div><div class="gd-cards">${core.map(([s,i])=>card(s,i)).join('')}</div>${sp.length?`<div class="gd-group"><div class="eyebrow">Special claims and settlements</div><p>Back Office routes from the claiming and collections DTP, shown on a claim sheet.</p></div><div class="gd-cards">${sp.map(([s,i])=>card(s,i)).join('')}</div>`:''}`;
}
/** Claim sheet for the special-claim scenarios: the claim, its lines, credits and approvals as they stand after each step. */
function sheet(s,WB){
 const stages=(WB||[]).slice(1);
 const fields=s.fields.map(([k,v])=>`<div class="field"><label>${esc(k)}</label><strong>${esc(v)}</strong></div>`).join('');
 const tables=s.tables.map(t=>`<section class="panel"><div class="panel-head"><strong>${esc(t.title)}</strong></div><div class="panel-body"><table><thead><tr>${t.cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr>${r.map(x=>`<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`).join('');
 const mail=s.email?`<section class="panel"><div class="panel-head"><strong>Latest email</strong><small>${esc(s.email.from)}</small></div><div class="panel-body"><p><b>${esc(s.email.subject)}</b></p><pre>${esc(s.email.body)}</pre></div></section>`:'';
 return `<div class="gd-sheet"><div class="case-bar gd-sheet-bar"><div class="case-id"><h2>${esc(s.id)} · ${esc(s.vendor)}</h2><small>${esc(s.type)} · ${esc(s.vendorCode)} · ${esc(s.country)} / ${esc(s.currency)}</small></div><span class="pill ${s.status==='Closed'?'green':'amber'}">${esc(s.status)}</span></div><div class="gd-stages">${stages.map((w,i)=>`<span class="${i+1===s.stage?'on':i+1<s.stage?'done':''}">${esc(w)}</span>`).join('')}</div><section class="panel"><div class="panel-head"><strong>${esc(s.title)}</strong></div><div class="panel-body"><div class="field-grid">${fields}</div></div></section>${tables}${mail}</div>`;
}
function bar(st){
 const d=st.data,f=d.frames[st.f],wb=d.frames.reduce((a,x)=>(a.includes(x.workbench)?a:[...a,x.workbench]),[]);
 const pct=Math.round(100*(d.frames.slice(0,st.f).reduce((n,x)=>n+x.checks.length+1,0)+st.k)/(d.checks+d.frames.length));
 return `<div class="gd-bar"><div class="gd-title"><small>Guided scenario · ${esc(d.scenario.id)} · case ${esc(d.caseId)}</small><strong>${esc(d.scenario.title)}</strong></div><div class="gd-wb">${wb.map(w=>`<span class="${w===f.workbench?'on':d.frames.findIndex(x=>x.workbench===w)<st.f?'done':''}">${esc(w)}</span>`).join('')}</div><div class="gd-controls"><button class="small" data-guided="restart" title="Restart">↺ Restart</button><button class="small" data-guided="toggle">${st.playing?'❚❚ Pause':'▶ Play'}</button><button class="small" data-guided="step" title="Show the next check">Step ›</button><button class="small ${st.speed===1?'active':''}" data-guided="speed" data-speed="1">1x</button><button class="small ${st.speed===2?'active':''}" data-guided="speed" data-speed="2">2x</button><button class="small" data-guided="exit">All scenarios</button></div><div class="gd-progress"><i style="width:${pct}%"></i></div></div>`;
}
function pane(st){
 const d=st.data,f=d.frames[st.f],shown=f.checks.slice(0,st.k),done=st.k>=f.checks.length,cur=!done?f.checks[st.k]:null,end=st.f===d.frames.length-1&&done&&(!f.handover||st.decided[st.f]);
 const working=!done?`<div class="gd-now"><div class="eyebrow">Checking now</div><strong>${esc(cur.field)}</strong><dl><dt>Value</dt><dd>${esc(cur.value)}</dd><dt>Source</dt><dd>${esc(cur.source)}</dd><dt>Rule</dt><dd>${esc(cur.rule)}</dd></dl></div>`:'';
 const rv=f.handover?.reviewer,rvName=rv?.name||'a person',pressed=(st.review||0)>=1;
 const hand=f.handover&&done&&!st.decided[st.f]?`<div class="gd-hand ${f.handover.failed?'failed':''}"><strong>${f.handover.failed?'The agent could not finish this step':'The agent is not confident enough to go on'}</strong><p>${esc(f.handover.reason)}</p>${f.handover.purpose?`<p><b>What this step does:</b> ${esc(f.handover.purpose)}</p>`:''}<p><b>Done so far:</b> steps 1 to ${st.f} are complete and stay as they are. The agents carry on after ${esc(rvName)}.</p>${rv?`<div class="gd-reviewer ${pressed?'approved':''}"><span class="avatar">${esc(rv.name.split(' ').map(w=>w[0]).join(''))}</span><div><strong>${esc(rv.name)}</strong><small>${esc(rv.role)} · ${pressed?'approved this step':'reviewing the evidence'}</small></div></div>`:''}<button class="primary ${pressed?'gd-pressed':''}" data-guided="decide">${pressed?'✓ ':''}${esc(f.handover.decision)}${pressed&&rv?' · '+esc(rv.name):''}</button></div>`:'';
 const list=shown.map(x=>`<li class="${x.result}"><i>${MARK[x.result]||'·'}</i><div><b>${esc(x.field)}</b> <span>${esc(x.value)}</span><small>${esc(x.source)} · ${esc(x.rule)}</small></div></li>`).join('');
 const past=d.frames.slice(0,st.f).map(x=>`<li class="${x.person?'person':x.handover?'flag':''}"><b>${x.n}</b> ${esc(x.title)} <small>${esc(x.agent)}</small></li>`).join('');
 return `<aside class="gd-agent"><div class="gd-head"><div class="gd-who ${done?'done':'busy'}"><span class="gd-dot"></span><div><small>Step ${f.n} of ${d.frames.length} · ${esc(f.workbench)}</small><strong>${esc(f.agent)}</strong></div><em>${f.handover&&done&&!st.decided[st.f]?(f.handover.reviewer?((st.review||0)>=1?'Approved by '+esc(f.handover.reviewer.name):esc(f.handover.reviewer.name)+' reviewing'):'Waiting for you'):done?'Done':'Working'}</em></div><h3>${esc(f.title)}</h3></div>${f.summary?`<p class="gd-sum">${esc(f.summary)}</p>`:''}<ol class="gd-checks">${list}</ol>${working}${hand}${end?`<div class="gd-end"><strong>Scenario complete.</strong> ${d.frames.length} steps, ${d.checks} checks, ${d.frames.filter(x=>x.person).length?'one step validated by a person':'no person needed'}.<div><button class="small" data-guided="restart">Replay</button> <button class="small" data-guided="exit">All scenarios</button></div></div>`:''}${past?`<details class="gd-past" open><summary>Done so far · ${st.f} step${st.f===1?'':'s'}</summary><ol>${past}</ol></details>`:''}</aside>`;
}
function player(st,screenHtml){return bar(st)+`<div class="gd-grid"><div class="gd-screen" inert>${screenHtml}</div>${pane(st)}</div>`;}
/** The snapshot the workbench shows: the state before the step while it is being checked, the result once it is done. */
function shot(st){const d=st.data,f=d.frames[st.f],done=st.k>=f.checks.length;return done?f.after:(d.frames[st.f-1]?.after||f.after);}
/** Point at the value being checked, if the workbench shows it. */
function highlight(container,st){
 const f=st.data.frames[st.f],cur=f.checks[st.k];if(!container||!cur)return;
 const v=String(cur.value).split(' → ')[0].trim();if(v.length<2)return;
 const hit=[...container.querySelectorAll('.field,dd,td,li,pre,p')].filter(el=>el.textContent.includes(v)).sort((a,b)=>a.textContent.length-b.textContent.length)[0];
 if(hit){hit.classList.add('gd-hit');const top=hit.offsetTop-container.clientHeight/3;container.scrollTo({top:Math.max(0,top),behavior:'smooth'});}
}
/** Keep the newest check, the handover box or the end card in view inside the agent pane. */
function follow(paneEl){if(!paneEl)return;const el=paneEl.querySelector('.gd-hand,.gd-end,.gd-now')||paneEl.querySelector('.gd-checks li:last-child');if(!el)return;const want=el.offsetTop+el.offsetHeight+16-paneEl.clientHeight;if(want>paneEl.scrollTop)paneEl.scrollTop=want;}

/* Scenario library: the 17 guided scenarios with what each shows, when it applies,
   what to look at, and the DTP step order taken from the scenario's own script. */
const NOTES={
 G01:{when:'The programme is already in the master, every approved unit sells and the vendor pays the claim in full.',work:'Nothing needs a person. Point at the master checks in Front Office and the credit match in Collections.'},
 G02:{when:'Fewer units sell than the programme approved.',work:'Back Office claim step: sold units come from SAP sales and the claim stops at the units sold.'},
 G03:{when:'The vendor settles several debit note lines with one credit note.',work:'Collections: the one credit note is matched to each debit note line.'},
 G04:{when:'The vendor pays less than the claim and gives no reason.',work:'Collections: the email agent sends a reminder for the open amount and the balance follows.'},
 G05:{when:'The vendor disputes the claimed quantity.',work:'Disputes: the agent checks SAP sales lines and contests only the open balance.'},
 G06:{when:'The programme pays a percentage of price, and the vendor disputes part of the claim.',work:'Back Office claim and Disputes: the price basis behind the amount and the contest.'},
 G07:{when:'The vendor does not answer the debit note by the due date.',work:'Collections: the reminder from the email agent, then the credit note.'},
 G08:{when:'A new cost programme where the intake agent is less than 80% sure of a field.',work:'Front Office handover: Aisha compares the reseller with the email line and confirms it, then the agents carry on.'},
 G09:{when:'The credit note quotes a debit note reference we do not have.',work:'Collections handover: Rohan checks amount, vendor and programme and confirms the match.'},
 G10:{when:'The SAP agreement load fails.',work:'Front Office handover: Aisha checks the agreement against the email and completes the load by hand.'},
 G11:{when:'The vendor rejects the whole claim.',work:'Disputes handover: Morgan contests the claim with the SAP sales evidence and the vendor credits it.'},
 G12:{when:'The vendor takes claims in its own portal.',work:'Back Office issue step: the claim goes to the portal and the debit note email still goes out.'},
 G13:{when:'One vendor credit note pays several open debit notes.',work:'Collections: payment report lines matched on invoice and VPN, then the credit split across the three claims.'},
 G14:{when:'The vendor lowers its cost price and stock on hand on the effective date is protected.',work:'Back Office: stock held times the cost drop. Collections: the first credit is short, the dispute waits for the second credit.'},
 G15:{when:'Units go back to the vendor under a return authorisation (RMA).',work:'Collections: the vendor credits fewer units, a reclaim opens and Rohan sends the proof of delivery.'},
 G16:{when:'A rebate credit arrives before any claim exists.',work:'Back Office: the credit is held on the PTR balance until the Business Manager sends the country split; country claims are then matched to it.'},
 G17:{when:'Special pricing (SPR) claims are still open at month end.',work:'Collections: the batch goes to the SPR loss account only after both the Business Manager and Vendor Rebates approve; Morgan gives the second approval.'}
};
const OUTCOME_TAG={CREDIT_NOTE:'credit',CLUBBED_CREDIT_NOTE:'clubbed',PARTIAL_CREDIT:'partial',DISPUTE:'dispute',NO_RESPONSE:'no-reply',WRONG_REFERENCE:'wrong-ref',REJECTED:'rejected'};
const GROUPS=[
 ['Clean path','The agents run the case from email to close with no person.',['G01','G02','G03','G12']],
 ['Vendor exceptions the agents handle','The vendor answers in an unusual way and the agents still close the case.',['G04','G05','G06','G07']],
 ['A person validates one step','The case stops at one step, a named person checks the evidence on the same screen, then hands back to the agents.',['G08','G09','G10','G11']],
 ['Special claims and settlements','Back Office routes from the claiming and collections DTP, shown on a claim sheet.',['G13','G14','G15','G16','G17']]
];
let SEQ=null;
function sequences(G){
 if(SEQ)return SEQ;SEQ={};
 let base=new Set();
 for(const s of G.SCENARIOS){try{const d=G.build(s.id),by=[];for(const f of d.frames){let w=by.find(x=>x[0]===f.workbench);if(!w)by.push(w=[f.workbench,[]]);w[1].push({t:f.title,person:!!f.person,hand:!!f.handover});}SEQ[s.id]={by,n:d.frames.length};if(s.id==='G01')base=new Set(d.frames.map(f=>f.title));}catch(e){SEQ[s.id]={by:[],n:0,error:e.message};}}
 for(const v of Object.values(SEQ))for(const [,l] of v.by)for(const x of l)x.diff=!base.has(x.t);
 return SEQ;
}
function libCard(G,s,i){
 const n=NOTES[s.id]||{},q=sequences(G)[s.id]||{by:[]},M=root.LifecycleModel;
 const seq=q.by.map(([w,l])=>`<li><strong>${esc(w)}</strong>: ${l.map(x=>x.hand?`<span class="lib-hand">${esc(x.t.replace(/^(Needs a person|Step failed): /,'Hand to a person: '))}</span>`:x.person?`<span class="lib-person">${esc(x.t)}</span>`:x.diff?`<b>${esc(x.t)}</b>`:esc(x.t)).join(' → ')}</li>`).join('');
 let live='';
 if(!s.special&&M?.makeCases){const c=M.makeCases().find(x=>x.id===s.base),tag=OUTCOME_TAG[s.reply];if(c&&tag)live=`<p class="lib-live"><b>Try it live:</b> Connected demo workspace → Receive an email → programme ${esc(c.program)} (${esc(c.vendor)}) → vendor outcome “${esc(tag)}”${s.failAt?` → planned failure “${esc(s.failAt)}”`:''}.</p>`;}
 return `<article class="gd-card lib-card"><small>Guided scenario ${i+1}${s.special?' · '+esc(s.kind):''}</small><h3>${esc(s.title)}</h3><p>${esc(s.story)}</p>
<dl class="lib-notes"><dt>When it applies</dt><dd>${esc(n.when||'')}</dd><dt>What to look at</dt><dd>${esc(n.work||'')}</dd></dl>
<details class="lib-seq"><summary>DTP step order · ${q.n} steps</summary><ol>${seq}</ol><small>Bold steps differ from the clean path. Amber steps are where a person takes over.</small></details>
${live}<div class="lib-foot">${s.decide?'<span class="pill amber">A person validates one step</span>':'<span class="pill green">Fully automatic</span>'}<button class="primary" data-guided="run" data-gid="${s.id}">Run guided</button></div></article>`;
}
function library(G){
 const idx=new Map(G.SCENARIOS.map((s,i)=>[s.id,i]));
 return `<div class="intro"><div><div class="eyebrow">Scenario library · ${G.SCENARIOS.length} guided scenarios</div><h2>Which scenario to show, and what to point at</h2><p>Each card says when the situation happens at Ingram, what to look at while it runs, and the order of DTP steps across Front Office, Back Office, Collections and AP. Run guided plays it on the real workbench screens with demo data, the same way every time. Nothing reaches Gmail or the database.</p></div></div>`
  +GROUPS.map(([title,blurb,ids])=>`<div class="gd-group"><div class="eyebrow">${esc(title)}</div><p>${esc(blurb)}</p></div><div class="gd-cards">${ids.filter(id=>idx.has(id)).map(id=>libCard(G,G.SCENARIOS[idx.get(id)],idx.get(id))).join('')}</div>`).join('');
}
root.LifecycleGuidedUI={picker,player,shot,highlight,follow,sheet,library};
})(typeof window!=='undefined'?window:globalThis);
