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
root.LifecycleGuidedUI={picker,player,shot,highlight,follow,sheet};
})(typeof window!=='undefined'?window:globalThis);
