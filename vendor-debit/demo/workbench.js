"use strict";
/** Process-first MVP console. All state-changing steps are recomputed by api/workbench.js. */
(function(){
const state={cases:{},order:[],actions:{},batches:{},personas:[],selected:"S1",page:"operations",tab:"overview",case360Tab:"timeline",role:"operator",filter:{query:"",region:"ALL",status:"ALL"},eventIndex:null,agentResults:{},forecast:null,forecastBusy:false,lab:{apac:160,emea:240,residual:58},ledgerToken:null,roleLocked:false,savedRevisions:{},savedCases:{},linkedMessages:{},linkedOutputs:{},linkedPosting:{},postingVerifications:{},gmailStatus:null,demoLoaded:false,demoCommunication:null,gmailCases:[],gmailLoaded:false,historyFrom:"",historyTo:"",historyQuery:"",historyView:"active",agentQuality:null,agentQualityLoading:false,remoteCases:[],remoteWorklist:[],remoteCase:null,v4Reference:null,v4Loading:false,v4Error:null,v4Stage:"VD-01",v4Query:""};
const root=document.getElementById("app"),toast=document.getElementById("toast"),modalHost=document.getElementById("modalHost");
const LABELS={
 AWAIT_VENDOR:"Awaiting vendor",ESCALATED_HITL:"Review required",SOURCE_OR_RULE_HOLD:"Source / rule hold",
 INTAKE_HOLD:"Intake hold",DISPUTE_INVESTIGATION:"Dispute investigation",AP_HANDED_OVER:"AP handed over",
 AP_PARTIAL_HANDOVER_OPEN_BALANCE:"Partial handover",ESCALATION_REJECTED:"Review rejected",
 ESCALATION_APPROVED_REQUIRES_RESOLUTION:"Resolution required",IN_PROGRESS:"In progress"
};
const colorFor=s=>/POSTING_HUMAN_REQUIRED/.test(s)?"warning":/HANDOVER/.test(s)?"success":/ESCALAT|HOLD|REJECTED/.test(s)?"warning":/DISPUTE/.test(s)?"danger":/AWAIT/.test(s)?"wait":"muted";
const esc=x=>String(x===null||x===undefined?"":x).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const $=s=>document.querySelector(s);
const money=(minor,currency="USD")=>new Intl.NumberFormat("en-US",{style:"currency",currency:currency||"USD",minimumFractionDigits:2}).format((minor||0)/100);
function chip(s){return '<span class="status-chip '+colorFor(s)+'">'+esc(LABELS[s]||String(s).replace(/_/g," ").toLowerCase())+"</span>";}
function notice(message,error=false){toast.textContent=message;toast.className="toast visible"+(error?" error":"");if(notice.timer)clearTimeout(notice.timer);notice.timer=setTimeout(()=>toast.className="toast",4000);}
async function request(url,options){
 const response=await fetch(url,{credentials:"same-origin",cache:"no-store",...options});
 const type=response.headers.get("content-type")||"";
 if(!type.includes("application/json"))throw Error("Workspace API unavailable or protected; verify the deployed function.");
 const data=await response.json();if(!response.ok)throw Error(data.error||"Request failed");return data;
}
function ledgerHeaders(){if(!state.ledgerToken)throw Error("Connect to the shared demo ledger first.");return {"Content-Type":"application/json","x-demo-operator-token":state.ledgerToken};}
async function loadSharedCases(){
 const data=await request("/api/case-ledger?view=saved&limit=100",{headers:ledgerHeaders()});
 const entries=Array.isArray(data.items)?data.items:[],versions={},saved={};
 for(const item of entries){if(typeof item.key!=="string"||!state.cases[item.key]||state.cases[item.key].id!==item.caseId)continue;versions[item.key]=Number(item.replayRevision)||0;saved[item.key]=item;}
 state.savedCases=saved;state.savedRevisions=versions;
 for(const item of entries){
  if(!saved[item.key])continue;
  const replay=await request("/api/case-ledger?view=replay&caseId="+encodeURIComponent(item.caseId),{headers:ledgerHeaders()});
  if(replay.key!==item.key||!Array.isArray(replay.actions))throw Error("REPLAY_HISTORY_CONFLICT");
  const refreshed=await request("/api/workbench",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:item.key,actions:replay.actions})});
  state.actions[item.key]=replay.actions;state.cases[item.key]=refreshed;state.savedRevisions[item.key]=Number(replay.replayRevision);state.savedCases[item.key]=replay;
  delete state.linkedMessages[refreshed.id];delete state.linkedOutputs[refreshed.id];delete state.linkedPosting[refreshed.id];
 }
 try{
  const [list,work]=await Promise.all([request("/api/case-ledger?limit=50",{headers:ledgerHeaders()}),request("/api/case-ledger?view=worklist&limit=50",{headers:ledgerHeaders()})]);
  state.remoteCases=Array.isArray(list.cases)?list.cases:[];
  state.remoteWorklist=Array.isArray(work.tasks)?work.tasks:[];
 }catch{state.remoteCases=[];state.remoteWorklist=[];}
 return entries.length;
}
async function connectSharedLedger(){
 const token=window.prompt("Demo operator token for shared demonstration case checkpoints (kept in page memory only):");
 if(!token)return;
 state.ledgerToken=token;
 try{
  const who=await request("/api/case-ledger?view=identity",{headers:ledgerHeaders()});
  if(who.mode==="role_tokens"){
   if(!["operator","specialist","supervisor","manager","admin"].includes(who.role))throw Error("Invalid server role");
   state.role=who.role;state.roleLocked=true;
   const selector=document.getElementById("demoRole");if(selector){selector.value=who.role;selector.disabled=true;selector.title="Role enforced by the connected server credential";}
  }else state.roleLocked=false;
  const count=await loadSharedCases();state.v4Error=null;render();
  notice((state.roleLocked?"Server role "+state.role+" · ":"")+"Shared ledger connected · "+count+" saved case(s).");
 }catch(e){state.ledgerToken=null;state.roleLocked=false;state.savedCases={};state.savedRevisions={};const selector=document.getElementById("demoRole");if(selector)selector.disabled=false;throw Error("Ledger authentication or read failed: "+e.message);}
}
async function saveSharedCase(c){
 if(!state.ledgerToken||c.key==="CUSTOM")throw Error("Only seeded demonstration cases can be saved to the shared ledger.");
 const actions=state.actions[c.key]||[];
 const out=await request("/api/case-ledger",{method:"POST",headers:ledgerHeaders(),body:JSON.stringify({type:"SYNTHETIC_REPLAY",key:c.key,actions,expectedRevision:state.savedRevisions[c.key]||0})});
 state.savedRevisions[c.key]=Number(out.replayRevision);
 state.savedCases[c.key]={caseId:c.id,key:c.key,replayRevision:Number(out.replayRevision),status:c.status,synthetic:true};
 render();notice(out.idempotent?"Saved checkpoint unchanged.":"Case checkpoint persisted to shared PostgreSQL.");
}
async function restoreSharedCase(c){
 if(!state.ledgerToken||!state.savedCases[c.key])throw Error("No saved demonstration case checkpoint available.");
 const saved=await request("/api/case-ledger?view=replay&caseId="+encodeURIComponent(c.id),{headers:ledgerHeaders()});
 if(saved.key!==c.key||!Array.isArray(saved.actions))throw Error("Saved case identity mismatch; cannot restore.");
 const next=await request("/api/workbench",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:c.key,actions:saved.actions})});
 state.actions[c.key]=saved.actions;state.cases[c.key]=next;state.savedRevisions[c.key]=saved.replayRevision;
 state.savedCases[c.key]=saved;state.eventIndex=null;render();notice("Restored verified demonstration checkpoint v"+saved.replayRevision+".");
}
async function loadGmailCases(){
 try{
  const response=await request("/api/gmail-oauth/cases?limit=100");
  state.gmailCases=Array.isArray(response.cases)?response.cases:[];state.gmailLoaded=true;
 }catch(e){state.gmailLoaded=false;state.gmailCases=[];state.gmailError=e.message;}
}
function gmailCaseCards(onlyExceptions=false){
 const q=state.historyQuery.toLowerCase(),from=state.historyFrom,to=state.historyTo,view=state.historyView;
 const items=state.gmailCases.filter(c=>{
  const closed=c.status==="CLOSED";
  if((view==="active"&&closed)||(view==="history"&&!closed))return false;
  if(state.page==="disputes"&&!["IMEI_DISPUTE","RETURN"].includes(c.claimType)&&c.status!=="HITL_CORRELATION")return false;
  if(onlyExceptions&&!(/HOLD|HITL|DISPUTE|REJECT|EXCEPTION|WAIT/.test(c.executionStage||c.status||"")||Number(c.humanTasks)>0||state.remoteWorklist.some(t=>t.caseId===c.case_id)))return false;
  const date=String(c.created_at||"").slice(0,10);
  if((from&&date<from)||(to&&date>to))return false;
  return !q||[c.case_id,c.vendor,c.subject].some(s=>String(s||"").toLowerCase().includes(q));
 });
 const options=[["active","Active"],["history","History"],["all","All"]].map(([v,l])=>'<option value="'+v+'" '+(view===v?"selected":"")+'>'+l+'</option>').join("");
 const rows=items.map(c=>{
  const age=Number.isFinite(c.ageHours)?c.ageHours.toFixed(1)+"h":"Unknown";
  const stage=Number.isFinite(c.stageHours)?c.stageHours.toFixed(1)+"h":"Unknown";
  const deadline=c.dueAt?new Date(c.dueAt).toLocaleString():"Not configured";
  const remaining=Number.isFinite(c.remainingHours)?Math.abs(c.remainingHours).toFixed(1)+"h "+(c.remainingHours<0?"overdue":"remaining"):"";
  return '<article class="gmail-queue-row"><div class="gmail-queue-primary"><div><strong>'+esc(c.vendor||"Vendor not classified")+'</strong><p class="muted tiny">'+esc(c.subject||"No subject")+'</p><small class="gmail-case-id">'+esc(c.case_id)+'</small></div><div class="gmail-queue-status">'+chip(c.status)+'<small>'+esc(c.claimType||"UNKNOWN")+' · '+esc(c.humanTasks||0)+' human task(s)</small><small>Age '+esc(age)+' · SLA '+esc(c.slaStatus||"NOT_CONFIGURED")+'</small></div><button class="outline mini" data-gmail-workbench="'+esc(c.case_id)+'">Process case</button><button class="outline mini" data-remote-case="'+esc(c.case_id)+'">Case 360°</button></div></article>';
 }).join("");
 return '<section class="card wide-panel" style="margin:14px 0"><div class="panel-headline"><div><h2>Gmail-originated cases</h2><p class="muted tiny">PostgreSQL intake records; separate from seeded demonstrations.</p></div><button class="outline mini" data-action="REFRESH_GMAIL_CASES">Refresh cases</button></div>'+
 '<div class="section-actions"><label>View <select id="gmailHistoryView">'+options+'</select></label><label>From <input type="date" id="gmailHistoryFrom" value="'+esc(from)+'"></label><label>To <input type="date" id="gmailHistoryTo" value="'+esc(to)+'"></label><label>Search <input id="gmailHistoryQuery" placeholder="Case ID / vendor / subject" value="'+esc(state.historyQuery)+'"></label><button class="outline mini" data-action="FILTER_GMAIL_CASES">Apply filters</button></div>'+
 (state.gmailLoaded?(rows||'<div class="empty-state">No Gmail cases match these filters.</div>'):'<p class="muted tiny">Gmail cases unavailable'+(state.gmailError?': '+esc(state.gmailError):"")+'</p>')+'</section>';
}
function sharedIntakeCaseCards(onlyExceptions=false){
 if(!state.ledgerToken)return "";
 const gmailIds=new Set(state.gmailCases.map(c=>c.case_id));
 const scenarioIds=new Set(all().map(c=>c.id));
 const rows=state.remoteCases.filter(c=>!gmailIds.has(c.case_id)&&!scenarioIds.has(c.case_id)&&
  (!onlyExceptions||/HOLD|HITL|DISPUTE|REJECT|EXCEPTION|WAIT/.test(c.status||"")||state.remoteWorklist.some(t=>t.caseId===c.case_id))&&
  (state.historyView!=="active"||c.status!=="CLOSED")&&
  (state.historyView!=="history"||c.status==="CLOSED")&&
  (!state.historyQuery||[c.case_id,c.vendor].some(x=>String(x||"").toLowerCase().includes(state.historyQuery.toLowerCase()))));
 const content=rows.map(c=>'<article class="gmail-queue-row"><div class="gmail-queue-primary"><div><strong>'+
  esc(c.vendor||"Vendor not classified")+'</strong><p class="muted tiny">Source-linked record in shared case ledger</p>'+
  '<small class="gmail-case-id">'+esc(c.case_id)+'</small></div><div class="gmail-queue-status">'+chip(c.status||"UNKNOWN")+
  '<small>'+esc(c.message_count||0)+' indexed messages · '+esc(c.updated_at||"No updated time")+'</small></div>'+
  '<button class="outline mini" data-gmail-workbench="'+esc(c.case_id)+'">Process case</button>'+
  '<button class="outline mini" data-remote-case="'+esc(c.case_id)+'">Case 360°</button></div></article>').join("");
 return '<section class="card wide-panel shared-intake-queue" aria-label="Other persisted intake cases" style="margin:14px 0">'+
  '<div class="panel-headline"><div><h2>Other persisted intake cases</h2>'+
  '<p class="muted tiny">Shared case engine · manual, Excel and other registered sources when present. Original channel is confirmed within each case.</p>'+
  '</div></div>'+(content||'<p class="muted tiny">No other persisted cases in the selected view.</p>')+'</section>';
}
function demoCommunicationCards(onlyExceptions=false){
 const snap=state.demoCommunication;
 if(!snap?.cases?.length)return "";
 const q=state.historyQuery.toLowerCase(),from=state.historyFrom,to=state.historyTo,view=state.historyView;
 const items=snap.cases.filter(c=>{
  const closed=c.status==="CLOSED",date=String(c.closedAt||snap.loadedAt).slice(0,10);
  return !(view==="active"&&closed||view==="history"&&!closed||onlyExceptions&&c.status!=="HITL_CORRELATION"||from&&date<from||to&&date>to)&&(!q||[c.caseId,c.vendor,c.summary].some(v=>String(v||"").toLowerCase().includes(q)));
 });
 return '<section class="card wide-panel"><div class="panel-headline"><h2>Five-email demo case groups</h2><span class="counter">Synthetic · '+snap.cases.length+'</span></div>'+
 (items.map(c=>'<div class="detail-pair"><div><strong>'+esc(c.vendor)+'</strong><small>'+esc(c.caseId)+' · '+esc(c.status)+' · '+esc(c.messageCount)+' messages</small></div><button class="outline mini" data-demo-message-case="'+esc(c.caseId)+'">Open Case 360°</button></div>').join("")||'<p class="muted tiny">No matching synthetic communication cases.</p>')+'</section>';
}
function previewMessageAction(action){
 const caseId=state.remoteCase?.case_id,snap=state.demoCommunication,c=snap?.cases?.find(x=>x.caseId===caseId);
 if(!state.remoteCase?.previewScope||!c||c.status==="CLOSED")throw Error("Open a synthetic communication case.");
 let disposition,rationale;
 if(action==="review"){
  disposition=window.prompt("Disposition: REVIEW_COMPLETE or NO_CLAIM_REQUIRED","REVIEW_COMPLETE");
  if(!disposition)return;
  disposition=disposition.trim().toUpperCase();
  if(!["REVIEW_COMPLETE","NO_CLAIM_REQUIRED"].includes(disposition))throw Error("Unsupported disposition.");
 }else if(!c.closureReview)throw Error("Human review is required before closure.");
 rationale=window.prompt(action==="review"?"Explain evidence reviewed (minimum 12 characters):":"Closure rationale (minimum 12 characters):","");
 if(!rationale)return;
 if(rationale.trim().length<12)throw Error("Enter a rationale of at least 12 characters.");
 if(action==="close"&&!window.confirm("Close this demonstration case and retain its history?"))return;
 const at=new Date().toISOString();
 c.reviewerEvents=Array.isArray(c.reviewerEvents)?c.reviewerEvents:[];
 if(action==="review"){
  c.closureReview={disposition,rationale:rationale.trim(),at};
  c.reviewerEvents.push({type:"DEMO_HUMAN_REVIEWED",disposition,rationale:rationale.trim(),at});
 }else{
  c.status="CLOSED";c.closedAt=at;
  c.reviewerEvents.push({type:"DEMO_CASE_CLOSED",disposition:c.closureReview.disposition,rationale:rationale.trim(),at});
 }
 localStorage.setItem("vd-demo-communication-v1",JSON.stringify(snap));
 openDemoMessageCase(caseId);
 notice(action==="close"?"Synthetic case closed and retained in history.":"Demo human review recorded.");
}
function openDemoMessageCase(caseId){
 const snap=state.demoCommunication,c=snap?.cases?.find(x=>x.caseId===caseId);
 if(!c)throw Error("Synthetic communication case not found.");
 const events=(snap.decisions||[]).filter(x=>x.caseId===caseId).map((x,i)=>({eventId:i+1,type:"DEMO_"+x.decision,actor:"DEMO_CORRELATION_ENGINE",at:snap.loadedAt,recordedPayload:{reasons:x.reasons,score:x.score}}));
 for(const e of c.reviewerEvents||[])events.push({eventId:events.length+1,type:e.type,actor:"DEMO_HUMAN_REVIEWER",at:e.at,recordedPayload:{rationale:e.rationale,disposition:e.disposition}});
 const messages=(c.messages||[]).map((m,i)=>({message_seq:i+1,source:"SYNTHETIC_DEMO",message_id:m.id||m.messageId,subject:m.subject,summary:m.summary||m.body||"",sent_at:m.sentAt||snap.loadedAt}));
 state.remoteCase={case_id:c.caseId,vendor:c.vendor,status:c.status,previewScope:true,closureReview:c.closureReview||null,messages,twin:{events,attachments:[]},outputs:{outputs:[]}};
 state.page="case360";render();
}
function all(){return state.demoLoaded?state.order.map(k=>state.cases[k]).filter(c=>c&&c.status!=="CLOSED"):[];}
function isDisputeCase(c){return !!(c&&(Number(c.disputeCycles)>0||/DISPUTE|REJECT|PARTIAL/.test(c.status||"")||/IMEI|RETURN|PRICE/.test(c.type||"")));}
function hasException(c){return !!(c.tasks&&c.tasks.length)||(c.status==="AP_PARTIAL_HANDOVER_OPEN_BALANCE"&&c.money.openMinor>0)||["ESCALATION_REJECTED","DISPUTE_INVESTIGATION","ESCALATION_APPROVED_REQUIRES_RESOLUTION"].includes(c.status);}
function caseFiltered(c){const f=state.filter;if(state.page==="exceptions"&&!hasException(c))return false;if(state.page==="disputes"&&!isDisputeCase(c))return false;if(f.region!=="ALL"&&c.region!==f.region)return false;if(f.status!=="ALL"&&((f.status==="EXCEPTION")!==hasException(c)))return false;const q=f.query.toLowerCase();return !q||[c.id,c.vendor,c.country,c.type,c.owner].some(x=>String(x||"").toLowerCase().includes(q));}
function getCase(){if(!state.demoLoaded)return null;const selected=state.cases[state.selected];return state.page==="case360"&&selected?selected:(selected?.status!=="CLOSED"?selected:all()[0]);}
const ROLE_MENU={
 operator:["operations","disputes","case360","exceptions","outputs"],
 specialist:["disputes","operations","case360","exceptions","outputs"],
 supervisor:["command","operations","disputes","case360","exceptions","twin","outputs","agents"],
 manager:["manager","command","case360","exceptions","twin","productivity","outputs"],
 admin:["platform","case360","twin","agents","command"]
};
function roleLanding(role){return ({operator:"operations",specialist:"disputes",supervisor:"command",manager:"manager",admin:"platform"})[role]||"operations";}
function updateRoleNav(){
 // Navigation describes platform capabilities, not permission grants. Keep links
 // discoverable for every persona; server-side actions retain role authorization.
 document.querySelectorAll(".main-nav [data-nav], .main-nav a").forEach(el=>{
  el.hidden=false;
  el.removeAttribute("aria-hidden");
 });
 const mobile=document.getElementById("mobileNav");
 if(mobile)for(const option of mobile.options)option.disabled=false;
 const allowed=ROLE_MENU[state.role]||ROLE_MENU.operator;
 if(!allowed.includes(state.page)){state.page=roleLanding(state.role);state.tab="overview";}
}

function setHeading(){const names={command:"Operations command center",operations:"Debit Operations",disputes:"Dispute Resolution",case360:"Case 360°",exceptions:"Exception work",twin:"Process digital twin",outputs:"AP outputs",productivity:"Productivity lab",manager:"Manager insights",platform:"Platform health",agents:"Multi-agent directory"};$("#viewHeading").textContent=names[state.page];const mobile=document.getElementById("mobileNav");if(mobile&&[...mobile.options].some(o=>o.value===state.page))mobile.value=state.page;document.querySelectorAll("[data-nav]").forEach(el=>{el.classList.toggle("active",el.dataset.nav===state.page);el.setAttribute("aria-current",el.dataset.nav===state.page?"page":"false");});$("#sideExceptionCount").textContent=all().filter(hasException).length;}
function stats(){
 const cs=all(),open=cs.reduce((n,c)=>n+c.money.openMinor,0),exception=cs.filter(hasException).length,handed=cs.filter(c=>c.states?.ap==="HANDED_OVER").length;
 const cards=[
  {name:"Cases in demo",value:String(cs.length).padStart(2,"0"),foot:"Seven seeded scenarios + any imported case",kind:"open"},
  {name:"Open claim exposure",value:money(open),foot:"Outstanding demonstration value only",kind:"emphasis"},
  {name:"Cases needing attention",value:String(exception).padStart(2,"0"),foot:"Evidence, dispute or escalation tasks",kind:"urgent"},
  {name:"AP-ready handovers",value:String(handed).padStart(2,"0"),foot:"prepared output; no ledger clearing",kind:""}
 ];
 return '<section class="stats-grid" aria-label="Operational metrics">'+cards.map(k=>'<div class="stat-card '+k.kind+'"><small>'+esc(k.name)+'</small><strong class="money">'+esc(k.value)+'</strong><div class="stat-foot">'+esc(k.foot)+'</div></div>').join("")+"</section>";
}
function heading(title,sub,actions=""){return '<header class="section-heading"><div><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div><div class="section-actions">'+actions+"</div></header>";}
function caseRow(c){const sel=c.key===state.selected;return '<button type="button" class="case-row '+(sel?"selected":"")+'" data-case="'+esc(c.key)+'" aria-pressed="'+(sel?"true":"false")+'"><span class="case-row-top"><span class="case-row-id">'+esc(c.id)+'</span>'+chip(c.status)+'</span><span class="case-row-title">'+esc(c.vendor)+'</span><span class="case-row-meta">'+esc(c.region+" / "+c.country+"  ·  "+c.type.replace(/_/g," "))+'</span><span class="case-row-foot"><span class="case-row-value money">'+esc(money(c.money.openMinor,c.money.currency))+'</span><span class="case-row-meta">'+esc(c.owner)+'</span></span></button>';}
function sharedWorklist(){
 if(!state.ledgerToken)return "";
 const tasks=state.remoteWorklist||[];
 if(!tasks.length)return '<div class="shared-worklist"><h3>Shared assigned tasks</h3><p class="muted tiny">No persisted open task snapshots in the connected workspace.</p></div>';
 return '<div class="shared-worklist"><h3>Shared assigned tasks <span class="counter">'+tasks.length+'</span></h3><p class="muted tiny">Recorded PostgreSQL task ownership, not inferred from demonstration cases.</p>'+tasks.slice(0,20).map(t=>'<button class="shared-task-row" data-remote-case="'+esc(t.caseId||"")+'"><strong>'+esc(t.caseId||"Unknown case")+'</strong><span>'+esc((t.state||"UNSPECIFIED").replace(/_/g," "))+' · '+esc(t.owner||"Unassigned")+'</span><small>'+esc(t.taskId||"No task ID")+' · '+esc(t.agentId||"Human task")+'</small></button>').join("")+'</div>';
}
function inbox(){
 const cs=all().filter(caseFiltered),f=state.filter;
 return '<aside class="card inbox" aria-label="Case work queue"><div class="card-head"><h2>Case work queue</h2><span id="queueCount" class="counter">'+cs.length+' cases</span></div><div class="inbox-filters"><label class="searchbox"><span class="sr-only">Search cases</span><input id="caseSearch" type="search" placeholder="Search case or vendor…" value="'+esc(f.query)+'" aria-label="Search cases"></label><div class="filter-row"><select id="regionFilter" aria-label="Filter by region"><option value="ALL">All regions</option><option value="APAC" '+(f.region==="APAC"?"selected":"")+'>APAC</option><option value="EMEA" '+(f.region==="EMEA"?"selected":"")+'>EMEA</option></select><select id="workFilter" aria-label="Filter by exception"><option value="ALL">All work</option><option value="EXCEPTION" '+(f.status==="EXCEPTION"?"selected":"")+'>Needs action</option></select></div></div><div id="caseList" class="inbox-list">'+(cs.length?cs.map(caseRow).join(""):'<div class="empty-state">No cases match these filters.</div>')+'</div>'+sharedWorklist()+'</aside>';
}
function statusStory(c){
 if(c.status==="AWAIT_VENDOR")return {title:"Debit submitted. Awaiting vendor response.",body:"Source checks and debit preparation are complete. The demonstration runtime recorded routine draft debit preparation; a vendor outcome is a separate illustrative external event. Human authorization before a future mock posting remains a distinct required control.",detail:"Automated processing complete · External response pending",attention:false};
 if(c.status==="ESCALATED_HITL")return {title:"An exception needs supervisor approval.",body:"The process has paused at the defined control. Review the evidence and rule before approving or rejecting this exception; AI cannot grant approval.",detail:(c.tasks[0]?.reason||"Approval threshold or identifier conflict"),attention:true};
 if(c.status==="SOURCE_OR_RULE_HOLD")return {title:"Case held: source or policy exception.",body:"The deterministic control has blocked issuance. Resolve the specific missing evidence or agreement, then the process will automatically revalidate.",detail:c.blocker||"Unknown source / rule exception",attention:true};
 if(c.status==="DISPUTE_INVESTIGATION")return {title:"Vendor rejected the claim. Investigate.",body:"A dispute work item is open. Check the source discrepancy, record a supported correction and resubmit; ordinary investigation does not automatically create a supervisor approval.",detail:"Vendor rejection linked to case evidence",attention:true};
 if(c.status==="ESCALATION_APPROVED_REQUIRES_RESOLUTION")return {title:"Escalation approved; dispute still unresolved.",body:"Supervisor authorization allows corrective investigation. It does not mean the vendor accepted the debit or that AP settled the amount.",detail:"Select a supported evidence correction",attention:true};
 if(c.status==="ESCALATION_REJECTED")return {title:"Escalation rejected. Case remains held.",body:"The reviewer rejected the exception. Do not issue or resubmit a debit without an approved control disposition.",detail:c.reviewRationale||"Approval not granted",attention:true};
 if(c.status==="AP_PARTIAL_HANDOVER_OPEN_BALANCE")return {title:"Partial acceptance sent to AP-ready handover.",body:"Only the accepted portion is recorded as accepted. The remaining exposure is still open and financial settlement remains unconfirmed.",detail:"Operational handover complete · Residual value open",attention:false};
 if(c.status==="AP_HANDED_OVER")return {title:"Operational handover complete.",body:"Vendor acceptance and AP handover preview are recorded. The downstream AP team would consume the evidence package; settlement is not part of this demo.",detail:"AP package prepared · Not posted",attention:false};
 if(c.status==="INTAKE_HOLD")return {title:"Intake validation stopped this record.",body:"The source set is incomplete or invalid. Upload a corrected JSON or Excel record to continue.",detail:c.details||"Intake blocked",attention:true};
 return {title:"Case progressing through validation.",body:"The deterministic engine is assessing the scenario transaction.",detail:"Under validation",attention:false};
}
function stageRail(c,large=false){
 return '<div class="flow-rail '+(large?"large-process":"")+'">'+c.stages.map((s,i)=>{
  const blocked=!!c.blocker&&s.status==="ACTIVE",cls=s.status.toLowerCase().replace(/_/g,"-")+(blocked?" blocked":"");
  return '<div class="flow-step '+cls+'" aria-label="'+esc(s.name+" "+s.status)+'"><span class="flow-number">'+(s.status==="DONE"?"✓":i+1)+'</span><strong>'+esc(s.name)+'</strong><small>'+esc(s.note)+'</small></div>';
 }).join("")+"</div>";
}
function branch(c){
 const dispute=c.disputeCycles>0,partial=c.status==="AP_PARTIAL_HANDOVER_OPEN_BALANCE";
 return '<div class="flow-branch '+(dispute?"active":"")+'"><span><b>'+ (dispute?"↳ Exception branch active":"↳ Exception branch idle")+'</b> &nbsp; '+esc(dispute?c.disputeCycles+" vendor rejection cycle(s) · review, correct, revalidate, resubmit":partial?"Partial response: residual exposure remains open":"Routine path does not require a dispute or manual approval")+'</span><span>'+esc(c.hasHumanTask?"HITL REQUIRED":"NO APPROVAL TASK")+'</span></div>';
}
function flow(c){return '<section class="flow-area" aria-label="Executed vendor debit process"><div class="flow-head"><h3>Case execution flow</h3><small>Derived from the recorded state transitions</small></div>'+stageRail(c)+branch(c)+'</section>';}
function actionButton(label,code,variant="outline",extra=""){return '<button type="button" class="'+variant+' mini" data-action="'+code+'" '+extra+'>'+esc(label)+'</button>';}
function actionControls(c){
 let buttons=[];const allowed=c.availableActions||[];
 if(c.status==="AWAIT_VENDOR")buttons=[actionButton("Record vendor acceptance","ACCEPT","primary"),actionButton("Record vendor rejection","REJECT","outline"),actionButton("Partial acceptance","PARTIAL","outline")];
 else if(c.status==="ESCALATED_HITL"){
  const disabled=state.role!=="supervisor"?'disabled title="Switch to Supervisor persona to review"':"";
  buttons=[actionButton("Approve exception","SUP_APPROVE","primary",disabled),actionButton("Reject exception","SUP_REJECT","danger-btn",disabled)];
 }
 else if(["SOURCE_OR_RULE_HOLD","DISPUTE_INVESTIGATION","ESCALATION_APPROVED_REQUIRES_RESOLUTION"].includes(c.status)){
  if(allowed.includes("RECONCILE_IMEI"))buttons.push(actionButton("Reconcile IMEI source","RECONCILE_IMEI","primary"));
  if(allowed.includes("ADD_CONFIRMATION"))buttons.push(actionButton("Add vendor confirmation","ADD_CONFIRMATION",buttons.length?"outline":"primary"));
  if(allowed.includes("FIX_AGREEMENT"))buttons.push(actionButton("Correct agreement mapping","FIX_AGREEMENT",buttons.length?"outline":"primary"));
 }
 else if(c.apPacket)buttons=[actionButton("Export AP-ready package","EXPORT_AP","primary")];
 if(!buttons.length)buttons=[actionButton("Inspect case events","SHOW_TWIN","outline")];
 return '<div class="action-group">'+buttons.join("")+"</div>";
}
function fact(label,value){return '<div class="detail-pair"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';}
function contextPanel(c){
 let suggested=c.advisory||[],p=suggested[0],prior=state.agentResults[c.key];
 let agent='';
 if(p)agent='<div class="model-card"><div class="micro">Suggested agent · Read-only</div><strong>'+esc(p.persona)+'</strong><p>'+esc(p.deliverable)+'</p>'+actionButton("Request agent analysis","AGENT","outline")+'</div>';
 else if(c.status==="AWAIT_VENDOR")agent='<div class="model-card"><div class="micro">On-demand only</div><strong>Vendor Correspondence Drafting Agent</strong><p>No LLM is required to process the routine debit. Generate an unsent follow-up draft only if needed.</p>'+actionButton("Draft vendor follow-up","AGENT","outline")+'</div>';
 else agent='<div class="inline-agents">No AI agent is scheduled for this routine or completed case.</div>';
 if(prior){agent+='<div class="model-card"><div class="micro">'+esc(prior.mode||"AGENT RESPONSE")+'</div><strong>'+esc(prior.persona||"Advisory result")+'</strong><p>'+esc(prior.proposal?.summary||prior.reason||"No proposed action")+'</p></div>';}
 return '<aside class="context-panel"><div class="panel-kicker">CASE CONTEXT</div><h3>Governance & ownership</h3>'+fact("Current owner",c.owner)+fact("Work queue",c.queue)+fact("Agreement",c.agreement||"Not identified")+fact("Rule version",c.ruleId||"No matching rule")+fact("Source revision","R"+c.revision)+fact("Country / region",c.country+" · "+c.region)+fact("Dispute cycles",String(c.disputeCycles))+fact("External settlement","Unconfirmed")+agent+'</aside>';
}
function caseOverview(c){
 const story=statusStory(c);
 return '<div class="workspace-columns"><article class="focus-panel"><div class="panel-kicker">CURRENT EXECUTION STEP</div><h3 class="focus-title">'+esc(story.title)+'</h3><p>'+esc(story.body)+'</p><div class="focus-bar '+(story.attention?"attention":"")+'"><strong>'+esc(story.attention?"Exception detected":"Process status")+'</strong><span>'+esc(story.detail)+'</span></div>'+actionControls(c)+'<div class="flow-automated">◎ &nbsp; Nonfinancial preparation can be straight-through. Human authorization of financial posting is a mandatory MVP gate.</div></article>'+contextPanel(c)+'</div>';
}
function caseDocuments(c){
 let rows=c.documents.map(d=>{
  let val=JSON.stringify(d.fields||{}),current=d.currentFields?'<div class="tiny" style="margin-top:6px;color:#147b74">Current reviewed revision: '+esc(JSON.stringify(d.currentFields))+'</div>':"";
  const state=d.present?(d.provenance==="SYNTHETIC_CORRECTION"?"Scenario addition":"Available"):"Missing";
  return '<tr><td class="strong">'+esc(d.type)+'</td><td>'+esc(d.ref||"Required — not supplied")+'</td><td class="'+(d.present?"good":"bad")+'">'+state+'</td><td>'+esc(val.length>130?val.slice(0,127)+"…":val)+current+'</td></tr>';
 }).join("");
 let idRow=c.identifiers?'<h3 style="margin:20px 0 10px">Identifier comparison</h3><div class="table-wrap"><table class="data-table"><thead><tr><th>Vendor IMEI</th><th>Return IMEI</th><th>Device reference</th><th>Comparison</th></tr></thead><tbody><tr><td>'+esc(c.identifiers.vendorIMEI||"Missing")+'</td><td>'+esc(c.identifiers.returnIMEI||"Missing")+'</td><td>'+esc(c.identifiers.deviceIMEI||"Missing")+'</td><td class="'+(c.identifiers.vendorIMEI===c.identifiers.deviceIMEI&&c.identifiers.returnIMEI===c.identifiers.deviceIMEI?"good":"bad")+'">'+(c.identifiers.vendorIMEI===c.identifiers.deviceIMEI&&c.identifiers.returnIMEI===c.identifiers.deviceIMEI?"Matches":"Mismatch / verification required")+'</td></tr></tbody></table></div>':"";
 return '<div class="tab-content"><p class="muted" style="font-size:11px">All documents below are demonstration records, not scanned files or verified Ingram sources. Missing required evidence is shown explicitly.</p><div class="table-wrap"><table class="data-table"><thead><tr><th>Source type</th><th>Source reference</th><th>Status</th><th>Extracted fields</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+idRow+'</div>';
}
function eventRows(c){
 return c.events.slice().reverse().map((ev,i)=>'<div class="event-item"><div class="event-seq">'+ev.sequence+'</div><div><strong>'+esc(ev.type.replace(/_/g," "))+'</strong><small>'+esc(ev.actor)+(ev.reason?" · "+esc(ev.reason):"")+'</small></div><button type="button" data-event="'+(c.events.length-1-i)+'">Inspect →</button></div>').join("");
}
function inspector(c){
 const ev=c.events.length?c.events[state.eventIndex===null?c.events.length-1:Math.max(0,Math.min(state.eventIndex,c.events.length-1))]:null;
 if(!ev)return '<div class="empty-state">No execution events recorded yet.</div>';
 const labels={debit:"Debit status",vendor:"Vendor response",human:"Human approval",ap:"AP handover",settlement:"Settlement"};
 const before=ev.before||{},after=ev.after||{},keys=Object.keys(labels);
 const changes=keys.filter(k=>String(before[k]??"—")!==String(after[k]??"—"));
 const rows=changes.map(k=>'<div class="inspector-change"><span>'+esc(labels[k])+'</span><span>'+esc(String(before[k]??"Not set").replace(/_/g," "))+'</span><b aria-label="Transition">→</b><strong>'+esc(String(after[k]??"Not set").replace(/_/g," "))+'</strong></div>').join("");
 const summary=rows||'<p class="inspector-no-change">No top-level status changed at this step. Inspect the reason and evidence below for operational detail.</p>';
 const refs=ev.evidenceRefs?.length?ev.evidenceRefs.map(ref=>'<span class="inspector-ref">'+esc(ref)+'</span>').join(""):'<span>None recorded</span>';
 return '<section class="inspector" aria-label="Execution event inspector">'+
 '<div class="inspector-title">Execution event '+ev.sequence+' of '+c.events.length+'</div>'+
 '<h3>'+esc(ev.type.replace(/_/g," "))+'</h3>'+
 '<div class="inspector-change-list"><div class="inspector-change-head"><span>Field</span><span>Before</span><span></span><span>After</span></div>'+summary+'</div>'+
 '<div class="inspector-audit"><div><b>Actor</b><span>'+esc(ev.actor)+'</span></div><div><b>Case revision</b><span>'+esc(ev.revision??"Unknown")+'</span></div><div><b>Source evidence</b><div class="inspector-refs">'+refs+'</div></div>'+
 (ev.reason?'<div><b>Reason</b><span>'+esc(ev.reason)+'</span></div>':"")+'</div>'+
 '<details class="inspector-technical"><summary>Show technical before/after snapshots</summary><div class="inspector-grid"><div><div class="micro">BEFORE</div><pre>'+esc(JSON.stringify(ev.before,null,2))+'</pre></div><div><div class="micro">AFTER</div><pre>'+esc(JSON.stringify(ev.after,null,2))+'</pre></div></div></details>'+
 '</section>';
}
function caseAudit(c){return '<div class="tab-content"><div class="panel-headline"><div><h2>Recorded execution, not a scripted animation</h2><div class="muted tiny">Each event includes the actor, case revision, source references and before/after state.</div></div>'+actionButton("Open process twin","SHOW_TWIN","outline")+'</div>'+inspector(c)+'<div>'+eventRows(c)+'</div></div>';}
function caseAgentConsole(c){
 const eligible=state.personas.filter(p=>p.id!=="operations_intelligence"),prior=state.agentResults[c.key];
 return '<div class="tab-content"><div class="panel-headline"><div><h2>Case agent orchestration</h2><p class="muted tiny">On-demand investigation only · no autonomous debit issuance, approval or settlement</p></div><span class="status-chip wait">Advisory mode</span></div>'+
 '<div class="agent-console-layout"><div><label class="micro" for="agentPersonaSelect">SELECT SPECIALIST</label><select id="agentPersonaSelect" class="agent-select">'+eligible.map(p=>'<option value="'+esc(p.id)+'" '+(c.advisory?.[0]?.key===p.id?"selected":"")+'>'+esc(p.name)+'</option>').join("")+'</select><p class="muted tiny">The specialist receives demonstration case state and source references, not direct control of workflow transitions. '+(state.ledgerToken?"Shared demo operator session connected.":"Connect the shared ledger from Operations to activate the protected model gateway.")+'</p><button class="primary" data-action="RUN_SELECTED_AGENT">Request analysis</button>'+(state.ledgerToken?'<button class="outline" data-action="RUN_TRACKED_AGENT">Run tracked agent task</button><p class="muted tiny">Tracked tasks are written to the shared demonstration case journal. Failures move to human review; no financial actions occur.</p>':'')+'</div>'+
 '<div class="agent-result"><div class="micro">MOST RECENT RESULT</div>'+(prior?'<strong>'+esc(prior.persona||"Advisory response")+'</strong><p>'+esc(prior.proposal?.summary||prior.reason||"No proposal")+'</p><p class="tiny muted">Execution mode: '+esc(prior.mode||"NOT_REPORTED")+' · applied actions: 0</p><h3>Findings</h3><ul>'+((prior.proposal?.findings||[]).map(x=>'<li>'+esc(x)+'</li>').join("")||'<li>None returned</li>')+'</ul><h3>Suggested next actions</h3><ul>'+((prior.proposal?.nextActions||[]).map(x=>'<li>'+esc(x)+'</li>').join("")||'<li>None returned</li>')+'</ul>':'<p>No agent request has been made for this case. This is not an active worker trace.</p>')+'</div></div>'+
 '<div class="command-bottom-note">Source of truth: deterministic case state and event journal. Agent proposals do not change the case or create financial events.</div></div>';
}
function agentFeedbackPanel(c){
 const active=state.agentResults[c.key],defaultAgent=state.personas.find(p=>p.name===active?.persona)?.id||c.advisory?.[0]?.key||"evidence";
 return '<section class="agent-feedback-panel"><h3>Human correction feedback</h3><p class="muted tiny">Classify why a recommendation was corrected. This creates an auditable quality signal; it does not retrain or change the agent automatically.</p>'+(!state.ledgerToken?'<button class="outline mini" data-action="CONNECT_SHARED_LEDGER">Connect case ledger to record feedback</button>':'<form id="agentFeedbackForm"><label>Agent<select name="agentId">'+state.personas.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===defaultAgent?"selected":"")+'>'+esc(p.name)+'</option>').join("")+'</select></label><label>Root cause<select name="category"><option value="MODEL_ERROR">Incorrect model interpretation</option><option value="SOURCE_EVIDENCE">Incorrect or missing source evidence</option><option value="RULE_AMBIGUITY">Ambiguous / incomplete governing rule</option><option value="DISCRETIONARY_EDIT">Discretionary human edit</option></select></label><label>Evidence-based correction rationale<textarea name="reason" minlength="12" maxlength="800" required rows="3"></textarea></label><button class="primary mini" type="submit">Record quality feedback</button></form>')+'</section>';
}
async function submitAgentFeedback(form){
 const c=getCase();if(!c||!state.ledgerToken)throw Error("Connect shared ledger first.");
 if(!state.savedRevisions[c.key])await saveSharedCase(c);
 const d=new FormData(form),data={type:"AGENT_FEEDBACK",caseId:c.id,agentId:String(d.get("agentId")||""),category:String(d.get("category")||""),reason:String(d.get("reason")||"").trim(),eventKey:"FEED"+Date.now().toString(36).toUpperCase()+Math.random().toString(36).slice(2,10).toUpperCase()};
 await request("/api/case-ledger",{method:"POST",headers:ledgerHeaders(),body:JSON.stringify(data)});
 state.agentQuality=null;form.reset();notice("Human feedback recorded. Admin can review the attributed failure pattern.");
}
async function loadAgentQuality(){
 if(!state.ledgerToken||state.agentQualityLoading)return;
 state.agentQualityLoading=true;
 try{state.agentQuality=await request("/api/case-ledger?view=agent-feedback",{headers:ledgerHeaders()});}
 catch(e){state.agentQuality={error:e.message};}
 finally{state.agentQualityLoading=false;if(state.page==="platform")renderPlatform();}
}

function caseDetail(c){
 if(!c)return '<div class="card empty-state">Select a case to inspect its executed process.</div>';
 return '<section class="card detail-card" id="caseDetail"><div class="case-header"><div class="case-header-top"><div><div class="micro">'+esc(c.region+" · "+c.type.replace(/_/g," "))+'</div><div class="case-header-title"><h2>'+esc(c.vendor)+'</h2>'+chip(c.status)+'</div><p>'+esc(c.id)+' · Country '+esc(c.country)+' · '+esc(c.source)+"</p></div><div class=\"case-mini-actions\">"+(c.key==="CUSTOM"&&state.ledgerToken?'<button class="outline" data-action="REGISTER_IMPORTED_CASE">Register for common processing</button>':"" )+(c.status==="CLOSED"?"":c.closureReview?actionButton("Close reviewed case","CLOSE_DEMO_CASE","outline"):actionButton("Review case closure","REVIEW_DEMO_CASE","outline"))+(state.ledgerToken&&c.key!=="CUSTOM"?actionButton("Save checkpoint","SAVE_SHARED_CASE","outline")+(state.savedCases[c.key]?actionButton("Restore checkpoint","RESTORE_SHARED_CASE","outline"):""):"")+(state.role==="supervisor"?actionButton("Reassign","REASSIGN","outline"):"")+"</div></div><div class=\"case-summary\">"+[
 ["Total debit",money(c.money.claimMinor,c.money.currency)],["Accepted",money(c.money.acceptedMinor,c.money.currency)],["Open exposure",money(c.money.openMinor,c.money.currency)],["Case owner",c.owner]
 ].map(([a,b])=>'<div><small>'+esc(a)+'</small><strong class="money">'+esc(b)+'</strong></div>').join("")+'</div></div>'+caseHandoff(c)+flow(c)+'<div class="detail-tabs" role="tablist" aria-label="Case information">'+[
 ["overview","Workstep"],["documents","Source evidence"],["audit","Execution audit"],["agent","Agent analysis"]
 ].map(([k,label])=>'<button type="button" role="tab" aria-selected="'+(state.tab===k?"true":"false")+'" class="tab-button '+(state.tab===k?"active":"")+'" data-tab="'+k+'">'+label+'</button>').join("")+'</div>'+ (state.tab==="documents"?caseDocuments(c):state.tab==="audit"?caseAudit(c):state.tab==="agent"?caseAgentConsole(c)+agentFeedbackPanel(c):caseOverview(c))+'</section>';
}

/** Separate work towers share the existing case engine and append-only recorded scenario event projection. */
function caseHandoff(c){
 const story=statusStory(c),prior=state.agentResults[c.key],refs=(c.documents||[]).filter(d=>d.present).slice(0,3).map(d=>d.ref||d.type),events=c.events||[];
 const completed=c.states?.ap==="HANDED_OVER"||["AP_HANDED_OVER","AP_PARTIAL_HANDOVER_OPEN_BALANCE"].includes(c.status);
 const verified=events.filter(e=>/INTAKE|VALIDAT|RULE|MATCH|ISSUE_MOCK_DEBIT/.test(e.type||"")).map(e=>String(e.type).replace(/_/g," ").toLowerCase());
 const completion=prior?(prior.proposal?.summary||"Specialist proposal available in Agent analysis."):verified.length?"Recorded steps: "+[...new Set(verified)].slice(0,3).join(", ")+". No independent AI model conclusion is claimed.":"No automated check has been recorded; source review required.";
 const actionLabels={RECONCILE_IMEI:"Verify and correct identifier evidence",ADD_CONFIRMATION:"Supply verified vendor confirmation",FIX_AGREEMENT:"Correct applicable agreement mapping",SUP_APPROVE:"Review and authorize the exception",SUP_REJECT:"Reject the exception with reason",ACCEPT:"Record verified vendor acceptance",REJECT:"Record evidenced vendor rejection",PARTIAL:"Record partial vendor response"};
 const available=(c.availableActions||[]).slice(0,2).map(a=>actionLabels[a]||String(a).replace(/_/g," ").toLowerCase());
 const why=completed?"Review-only: this case has reached an AP handover state; no new human task is assigned.":c.hasHumanTask?"A controlled approval or evidence exception has been routed for human review.":story.detail;
 const next=completed?"No new decision required. Inspect case history or the AP-ready output.":c.hasHumanTask?"Review the exception evidence and record the authorized decision.":available.length?available.join("; "):c.status==="AWAIT_VENDOR"?"Record an evidenced vendor response.":"Inspect evidence and resolve the current hold.";
 const after=completed?"The case remains available for audit, follow-up and reopening; financial settlement is external and unconfirmed.":c.hasHumanTask?"The engine revalidates the decision and resumes eligible downstream work.":/DISPUTE|REJECT/.test(c.status)?"Corrected evidence is revalidated before resubmission.":"The recorded case, workflow, output and twin state update from the next valid event.";
 const questions=[["01","Why has this case come to me?",why],["02","What did the AI agents already complete?",completion],["03","What evidence supports their conclusions?",refs.length?refs.join(" · "):"No available source reference; review the evidence hold."],["04","Exactly what decision or action is required from me?",next],["05","What happens after I take that action?",after]];
 return '<section class="handoff-card" aria-label="Five-question human handoff"><div class="handoff-heading"><div><strong>Decision-ready handoff</strong><span>Five questions · Source-backed answers</span></div>'+actionButton("Open Case 360°","OPEN_CASE360","outline")+'</div><div class="handoff-grid">'+questions.map(([n,q,a])=>'<div class="handoff-answer"><small>'+n+' · '+esc(q)+'</small><p>'+esc(a)+'</p></div>').join("")+'</div></section>';
}
function lifecycleSummary(c){
 const events=c.events||[],rejections=events.filter(e=>/REJECT|OPEN_DISPUTE/.test(e.type||"")).length,approvals=events.filter(e=>/APPROV/.test(e.type||"")).length;
 const debit=events.some(e=>/ISSUE_MOCK_DEBIT/.test(e.type||""))?"draft debit event recorded":c.status==="SOURCE_OR_RULE_HOLD"?"Held before debit issuance":"Debit preparation / validation";
 const dispute=c.disputeCycles>0?c.disputeCycles+" recorded dispute cycle(s)":rejections?rejections+" rejection-related event(s)":"No recorded dispute cycle";
 return '<div class="case360-towers"><section><span class="micro">TOWER 01</span><h3>Debit Operations</h3><p>'+esc(debit)+'</p><button class="outline mini" data-action="OPEN_DEBIT">Open debit workspace</button></section><section><span class="micro">TOWER 02</span><h3>Dispute Resolution</h3><p>'+esc(dispute)+'</p><button class="outline mini" data-action="OPEN_DISPUTE">Open dispute workspace</button></section><section><span class="micro">HUMAN CONTROL</span><h3>Authorization & output</h3><p>'+esc(approvals+" approval event(s) · "+(c.apPacket?"AP packet prepared":"No AP output prepared"))+'</p><span class="status-chip warning">No live ERP settlement</span></section></div>';
}
function caseTimeline(c){
 const events=c.events||[];
 if(!events.length)return '<p class="empty-state">No recorded case events. This lifecycle is not inferred or animated.</p>';
 return '<ol class="case360-timeline">'+events.map(e=>{
  const dispute=/DISPUTE|REJECT|RECONCILE|RESUBMIT|REVIEW|ESCALAT|CORRECT/.test(e.type||"");
  const refs=(e.evidenceRefs||[]).slice(0,3).join(", ");
  return '<li><span class="case360-seq">'+esc(e.sequence)+'</span><div><div class="case360-event-title"><strong>'+esc(String(e.type||"EVENT").replace(/_/g," "))+'</strong><span class="status-chip '+(dispute?"warning":"muted")+'">'+(dispute?"Dispute / review":"Debit / control")+'</span></div><p>'+esc(e.actor||"Actor unrecorded")+' · revision '+esc(e.revision??"unknown")+(e.reason?" · "+esc(e.reason):"")+'</p>'+(refs?'<small>Evidence: '+esc(refs)+'</small>':"")+'</div></li>';
 }).join("")+'</ol>';
}

function postingReviewKey(c,status){
 return c.id+":"+String(status?.replayRevision||"NONE")+":"+String(status?.packet?.digest||"UNBOUND");
}
const POSTING_REVIEW_CHECKS=[
 ["sources","I compared original source evidence and the AI findings."],
 ["references","I checked PO / GRN / IMEI references or documented why they do not apply."],
 ["amount","I reconciled the accepted amount, currency and any residual exposure."],
 ["duplicate","I reviewed duplicate debit/posting risks for this case and reference."],
 ["policy","I verified the applicable rule, legal entity and MOCK destination."]
];
function postingReviewPanel(c){
 const d=state.linkedPosting[c.id]||{},status=d.status||"NOT_CHECKED",key=postingReviewKey(c,d),marks=state.postingVerifications[key]||{};
 const labels={NOT_CHECKED:"Awaiting review status",NOT_PERSISTED:"Save case first",NOT_ELIGIBLE:"Not ready for posting",AWAITING_HUMAN:"Human authorization required",AUTHORIZED:"Authorized, awaiting final click",MOCK_POSTED:"Mock posting confirmed"};
 const checks=[["Canonical case",c.id+" · "+c.vendor],["Accepted debit",money(c.money.acceptedMinor,c.money.currency)],["Outstanding exposure",money(c.money.openMinor,c.money.currency)],["Agreement & rule",(c.agreement||"Not supplied")+" / "+(c.ruleId||"Not identified")],["Posting destination","MOCK ERP ONLY (no external write)"]];
 const allReviewed=POSTING_REVIEW_CHECKS.every(([id])=>marks[id]===true);
 const reviewList=status==="AWAITING_HUMAN"?'<fieldset class="posting-review-gates"><legend>Reviewer verification (all five are required)</legend>'+POSTING_REVIEW_CHECKS.map(([id,label])=>'<label><input type="checkbox" data-posting-check="'+id+'" '+(marks[id]?"checked":"")+'><span>'+esc(label)+'</span></label>').join("")+'</fieldset>':"";
 const controls=!["operator","specialist","supervisor"].includes(state.role)?'<p class="muted tiny">Read-only process oversight; financial authorization requires an operational reviewer.</p>':!state.ledgerToken?'<button class="outline mini" data-action="CONNECT_SHARED_LEDGER">Connect ledger</button>':!c.apPacket?'<p class="muted tiny">AP-ready package required before any mock posting.</p>':d.loading?'<p class="muted tiny">Checking server-side posting control…</p>':d.error?'<p class="muted tiny">'+esc(d.error)+'</p><button class="outline mini" data-action="REFRESH_POSTING">Retry</button>':status==="NOT_PERSISTED"?'<button class="primary mini" data-action="SAVE_FOR_POSTING">Save prepared case</button>':status==="AWAITING_HUMAN"?'<button class="primary mini" data-action="AUTHORIZE_POSTING" '+(allReviewed?"":"disabled title=\"Complete the five verification checks\"")+'>Review & authorize</button>':status==="AUTHORIZED"?'<button class="primary mini" data-action="COMMIT_MOCK_POSTING">Confirm & mock post</button>':status==="MOCK_POSTED"?'<span class="status-chip success">MOCK POSTED · No ERP transaction</span>':'<button class="outline mini" data-action="REFRESH_POSTING">Refresh posting status</button>';
 return '<div class="posting-review"><div class="panel-headline"><div><h3>Human financial verification</h3><p class="muted tiny">Upstream preparation may be straight-through. A separate authorized human review controls the mock posting.</p></div><span class="status-chip '+(status==="MOCK_POSTED"?"success":"warning")+'">'+esc(labels[status]||status)+'</span></div><div class="posting-checklist">'+checks.map(([k,v])=>'<div><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join("")+'</div>'+(d.packet?'<p class="muted tiny">Bound to case revision '+esc(d.packet.replayRevision)+' · digest '+esc(d.packet.digest.slice(0,16))+'…</p>':'')+(d.authorization?'<p class="muted tiny">Authorized by '+esc(d.authorization.actor)+' — '+esc(d.authorization.rationale)+'</p>':'')+reviewList+'<div class="section-actions">'+controls+'</div><p class="muted tiny">Posting invalidates on material changes and duplicate confirmation is idempotent. Neither an ERP nor AP settlement is connected.</p></div>';
}
async function postingDecision(mode){
 const c=getCase();if(!c||!state.ledgerToken)throw Error("Connect shared demo ledger first.");
 if(!["operator","specialist","supervisor"].includes(state.role))throw Error("This demo role cannot authorize or submit mock postings.");
 if(!c.apPacket)throw Error("AP-ready output required.");
 if(!state.savedRevisions[c.key])await saveSharedCase(c);
 const data={type:mode==="authorize"?"AUTHORIZE_POSTING":"COMMIT_MOCK_POSTING",caseId:c.id,expectedRevision:Number(state.savedRevisions[c.key])},headers=ledgerHeaders();
 if(mode==="authorize"){
  const packetState=state.linkedPosting[c.id]||{},verified=state.postingVerifications[postingReviewKey(c,packetState)]||{};
  if(!POSTING_REVIEW_CHECKS.every(([id])=>verified[id]===true))throw Error("Complete the five posting verification checks before authorization.");
  const token=window.prompt("Authorized finance-reviewer credential (not stored):");if(!token)return;
  const reason=window.prompt("Record the evidence, amount and rule verified (minimum 12 characters):");if(!reason)return;
  headers["x-demo-finance-token"]=token;data.reason=reason;
 }else{
  if(!window.confirm("Confirm MOCK posting of "+money(c.money.acceptedMinor,c.money.currency)+"? No real ERP/payment action occurs."))return;
 }
 const response=await request("/api/case-ledger",{method:"POST",headers,body:JSON.stringify(data)});
 delete state.linkedPosting[c.id];await loadLinkedCaseData(c,"posting");delete state.linkedOutputs[c.id];
 notice(response.idempotent?"Already recorded; no duplicate transaction.":mode==="authorize"?"Human approval recorded. Confirmation remains separate.":"MOCK ERP posting confirmed in case ledger; no actual financial action.");
}


async function refreshCaseEmail(c){
 delete state.linkedOutputs[c.id];await loadLinkedCaseData(c,"outputs");
}
async function caseEmailDraft(form){
 const c=getCase();if(!c||!state.ledgerToken)throw Error("Connect case ledger first.");
 if(c.key!=="CUSTOM"&&!state.savedRevisions[c.key])await saveSharedCase(c);
 const d=new FormData(form),mailbox=String(d.get("mailbox")||"").trim(),recipient=String(d.get("recipient")||"").trim(),subject=String(d.get("subject")||"").trim(),body=String(d.get("body")||"").trim();
 if(!subject||body.length<10)throw Error("Provide subject and substantive message.");
 const approvalId="EMAIL"+Date.now().toString(36).toUpperCase()+Math.random().toString(36).slice(2,9).toUpperCase();
 await request("/api/gmail-oauth?action=prepare",{method:"POST",headers:ledgerHeaders(),body:JSON.stringify({mailbox,recipient,subject,body,caseId:c.id,approvalId})});
 await refreshCaseEmail(c);notice("Draft saved to this case for human approval; not sent.");
}
async function suggestCaseEmail(){
 const c=getCase(),field=document.querySelector('#caseEmailForm textarea[name="body"]');
 if(!c||!field)throw Error("Open the case email composer first.");
 if(field.value.trim()&&!window.confirm("Replace the existing unsaved message draft with a new suggestion?"))return;
 const caseId=c.id,status=document.getElementById("draftSuggestStatus");
 if(status)status.textContent="Requesting source-bounded correspondence suggestion…";
 const refs=(c.documents||[]).filter(d=>d.present).slice(0,4).map(d=>d.ref||d.type);
 let body="Hello,\n\nWe are reviewing vendor debit reference "+c.id+" for "+c.vendor+". Please review the relevant supporting documents and confirm any discrepancies or required corrections.\n\nPlease provide your written clarification referencing the original transaction and supporting evidence.\n\nRegards,\nVendor Debit Operations";
 let mode="Deterministic template (not an AI-generated or sent email)";
 if(state.ledgerToken){
  try{
   const input=JSON.stringify({synthetic:true,caseId:c.id,region:c.region,vendor:c.vendor,claimType:c.type,ruleId:c.ruleId,state:c.states,sourceRefs:refs,blocker:c.blocker,task:"Draft an unsent, professional vendor clarification email strictly from cited scenario evidence. Do not infer amounts, admission or acceptance."});
   const response=await request("/api/agents",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+state.ledgerToken},body:JSON.stringify({agent:"communication",input})});
   const summary=String(response?.proposal?.summary||"").trim();
   if(response.mode==="AI_PROPOSAL"&&summary.length>=40&&summary.length<=2000){body=summary;mode="AI-generated suggestion: not verified or approved";}
  }catch{mode="Deterministic template (model request unavailable)";}
 }
 if(getCase()?.id!==caseId||!document.contains(field))return;
 field.value=body;
 if(status)status.textContent=mode+". Verify case details, attachments, vendor address and content before saving.";
}
async function emailAction(mode,id){
 const c=getCase();if(!c||!state.ledgerToken)throw Error("Connect case ledger first.");
 if(mode==="connect"){window.open("/api/gmail-oauth?action=connect","_blank","noopener,noreferrer");return;}
 if(!/^[A-Za-z0-9_-]{8,100}$/.test(id||""))throw Error("Invalid draft ID.");
 if(mode==="approve"){
  const rationale=window.prompt("Human review rationale for this email (at least 8 characters):");if(!rationale)return;
  await request("/api/gmail-oauth?action=approve",{method:"POST",headers:ledgerHeaders(),body:JSON.stringify({approvalId:id,rationale})});
  await refreshCaseEmail(c);notice("Email approval recorded. No email has been sent.");
 }else if(mode==="send"){
  if(!window.confirm("Send this approved email through the connected Gmail mailbox?"))return;
  await request("/api/gmail-oauth?action=send",{method:"POST",headers:ledgerHeaders(),body:JSON.stringify({approvalId:id,approvalRationale:"Human confirmed sending the approved case email"})});
  await refreshCaseEmail(c);notice("Provider-confirmed sent email recorded on case.");
 }
}


async function loadV4Knowledge(){
 if(state.v4Reference||state.v4Loading)return;
 if(!state.ledgerToken){state.v4Error="Connect the shared case ledger to access protected V4 process knowledge.";return;}
 state.v4Loading=true;state.v4Error=null;
 try{
  const reference=await request("/api/knowledge?view=v4",{headers:ledgerHeaders()});
  if(reference.metadata?.referenceOnly!==true||reference.metadata?.notExecutable!==true||
     !Array.isArray(reference.stages)||reference.stages.length!==9||
     !Array.isArray(reference.tasks)||reference.tasks.length!==55||
     !Array.isArray(reference.rules)||reference.rules.length!==36||
     !Array.isArray(reference.exceptions)||reference.exceptions.length!==24)throw Error("V4 reference schema or counts invalid");
  const ids=new Set(reference.tasks.map(t=>t.id)),stages=new Set(reference.stages.map(st=>st.id));
  if(ids.size!==55||reference.tasks.some(t=>!stages.has(t.stage)))throw Error("V4 reference relations invalid");
  state.v4Reference=reference;
 }catch(e){state.v4Error=e.message;}
 finally{state.v4Loading=false;if(state.page==="case360"&&state.case360Tab==="knowledge")renderCase360();}
}
function v4KnowledgePanel(){
 const ref=state.v4Reference;
 if(!ref)return '<section class="v4-reference"><h3>V4 reference knowledge</h3><p class="muted tiny">'+esc(state.v4Loading?"Loading source-verified definitions…":state.v4Error?"Unavailable: "+state.v4Error:"Connect shared case ledger to inspect protected V4 source")+'</p>'+(!state.ledgerToken?'<button class="outline mini" data-action="CONNECT_SHARED_LEDGER">Connect case ledger</button>':'')+'</section>';
 const q=state.v4Query.toLowerCase().trim();
 const stages=ref.stages,all=ref.tasks,filtered=all.filter(t=>(!q&&t.stage===state.v4Stage)||(q&&[t.id,t.title,t.decision,t.rule,t.evidence,t.exception,t.stageTitle].some(v=>String(v||"").toLowerCase().includes(q))));
 const stage=stages.find(x=>x.id===state.v4Stage)||stages[0],outside=stage.id==="VD-09";
 const tasks=filtered.map(t=>'<details class="v4-task"><summary><span class="v4-task-id">'+esc(t.id)+'</span><strong>'+esc(t.title)+'</strong></summary><div class="v4-task-body"><div><b>Key decision</b><p>'+esc(t.decision||"Not supplied")+'</p></div><div><b>Governing rule (proposed)</b><p>'+esc(t.rule||"Not supplied")+'</p></div><div><b>Required evidence</b><p>'+esc(t.evidence||"Not supplied")+'</p></div><div><b>Owner / executor (proposed)</b><p>'+esc(t.actor||t.executor||"Not verified")+'</p></div><div><b>Exception / control</b><p>'+esc(t.exception||"—")+' · '+esc(t.control||"")+'</p></div><div><b>Source and confidence</b><p>'+esc((t.sources||[]).join(", "))+' · '+esc(t.confidence||"Unverified")+'</p></div></div></details>').join("");
 const rules=ref.rules.map(x=>'<div class="v4-rule"><strong>'+esc(x.id+" · "+x.name)+'</strong><p>'+esc(x.logic||"")+'</p><small>'+esc(x.failure||"")+'</small></div>').join("");
 const exceptions=ref.exceptions.map(x=>'<div class="v4-rule"><strong>'+esc(x.id+" · "+x.title)+'</strong><p>'+esc(x.trigger||"")+'</p><small>Recovery: '+esc(x.recovery||"")+'</small></div>').join("");
 return '<section class="v4-reference" aria-label="V4 process intelligence reference"><div class="v4-heading"><div><h3>V4 process intelligence — original reference</h3><p class="muted tiny">9 stages · 55 A5 work definitions · 36 rules · 24 exceptions. Copied from the owner-provided V4 knowledge object with provenance retained.</p></div><span class="status-chip wait">Proposed / not company-validated</span></div><p class="muted tiny">This library is informational. It does not override executable case rules, create tasks, authorize money movements, or assert that Ingram has validated these procedures.</p><div class="v4-toolbar"><label>Stage<select id="v4StageSelect" aria-label="Browse V4 process stage">'+stages.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===state.v4Stage?"selected":"")+'>'+esc(x.id+" · "+x.title)+'</option>').join("")+'</select></label><label>Search all 55 definitions<input id="v4Query" type="search" placeholder="Task ID, IMEI, evidence, rule…" value="'+esc(state.v4Query)+'"></label><button class="outline mini" data-action="SEARCH_V4">Find work</button></div>'+(outside?'<p class="v4-out-of-scope"><strong>AP boundary:</strong> VD-09 describes settlement and reconciliation in the V4 reference. It is a downstream handoff/knowledge topic and is NOT executable in this MVP.</p>':'')+(q?'<p class="muted tiny">'+filtered.length+' matching definitions across all stages</p>':'<p class="muted tiny">'+esc(stage.id+" · "+stage.title)+" — "+filtered.length+' work definitions</p>')+'<div class="v4-task-list">'+(tasks||'<div class="empty-state">No definitions match this search.</div>')+'</div><div class="v4-reference-collections"><details><summary>Source rules ('+ref.rules.length+')</summary><div class="v4-rule-list">'+rules+'</div></details><details><summary>Exception recovery ('+ref.exceptions.length+')</summary><div class="v4-rule-list">'+exceptions+'</div></details></div><p class="muted tiny">Source attribution: '+esc(ref.metadata.source||"V4 original")+'. APQC and SCOR references are authored crosswalks, not source-native operating instructions.</p></section>';
}

function case360Body(c){
 if(!c)return '<div class="card empty-state">Choose a case to inspect its complete lifecycle.</div>';
 const tabs=[["timeline","Lifecycle"],["evidence","Evidence"],["communication","Communications"],["outputs","Posting & outputs"],["knowledge","Rules & SOP"],["audit","Audit & replay"]];
 const communicationEvents=(c.events||[]).filter(e=>/VENDOR|EMAIL|COMMUNICAT|RESPONSE|DISPUTE/.test(e.type||""));
 let body="";
 if(state.case360Tab==="timeline")body='<section class="case360-section"><div class="panel-headline"><div><h2>Recorded end-to-end case lifecycle</h2><p class="muted tiny">Chronological events across debit, dispute, human controls and handover — not estimated or simulated animation</p></div></div>'+caseTimeline(c)+'</section>';
 else if(state.case360Tab==="evidence")body=caseDocuments(c);
 else if(state.case360Tab==="communication"){
  const linked=state.linkedMessages[c.id],messages=Array.isArray(linked?.messages)?linked.messages:[],output=state.linkedOutputs[c.id],drafts=(output?.outputs||[]).filter(x=>x.kind==="VENDOR_COMMUNICATION");
  const journal=(c.events||[]).filter(e=>/VENDOR|EMAIL|COMMUNICAT|RESPONSE|DISPUTE/.test(e.type||""));
  const incoming=messages.map(m=>'<article class="thread-message"><div><strong>'+esc(m.subject||"Untitled communication")+'</strong><span class="status-chip muted">INBOUND · '+esc(m.source||"Indexed")+'</span></div><p>'+esc(m.summary||"Source body not retained in the secure message index")+'</p><small>'+esc(m.message_id||"No message ID")+' · '+esc(m.thread_id||"No thread ID")+' · '+esc(m.sent_at||m.indexed_at||"Time not recorded")+'</small></article>').join("");
  const draftRows=drafts.map(x=>'<article class="thread-message"><div><strong>'+esc(x.subject||"Untitled outbound email")+'</strong><span class="status-chip '+(x.status==="SENT"?"success":"warning")+'">'+esc(x.status||"DRAFT")+'</span></div><div class="detail-pair"><span>To</span><strong>'+esc(x.recipient||"Unspecified")+'</strong></div><p class="email-body">'+esc(x.body||"No body stored")+'</p><small>'+esc(x.approvedBy?"Human reviewer: "+x.approvedBy:"Awaiting human approval")+(x.gmailMessageId?" · Provider ID: "+esc(x.gmailMessageId):" · Not confirmed sent")+'</small><div class="section-actions">'+(x.status==="PENDING_APPROVAL"?'<button class="primary mini" data-email-action="approve" data-email-id="'+esc(x.id)+'">Review & approve draft</button>':x.status==="APPROVED"?'<button class="primary mini" data-email-action="send" data-email-id="'+esc(x.id)+'">Send approved email</button>':"")+'</div></article>').join("");
  const status=!state.ledgerToken?'<p class="muted tiny">Connect shared case ledger to view indexed mail and human-approved drafts.</p><button class="outline mini" data-action="CONNECT_SHARED_LEDGER">Connect case ledger</button>':linked?.loading||output?.loading?'<p class="muted tiny">Loading case-linked correspondence…</p>':linked?.error||output?.error?'<p class="muted tiny">Correspondence ledger: '+esc(linked?.error||output?.error)+'</p>':'<span class="status-chip muted">'+messages.length+' inbound indexed · '+drafts.length+' outbound draft/sent</span>';
  const composer=state.ledgerToken?'<details class="email-compose"><summary>Compose vendor email in this case</summary><form id="caseEmailForm"><div class="email-fields"><label>Connected sending mailbox<input name="mailbox" type="email" required placeholder="demo-inbox@example.com" maxlength="254"></label><label>Vendor recipient<input name="recipient" type="email" required maxlength="254" placeholder="vendor@example.com"></label></div><label>Subject<input name="subject" required maxlength="300" value="Vendor debit '+esc(c.id)+' — clarification"></label><label>Draft message<textarea name="body" required minlength="10" maxlength="12000" rows="6" placeholder="Summarize evidence, discrepancies and requested vendor action."></textarea></label><div class="email-draft-controls"><button type="button" class="outline mini" data-action="SUGGEST_EMAIL">Suggest draft from correspondence agent</button><button type="submit" class="primary mini">Save draft for human approval</button></div><p id="draftSuggestStatus" class="muted tiny" role="status">No AI suggestion requested.</p><p class="muted tiny">Draft is saved on this case, not sent. Human approval and explicit provider-confirmed send are separate steps. Attachments are read-only for the current MVP.</p></form></details>':'';
  const legacy=journal.map(e=>'<div class="event-item"><strong>'+esc(e.type.replace(/_/g," "))+'</strong><span>'+esc(e.actor||"Unrecorded")+' · '+esc(e.reason||"Vendor case event")+'</span></div>').join("");
  body='<section class="case360-section"><h2>Case communication history</h2><p class="muted tiny">One chronological case record, with indexed incoming email, original drafts, approved outbound messages and vendor events.</p>'+status+composer+'<h3>Outbound correspondence</h3><div class="case-thread">'+(draftRows||'<p class="muted tiny">No outbound drafts have been recorded for this case.</p>')+'</div><h3>Incoming vendor messages</h3><div class="case-thread">'+(incoming||'<p class="muted tiny">No inbound indexed email available for this case.</p>')+'</div>'+(linked?.nextCursor!==null&&linked?.nextCursor!==undefined?'<button class="outline mini" data-action="LOAD_MORE_MESSAGES">Load more messages</button>':"")+'<h3>Recorded demonstration vendor events</h3><div class="communication-events">'+(legacy||'<p class="muted tiny">No vendor workflow events recorded.</p>')+'</div><button type="button" class="outline mini" data-email-action="connect">Connect Gmail OAuth (initial setup)</button><p class="muted tiny">Gmail setup/consent requires the supported Google OAuth flow. No send is recorded without a provider confirmation.</p></section>';
 }
 else if(state.case360Tab==="outputs"){
  const linked=state.linkedOutputs[c.id],outputs=Array.isArray(linked?.outputs)?linked.outputs:[];
  const outHtml=outputs.map(o=>'<article class="thread-message"><div><strong>'+esc(o.kind||"Output")+'</strong><span class="status-chip '+(o.status==="SENT"?"success":"wait")+'">'+esc(o.status||"UNKNOWN")+'</span></div><p>'+esc(o.subject||o.id||"Versioned case output")+'</p><small>'+esc(o.approvedBy?"Approved by "+o.approvedBy:"No recorded named approver")+' · '+esc(o.createdAt||"Timestamp not returned")+'</small></article>').join("");
  body='<section class="case360-section"><h2>Financial authorization & output position</h2><div class="case360-money">'+[["Claim",money(c.money.claimMinor,c.money.currency)],["Accepted",money(c.money.acceptedMinor,c.money.currency)],["Disputed / open",money(c.money.openMinor,c.money.currency)]].map(([a,b])=>'<div><small>'+esc(a)+'</small><strong>'+esc(b)+'</strong></div>').join("")+'</div><p><span class="status-chip wait">'+esc(c.apPacket?"AP-ready packet available":"AP output not prepared")+'</span> <span class="status-chip '+(state.linkedPosting[c.id]?.status==="MOCK_POSTED"?"success":"warning")+'">'+(state.linkedPosting[c.id]?.status==="MOCK_POSTED"?"Mock posting confirmed · no live ERP":"ERP posting not confirmed")+'</span></p><p class="muted tiny">Historical simulated debit issuance is not evidence of authorization. The mandatory human financial-posting control is a separate backend acceptance gate.</p>'+postingReviewPanel(c)+'<h3>Registered outputs and communications</h3>'+(linked?.loading?'<p class="muted tiny">Loading registered outputs…</p>':linked?.error?'<p class="muted tiny">Output register unavailable: '+esc(linked.error)+'</p>':outHtml||'<p class="muted tiny">No shared ledger outputs available for this case.</p>')+'<button class="outline" data-nav="outputs">Open AP output register</button></section>';
 }
 else if(state.case360Tab==="knowledge"){
  const rule=c.ruleContext,required=rule?.requiredEvidence||[],observed=new Set((c.documents||[]).filter(d=>d.present).map(d=>d.type));
  const docs=required.map(type=>'<div class="detail-pair"><span>'+esc(type)+'</span><strong>'+esc(observed.has(type)?"Available in case":"Missing / not verified")+'</strong></div>').join("");
  const steps=(c.stages||[]).map((st,i)=>'<li><span class="micro">'+esc(st.id||"Step "+(i+1))+'</span><strong>'+esc(st.name||"Stage")+'</strong><p>'+esc(st.note||"")+'</p><span class="status-chip muted">'+esc(st.status||"UNKNOWN")+'</span></li>').join("");
  body='<section class="case360-section"><h2>Process knowledge & current governing controls</h2><p class="muted tiny">Source: executable illustrative rule catalog and recorded workflow projection. This is not a replacement for the full V4 A5 reference or approved OEM procedures.</p><div class="posting-checklist"><div><span>Applicable rule</span><strong>'+esc(rule?.id||"No rule resolved — source hold")+'</strong></div><div><span>Country/vendor agreement</span><strong>'+esc(c.country+" / "+c.vendor+" / "+(c.agreement||"Unresolved"))+'</strong></div><div><span>Effective dates</span><strong>'+esc(rule?(rule.effectiveFrom+" → "+rule.effectiveTo):"Unresolved")+'</strong></div><div><span>Review threshold (illustrative)</span><strong>'+esc(rule?String(rule.threshold)+" rule-currency units":"Not identified")+'</strong></div></div><h3>Required evidence under this rule</h3>'+(docs||'<p class="muted tiny">Rule cannot be resolved until agreement and source conditions are valid.</p>')+'<h3>Lifecycle stages and branch control</h3><ol class="sop-stages">'+steps+'</ol><p class="muted tiny">When an IMEI mismatch, missing evidence or repeated vendor rejection occurs, the case must hold or escalate according to the deterministic runtime. Finance execution always requires a separate human approval. Original V4 is stored as read-only reference data with source provenance and does not define executable case state.</p>'+v4KnowledgePanel()+'</section>';
 }
 else body=caseAudit(c);
 return '<section class="card detail-card case360-card" id="case360Detail"><div class="case-header"><div class="case-header-top"><div><div class="micro">CANONICAL CASE · '+esc(c.region+' / '+c.country)+'</div><div class="case-header-title"><h2>'+esc(c.id)+'</h2>'+chip(c.status)+'</div><p>'+esc(c.vendor+' · '+c.type.replace(/_/g," ")+' · '+c.source)+'</p></div></div><div class="case-summary">'+[["Claim",money(c.money.claimMinor,c.money.currency)],["Accepted",money(c.money.acceptedMinor,c.money.currency)],["Open exposure",money(c.money.openMinor,c.money.currency)],["Current owner",c.owner]].map(([a,b])=>'<div><small>'+esc(a)+'</small><strong class="money">'+esc(b)+'</strong></div>').join("")+'</div></div>'+(c.status==="CLOSED"?'<div class="section-actions"><span class="status-chip success">Closed · retained in history</span></div>':'<div class="section-actions">'+(c.closureReview?actionButton("Close reviewed case","CLOSE_DEMO_CASE","outline"):actionButton("Review case closure","REVIEW_DEMO_CASE","outline"))+'</div>')+lifecycleSummary(c)+'<div class="detail-tabs" role="tablist" aria-label="Case 360 lifecycle information">'+tabs.map(([k,label])=>'<button type="button" role="tab" aria-selected="'+(state.case360Tab===k?"true":"false")+'" class="tab-button '+(state.case360Tab===k?"active":"")+'" data-case360-tab="'+k+'">'+label+'</button>').join("")+'</div>'+body+'</section>';
}

async function loadLinkedCaseData(c,kind,more=false){
 if(!c||!state.ledgerToken)return;
 const cache=kind==="communication"?state.linkedMessages:kind==="outputs"?state.linkedOutputs:state.linkedPosting,previous=cache[c.id]||{};
 cache[c.id]={...previous,loading:true};
 const cursor=more?Number(previous.nextCursor||0):0;
 try{
  const url=kind==="communication"?"/api/case-ledger?caseId="+encodeURIComponent(c.id)+"&cursor="+cursor+"&limit=50":kind==="outputs"?"/api/case-ledger?view=outputs&caseId="+encodeURIComponent(c.id):"/api/case-ledger?view=posting&caseId="+encodeURIComponent(c.id);
  const response=await request(url,{headers:ledgerHeaders()});
  if(kind==="communication")cache[c.id]={messages:(more?previous.messages||[]:[]).concat(Array.isArray(response?.messages)?response.messages:[]),nextCursor:response?.nextCursor??null,loading:false};
  else if(kind==="outputs")cache[c.id]={outputs:Array.isArray(response?.outputs)?response.outputs:[],loading:false};
  else cache[c.id]={...response,loading:false};
 }catch(e){cache[c.id]={...previous,loading:false,error:e.message};}
 if(state.page==="case360"&&getCase()?.id===c.id)renderCase360();
 if(state.page==="outputs"&&kind==="posting")renderOutputs();
}

async function loadRemoteCase(caseId){
 if(!state.ledgerToken&&!state.gmailCases.some(c=>c.case_id===caseId))throw Error("Gmail session or shared ledger required.");
 if(!/^[A-Za-z0-9_-]{2,200}$/.test(caseId))throw Error("Invalid case ID.");
 // Preserve Gmail review controls regardless of whether a shared-ledger token exists.
 const gmailOrigin=state.gmailCases.some(item=>item.case_id===caseId);
 const [c,twin,outputs]=gmailOrigin
  ?await (async()=>{const g=await request("/api/gmail-oauth/case?caseId="+encodeURIComponent(caseId));return [g,g.twin,g.outputs];})()
  :await Promise.all([
    request("/api/case-ledger?caseId="+encodeURIComponent(caseId),{headers:ledgerHeaders()}),
    request("/api/case-ledger?view=twin&caseId="+encodeURIComponent(caseId),{headers:ledgerHeaders()}),
    request("/api/case-ledger?view=outputs&caseId="+encodeURIComponent(caseId),{headers:ledgerHeaders()})
   ]);
 if(!c||!twin?.case)throw Error("Case not found in the shared ledger.");
 state.remoteCase={...c,twin,outputs};state.page="case360";render();
}

async function runGmailAgent(){
 const c=state.remoteCase;
 if(!c?.mailboxScope||c.status==="CLOSED")throw Error("Open an active Gmail case with authorized mailbox access.");
 const agent=window.prompt("Select advisory agent: intake, evidence, dispute, case_management or hitl_briefing","evidence");
 if(!agent)return;
 const id=agent.trim().toLowerCase();
 if(!["intake","evidence","dispute","case_management","hitl_briefing"].includes(id))throw Error("Select a listed agent.");
 if(!window.confirm("Send this case's email subject and short summary to the configured AI provider for advisory analysis? No financial action can be taken."))return;
 const result=await request("/api/gmail-oauth/agent-proposal",{
  method:"POST",headers:{"Content-Type":"application/json"},
  body:JSON.stringify({caseId:c.case_id,agent:id})});
 await loadGmailCases();await loadRemoteCase(c.case_id);
 notice(result.mode==="AI_PROPOSAL"?"Agent proposal recorded in the case audit timeline.":"Deterministic fallback recorded: "+(result.reason||"Provider unavailable")+". Human review remains required.");
}
async function gmailCaseAction(action){
 const c=state.remoteCase;
 if(!c?.mailboxScope)throw Error("Open a Gmail case using the authenticated Gmail session.");
 if(c.status==="CLOSED")throw Error("The case is already closed; inspect its history.");
 let decision;
 if(action==="review"){
  decision=window.prompt("Human review disposition: CONTINUE_REVIEW, REQUEST_EVIDENCE, NO_CLAIM_REQUIRED or TEST_SCENARIO_COMPLETE","TEST_SCENARIO_COMPLETE");
  if(!decision)return;
  decision=decision.trim().toUpperCase();
  if(!["CONTINUE_REVIEW","REQUEST_EVIDENCE","NO_CLAIM_REQUIRED","TEST_SCENARIO_COMPLETE"].includes(decision))throw Error("Select one of the permitted review dispositions.");
 }
 const rationale=window.prompt(action==="close"?"Closure rationale (minimum 12 characters; terminal human disposition required):":"Record evidence reviewed and decision rationale (minimum 12 characters):","");
 if(!rationale)return;
 if(rationale.trim().length<12)throw Error("A specific rationale of at least 12 characters is required.");
 if(action==="close"&&!window.confirm("Close this Gmail case and move it to history? This does not confirm vendor acceptance, payment, or AP posting."))return;
 await request("/api/gmail-oauth/case-action",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,caseId:c.case_id,decision,rationale:rationale.trim()})});
 await loadGmailCases();await loadRemoteCase(c.case_id);
 notice(action==="close"?"Case closed and retained in history.":"Human review recorded in the case event history.");
}

function manualCaseCreationForm(){
 if(!state.manualCreate)return "";
 const field=(id,label,type="text",hint="")=>'<label class="gmail-field"><span>'+esc(label)+'</span><input id="'+id+'" type="'+type+'" placeholder="'+esc(hint)+'"></label>';
 return '<section class="card wide-panel gmail-manual-case"><div class="panel-headline"><div><h2>Create Vendor Debit case</h2>'+
  '<p class="muted tiny">Manual intake feeds the same governed processing engine as email and Excel. Enter only real source details.</p>'+
  '</div><button class="outline mini" data-action="CANCEL_MANUAL_CASE">Cancel</button></div>'+
  '<p class="muted tiny">New case ID: '+esc(state.manualDraftId)+'</p>'+
  '<div class="gmail-evidence-fields">'+
  field("commonVendor","Vendor / OEM")+field("commonCountry","Country (ISO-2)","text","SG")+
  field("commonAgreement","Applicable agreement reference")+field("commonDate","Transaction date","date")+
  field("commonCurrency","Currency (ISO-3)","text","USD")+
  '<label class="gmail-field"><span>Claim family</span><select id="commonClaimType">'+
  ["SHORTAGE","PRICE_VARIANCE","IMEI_DISPUTE","RETURN"].map(x=>'<option value="'+x+'">'+esc(x.replace(/_/g," "))+'</option>').join("")+'</select></label>'+
  field("commonPORef","Purchase order reference")+field("commonPOQty","PO quantity","number")+
  field("commonPOPrice","PO unit price (minor units)","number")+
  field("commonInvRef","Invoice reference")+field("commonInvQty","Invoice quantity","number")+
  field("commonInvPrice","Invoice unit price (minor units)","number")+
  field("commonReceiptRef","Goods receipt reference")+field("commonReceiptQty","Received quantity","number")+
  field("commonReturnRef","Return / RMA reference (if applicable)")+
  field("commonReturnQty","Return quantity (if applicable)","number")+
  field("commonIMEIRef","IMEI evidence reference (if applicable)")+
  field("commonIMEIDevice","Verified device IMEI")+field("commonIMEIVendor","Verified vendor IMEI")+
  field("commonIMEIReturn","Verified return IMEI")+'</div>'+
  '<label class="gmail-field"><span>Source-record provenance / human notes</span><textarea id="commonEvidenceRationale" rows="3" placeholder="Describe the source documents provided; do not assert verification without reviewing them."></textarea></label>'+
  '<label class="gmail-field"><input id="manualVerifiedSourceRefs" type="checkbox" style="width:auto"> I have checked the source document references and their supplied values</label>'+
  '<div class="section-actions"><button class="outline" data-action="SUBMIT_MANUAL_CASE">Create with supplied trade documents</button><button class="outline" data-action="SUBMIT_MANUAL_INTAKE_HOLD">Create intake hold — documents missing</button></div>'+
  '<p class="muted tiny">Unknown or unverified evidence produces a hold for a human processor. Financial posting always requires a separate reviewer.</p></section>';
}
function caseReasonLabel(code){
 const s=String(code||"").trim();
 if(s==="STRUCTURED_TRADE_DOCUMENTS_REQUIRED")return "Required trade details are missing. Review the purchase order, invoice and receipt evidence before proceeding.";
 if(s==="HUMAN_POSTING_AUTHORIZATION_MANDATORY")return "A finance-authorized human must review the prepared debit before any mock posting.";
 if(s==="HUMAN_REQUESTED_ADDITIONAL_EVIDENCE")return "A reviewer has requested additional source evidence.";
 if(s.startsWith("UNVERIFIED_SOURCE_REFS:"))return "Source document references still need human verification: "+s.slice("UNVERIFIED_SOURCE_REFS:".length).replaceAll(", ",", ");
 if(s.startsWith("INTAKE_VALIDATION:"))return "The submitted trade details need correction: "+s.slice("INTAKE_VALIDATION:".length).replaceAll("_"," ").toLowerCase();
 return s.replaceAll("_"," ").toLowerCase()||"The current processing stage requires review.";
}
function commonWorkstepPanel(r){
 const e=r.execution||r.twin?.taskSnapshot?.execution;
 if(!e)return '<section class="gmail-common-workstep"><h3>Activate standard case processing</h3><p class="muted tiny">This existing Gmail case predates the shared workflow. Its original messages and agent history will be preserved; activating processing creates the standard human workstep without authorizing any debit.</p>'+(r.mailboxScope?'<button class="outline" data-action="ACTIVATE_COMMON_CASE">Start standard case processing</button>':'<p class="muted tiny">Reconnect the Gmail mailbox to start processing this existing case.</p>')+'</section>';
 const stage=e.stage||"INTAKE_HOLD",h=e.handoff||{},questions=h.fiveQuestions||{};
 const q=[["Why is this assigned to a human?",questions.whyAssigned],["What did automation complete?",questions.agentsCompleted],
  ["Which evidence is available?",questions.evidenceAvailable],["What must I decide?",questions.humanDecision],
  ["What happens after my decision?",questions.whatHappensNext]]
  .map(([label,value],i)=>'<div class="gmail-handoff-question"><strong>'+esc(label)+'</strong><p>'+esc(i===0?caseReasonLabel(value):value||"Not established")+'</p></div>').join("");
 const existing=r.twin?.taskSnapshot?.execution?.batch||{},d=existing.documents||[],
  doc=type=>d.find(x=>x.type===type)||{ref:"",fields:{}};
 const input=(id,label,val="",type="text",place="")=>'<label class="gmail-field"><span>'+esc(label)+'</span><input id="'+id+'" type="'+type+'" value="'+esc(val)+'" placeholder="'+esc(place)+'"></label>';
 const agentView=e.agentExecution||{};
 const completed=(agentView.deterministicSteps||[]).map(step=>'<div class="gmail-message-item"><strong>'+esc(step.type)+'</strong>'+
  '<p>'+esc(step.actor||"Deterministic control")+' · No LLM invocation claimed</p>'+
  '<small>Evidence '+esc((step.sourceRefs||[]).join(", ")||"Not cited")+'</small></div>').join("");
 const scheduled=(agentView.advisoryPlan||[]).map(task=>'<div class="gmail-message-item"><strong>'+esc(task.persona)+'</strong>'+
  '<span class="status-chip">Planned, not executed</span><p>'+esc(task.reason||"Agent candidate")+'</p></div>').join("");
 const agentPanel='<details class="gmail-agent-trace"><summary>Agent execution and planned worksteps</summary>'+
  (completed||'<p class="muted tiny">No completed deterministic validation steps are recorded.</p>')+
  (scheduled||'<p class="muted tiny">No further advisory agent is scheduled.</p>')+
  '<p class="muted tiny">Actual external AI responses appear separately in the persisted case event timeline; planned tasks are not counted as completed.</p></details>';
 const needsEvidence=["INTAKE_HOLD","EVIDENCE_HOLD","RULE_OR_POLICY_HOLD"].includes(stage);
 const fields=needsEvidence?'<details class="gmail-human-evidence"><summary>Correct / verify trade evidence and resume agents</summary>'+
  '<p class="muted tiny">Enter values only from your verified trade documents. Empty or unsupported information will not be invented.</p>'+
  '<div class="gmail-evidence-fields">'+
  input("commonVendor","Verified vendor",existing.vendor||r.vendor||"")+
  input("commonCountry","Country (2-letter ISO code)",existing.country||"","text","SG")+
  input("commonAgreement","Agreement reference",existing.agreement||"","text","Required if applicable")+
  input("commonDate","Transaction date",existing.date||"","date")+
  input("commonCurrency","Currency (ISO code)",existing.currency||"","text","USD")+
  '<label class="gmail-field"><span>Claim type</span><select id="commonClaimType">'+
  ["SHORTAGE","PRICE_VARIANCE","IMEI_DISPUTE","RETURN"].map(v=>'<option value="'+v+'" '+(existing.claimType===v?"selected":"")+'>'+esc(v.replace(/_/g," "))+'</option>').join("")+'</select></label>'+
  input("commonPORef","Purchase order source ID",doc("PO").ref,"text","PO reference")+
  input("commonPOQty","PO quantity",doc("PO").fields.quantity??"","number")+
  input("commonPOPrice","PO unit price (minor currency units)",doc("PO").fields.unitPriceMinor??"","number")+
  input("commonInvRef","Invoice source ID",doc("INVOICE").ref,"text","Invoice reference")+
  input("commonInvQty","Invoice quantity",doc("INVOICE").fields.quantity??"","number")+
  input("commonInvPrice","Invoice unit price (minor currency units)",doc("INVOICE").fields.unitPriceMinor??"","number")+
  input("commonReceiptRef","Goods receipt source ID",doc("RECEIPT").ref,"text","Receipt reference")+
  input("commonReceiptQty","Received quantity",doc("RECEIPT").fields.quantity??"","number")+
  input("commonReturnRef","Return / RMA source ID (if required)",doc("RETURN").ref)+
  input("commonReturnQty","Return quantity (if required)",doc("RETURN").fields.quantity??"","number")+
  input("commonIMEIRef","IMEI source ID (if required)",doc("IMEI").ref)+
  input("commonIMEIDevice","Device IMEI / identifier",doc("IMEI").fields.deviceIMEI||"")+
  input("commonIMEIVendor","Vendor IMEI / identifier",doc("IMEI").fields.vendorIMEI||"")+
  input("commonIMEIReturn","Return IMEI / identifier",doc("IMEI").fields.returnIMEI||"")+
  '</div><label class="gmail-field"><span>Human evidence review rationale</span><textarea id="commonEvidenceRationale" rows="3" placeholder="Describe verified source records and corrections."></textarea></label>'+
  '<div class="section-actions"><button class="outline" data-action="COMMON_RESUME_EVIDENCE">Save verified evidence and revalidate</button>'+
  '<button class="outline" data-action="COMMON_REQUEST_EVIDENCE">Request additional evidence</button>'+
  '<button class="outline" data-action="COMMON_NO_CLAIM">Record no-claim outcome</button></div></details>':"";
 const supervisor=stage==="RULE_OR_POLICY_HOLD"&&r.twin?.taskSnapshot?.execution?.runtime?.status==="ESCALATED_HITL"?
  '<div class="gmail-finance-boundary"><strong>Supervisor exception decision</strong><p>A source-validated policy or identifier issue requires supervisor authorization. This is distinct from financial posting.</p>'+
  (state.ledgerToken?'<button class="outline" data-action="COMMON_SUPERVISOR_APPROVE">Approve controlled exception</button> <button class="outline" data-action="COMMON_SUPERVISOR_REJECT">Reject / return for correction</button>':
   '<small>Connect a supervisor-authorized shared ledger session to decide.</small>')+'</div>':"";
 const finance=stage==="POSTING_HUMAN_REQUIRED"?
  '<div class="gmail-finance-boundary"><strong>Mandatory human financial posting</strong><p>Deterministic validation is ready. No debit may be issued until a separate authorized human reviews the mock posting. The Gmail session cannot authorize this step.</p>'+
  '<button class="outline" data-action="COMMON_AUTHORIZE_POSTING">Authorized finance review · Mock posting</button></div>':"";
 const dispute=stage==="DISPUTE_INVESTIGATION"?
  '<div class="gmail-finance-boundary"><strong>Human dispute resolution</strong><p>Review original source and vendor disagreement. A supported correction resumes revalidation and eligible agent work.</p>'+
  '<button class="outline" data-action="COMMON_CORRECT_DISPUTE">Correct source discrepancy and resume</button></div>':"";
 const closure=stage==="AP_HANDED_OVER"?
  '<div class="gmail-finance-boundary"><strong>Ready for operational closure</strong><p>Human-authorized mock posting, vendor outcome and AP-ready handoff have been recorded. This does not assert external settlement.</p>'+
  '<button class="outline" data-action="COMMON_CLOSE_OPERATIONAL">Close resolved case</button></div>':"";
 const vendor=stage==="AWAIT_VENDOR"?
  '<div class="gmail-finance-boundary"><strong>Awaiting documented vendor response</strong><p>Record a verified vendor response before reconciliation, dispute or AP handover.</p>'+
  '<button class="outline" data-action="COMMON_VENDOR_RESPONSE">Record vendor response</button></div>':"";
 return '<section class="gmail-common-workstep"><div class="panel-headline"><div><h3>Current processing stage</h3><strong>'+esc(stage.replace(/_/g," "))+'</strong></div><span class="status-chip '+(e.handoff?"warning":"muted")+'">'+(e.handoff?"Human action required":"Current processing status")+'</span></div>'+
  '<div class="gmail-handoff-grid">'+q+'</div>'+agentPanel+fields+supervisor+finance+vendor+dispute+closure+
  '<p class="muted tiny">Source-neutral workflow state · '+esc(e.origin?.channel||"Unknown channel")+
  ' · Version '+esc(e.version||0)+' · No actual ERP or financial settlement is performed.</p></section>';
}
async function commonCaseDecision(decision){
 const c=state.remoteCase,execution=c?.execution;
 if(!execution)throw Error("Open a case with a common processing record.");
 const entry={...decision,key:"HUMAN-"+crypto.randomUUID(),expectedVersion:execution.version};
 let result;
 if(c.mailboxScope){
  result=await request("/api/gmail-oauth/workstep",{
   method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({caseId:c.case_id,decision:entry})});
 }else{
  result=await request("/api/case-ledger",{
   method:"POST",headers:ledgerHeaders(),
   body:JSON.stringify({type:"ADVANCE_CASE",caseId:c.case_id,action:entry})});
 }
 await loadGmailCases();await loadRemoteCase(c.case_id);state.page="operations";render();
 notice("Human workstep recorded. The same processing engine recalculated the next stage: "+result.stage);
}
function readVerifiedTradeBatch(caseId){
 const val=id=>String(document.getElementById(id)?.value||"").trim(),
  number=id=>{const s=val(id),n=Number(s);if(!s||!Number.isSafeInteger(n)||n<0)throw Error("Enter a valid nonnegative integer for "+id);return n;};
 const claimType=val("commonClaimType");
 const source=(type,ref,fields)=>({type,ref:val(ref),fields});
 const documents=[
  source("PO","commonPORef",{quantity:number("commonPOQty"),unitPriceMinor:number("commonPOPrice")}),
  source("INVOICE","commonInvRef",{quantity:number("commonInvQty"),unitPriceMinor:number("commonInvPrice")}),
  source("RECEIPT","commonReceiptRef",{quantity:number("commonReceiptQty")})
 ];
 if(!documents.every(d=>d.ref.length>=3))throw Error("Provide actual PO, invoice and receipt document references.");
 if(claimType==="RETURN"||val("commonReturnRef"))
  documents.push(source("RETURN","commonReturnRef",{quantity:number("commonReturnQty")}));
 if(claimType==="IMEI_DISPUTE"||val("commonIMEIRef"))
  documents.push(source("IMEI","commonIMEIRef",{
   deviceIMEI:val("commonIMEIDevice"),vendorIMEI:val("commonIMEIVendor"),returnIMEI:val("commonIMEIReturn")}));
 const batch={caseId,claimType,vendor:val("commonVendor"),country:val("commonCountry").toUpperCase(),
  agreement:val("commonAgreement")||null,date:val("commonDate"),
  currency:val("commonCurrency").toUpperCase(),documents};
 if(!batch.vendor||!batch.country||!batch.date||!batch.currency)throw Error("Vendor, country, transaction date and currency must be provided from the source.");
 return {batch,verifiedSourceRefs:documents.map(d=>d.ref)};
}
async function commonFinancePosting(){
 const c=state.remoteCase;if(c?.execution?.stage!=="POSTING_HUMAN_REQUIRED")throw Error("Posting is not yet eligible.");
 if(!state.ledgerToken)throw Error("Connect the shared ledger with an authorized operator token for financial review.");
 const token=window.prompt("Independent finance reviewer token (used only for this authorization request)","");
 if(!token)return;
 const rationale=window.prompt("Finance posting review rationale (minimum 12 characters)","");
 if(!rationale?.trim()||rationale.trim().length<12)throw Error("A documented finance rationale is required.");
 if(!window.confirm("Authorize MOCK posting only? This creates no real ERP debit or settlement."))return;
 const result=await request("/api/case-ledger",{
  method:"POST",headers:{...ledgerHeaders(),"x-demo-finance-token":token},
  body:JSON.stringify({type:"ADVANCE_CASE",caseId:c.case_id,action:{
   type:"AUTHORIZE_MOCK_POSTING",key:"FINANCE-"+crypto.randomUUID(),
   expectedVersion:c.execution.version,rationale:rationale.trim()}})});
 await loadGmailCases();await loadRemoteCase(c.case_id);state.page="operations";render();
 notice("Finance gate completed; the engine advanced to "+result.stage+".");
}
function remoteCaseQueue(){
 const selected=state.remoteCase?.case_id;
 const seen=new Set(state.gmailCases.map(c=>c.case_id));
 const rows=[...state.gmailCases,...(state.ledgerToken?state.remoteCases.filter(c=>!seen.has(c.case_id)&&!all().some(d=>d.id===c.case_id)):[])].filter(c=>{
  if(state.page==="disputes"&&c.case_id!==selected&&
   !["IMEI_DISPUTE","RETURN"].includes(c.claimType)&&c.status!=="DISPUTE_INVESTIGATION")return false;
  if(state.page==="exceptions"&&c.case_id!==selected&&
   !(/HOLD|HITL|DISPUTE|REJECT|EXCEPTION|WAIT/.test(c.executionStage||c.status||"")||Number(c.humanTasks)>0||state.remoteWorklist.some(t=>t.caseId===c.case_id)))return false;
  return c.status!=="CLOSED"||c.case_id===selected;
 });
 return '<aside class="card inbox remote-case-queue" aria-label="Persisted case work queue">'+
  '<div class="card-head"><h2>Case work queue</h2><span class="counter">'+rows.length+' cases</span></div>'+
  '<div class="remote-queue-caption">All registered channels · select a case</div>'+
  '<div class="remote-case-queue-list">'+(rows.map(c=>{
   const active=c.case_id===selected,stage=c.executionStage||c.status||"UNKNOWN";
   return '<button type="button" class="remote-case-queue-item '+(active?"selected":"")+
    '" data-gmail-workbench="'+esc(c.case_id)+'" aria-current="'+(active?"true":"false")+'">'+
    '<span class="remote-queue-row-title">'+esc(c.vendor||"Vendor not classified")+'</span>'+
    '<small>'+esc(c.case_id)+'</small>'+
    '<span class="remote-queue-subject">'+esc(c.subject||"Source subject not recorded")+'</span>'+
    '<span class="remote-queue-row-footer">'+chip(stage)+'<small>'+esc(c.claimType||"UNKNOWN")+'</small></span></button>';
  }).join("")||'<p class="muted tiny">No active persisted cases in this queue.</p>')+'</div>'+
  '<div class="remote-queue-footer"><button type="button" class="outline mini" data-action="REFRESH_GMAIL_CASES">Refresh queue</button></div>'+
  '</aside>';
}
function remoteProcessingRail(execution){
 const stage=execution?.stage||"INTAKE_HOLD";
 const order=["INTAKE_HOLD","EVIDENCE_HOLD","POSTING_HUMAN_REQUIRED","AWAIT_VENDOR","DISPUTE_INVESTIGATION","AP_HANDED_OVER"];
 const index=stage==="CLOSED"?6:stage==="RULE_OR_POLICY_HOLD"?1:order.indexOf(stage);
 const position=index<0?1:index;
 const labels=["Case intake","Evidence & rules","Posting approval","Vendor response","Dispute if needed","AP handoff"];
 const steps=labels.map((name,i)=>{
  const skipDispute=i===4&&position>=5&&
   !((execution?.events||[]).some(e=>/DISPUTE/.test(e.type||"")));
  const status=skipDispute?"NOT_REQUIRED":i<position?"DONE":i===position?"ACTIVE":"WAITING";
  const note=skipDispute?"No dispute recorded":status==="DONE"?"Stage passed":status==="ACTIVE"?"Current stage":"Not reached";
  return '<div class="flow-step '+status.toLowerCase().replace(/_/g,"-")+'" aria-label="'+esc(name+" "+note)+'">'+
   '<span class="flow-number">'+(status==="DONE"?"✓":i+1)+'</span><strong>'+esc(name)+'</strong><small>'+esc(note)+'</small></div>';
 });
 return '<section class="flow-area remote-process-flow" aria-label="Case execution flow"><div class="flow-head">'+
  '<h3>Case execution flow</h3><small>Current stage from persisted execution · not proof of external settlement</small></div>'+
  '<div class="flow-rail">'+steps.join("")+'</div></section>';
}
function gmailOperationalWorkbench(){
 const r=state.remoteCase;if(!r||r.previewScope)return "";
 const execution=r.execution||r.twin?.taskSnapshot?.execution;
 const stage=execution?.stage||r.status||"UNKNOWN";
 const tasks=r.twin?.taskSnapshot?.tasks||r.tasks||[],events=r.twin?.events||r.events||[],
  messages=r.messages||[],attachments=r.twin?.attachments||[];
 const intake=tasks.find(t=>t.agentId==="intake");
 const type=intake?.output?.candidateClaimType||r.claimType||"UNKNOWN";
 const refs=execution?.evidenceRefs||[],steps=execution?.agentExecution?.deterministicSteps||[],
  plan=execution?.agentExecution?.advisoryPlan||[],human=execution?.handoff,
  sourceChannel=execution?.origin?.channel||"EMAIL";
 const sources=messages.map(m=>'<article class="gmail-message-item"><strong>'+esc(m.subject||"Untitled email")+'</strong>'+
  '<p>'+esc(m.summary||"Source summary not recorded")+'</p>'+
  (m.body?'<details><summary>Read original email</summary><pre class="gmail-source-body">'+esc(m.body)+'</pre></details>':
  '<p class="muted tiny">Original email body is not available in this response.</p>')+
  '<small>'+esc(m.message_id||"Unspecified message ID")+' · '+esc(m.sent_at||"Time not recorded")+'</small></article>').join("");
 const taskHistory=tasks.map(t=>'<div class="remote-activity-row"><span class="remote-activity-marker"></span><div><strong>'+
  esc(t.persona||t.agentId||"Processing workstep")+'</strong> '+chip(t.state||"UNKNOWN")+
  '<p>'+esc(t.output?.summary||t.output?.candidateClaimType||t.review?.rationale||"No result recorded")+'</p>'+
  '<small>References: '+esc((t.inputRefs||[]).join(", ")||"Not recorded")+
  ' · '+(t.output?.modelUsed?"Model use recorded":"No model use established")+'</small></div></div>').join("");
 const planned=plan.map(t=>'<div class="remote-plan-row"><strong>'+esc(t.persona||t.agentId||"Agent")+
  '</strong><span class="status-chip muted">Planned, not executed</span><p>'+esc(t.reason||"Planned workstep")+'</p></div>').join("");
 const attachmentsHtml=attachments.map(a=>'<p class="muted tiny">'+esc(a.filename||"Attachment")+
  ' · '+esc(a.inspection_status||"Not verified")+'</p>').join("");
 return '<section class="card detail-card gmail-operational-workbench" id="caseDetail" aria-label="Persisted case execution workbench">'+
  '<header class="case-header"><div class="case-header-top"><div><div class="micro">'+esc(sourceChannel)+
  ' · '+esc(String(type).replace(/_/g," "))+' · PERSISTED CASE</div><div class="case-header-title"><h2>'+
  esc(r.vendor||"Vendor not classified")+'</h2>'+chip(stage)+'</div><p>'+esc(r.case_id)+
  ' · All intake channels follow the standard processing engine</p></div><div class="case-mini-actions">'+
  '<button class="outline mini" data-action="OPEN_CASE360">Open Case 360°</button>'+
  '<button class="outline mini" data-action="CLOSE_GMAIL_WORKBENCH">Back to queue</button></div></div>'+
  '<div class="case-summary remote-case-summary">'+
  '<div><small>Claim candidate</small><strong>'+esc(String(type).replace(/_/g," "))+'</strong></div>'+
  '<div><small>Verified source refs</small><strong>'+refs.length+'</strong></div>'+
  '<div><small>Recorded rule steps</small><strong>'+steps.length+'</strong></div>'+
  '<div><small>Human handoff</small><strong>'+esc(human?.queue==="FINANCIAL_POSTING"?"Finance reviewer":human?.queue==="HUMAN_PROCESSING"?"Human processor":tasks.some(t=>t.state==="WAIT_HUMAN")?"Legacy review pending":"None currently assigned")+'</strong></div></div></header>'+
  remoteProcessingRail(execution)+
  '<div class="remote-processing-grid"><aside class="remote-source-panel"><div class="panel-kicker">ORIGINAL SOURCE & EVIDENCE</div>'+
  '<h3>Incoming correspondence</h3><p class="muted tiny">'+messages.length+' indexed message(s). Claims and amounts require trade verification.</p>'+
  (sources||'<p class="muted tiny">No correspondence returned by the source adapter.</p>')+
  '<h3>Attachments</h3>'+(attachmentsHtml||'<p class="muted tiny">No inspected attachments in this case response.</p>')+
  '<h3>Verified trade references</h3><p class="muted tiny">'+esc(refs.join(" · ")||"None verified")+'</p></aside>'+
  '<div class="remote-decision-panel"><div class="panel-kicker">CURRENT EXECUTION STEP · HUMAN / AGENT HANDOFF</div>'+
  commonWorkstepPanel(r)+'</div></div>'+
  '<section class="remote-activity-section"><div class="panel-headline"><div><h3>Recorded work and agent provenance</h3>'+
  '<p class="muted tiny">Completed task records are distinct from future agent plans.</p></div></div>'+
  '<div class="remote-activity-grid"><div><h4>Task history</h4>'+(taskHistory||'<p class="muted tiny">No recorded agent or human task results.</p>')+
  '</div><div><h4>Next agent worksteps</h4>'+(planned||'<p class="muted tiny">No proposed agent worksteps.</p>')+
  '</div></div></section><details class="gmail-audit-expand"><summary>Expand full case history, evidence and audit timeline</summary>'+
  remoteCase360()+'</details></section>';
}
function remoteCase360(){
 const r=state.remoteCase;if(!r)return "";
 const events=r.twin?.events||r.events||[],messages=r.messages||[],files=r.twin?.attachments||[],output=r.outputs?.outputs||[];
 return '<section class="card detail-card remote-360"><div class="case-header"><div class="micro">'+esc(r.previewScope?"SYNTHETIC FIVE-EMAIL DEMONSTRATION":"PERSISTENT POSTGRES CASE · SOURCE EVENT JOURNAL")+'</div><h2>'+esc(r.case_id||r.twin?.case?.case_id)+'</h2><p>'+esc(r.vendor||"Vendor not classified")+' · '+esc(r.status||"Unknown status")+'</p><p class="muted tiny">'+esc(r.previewScope?"Browser-local synthetic communication history; no database or financial transaction is implied.":"This is a persistent communication/task record. Financial amount is not inferred from the email index.")+'</p><button class="outline mini" data-action="CLOSE_REMOTE_CASE">Back to case explorer</button>'+(!r.execution&&!r.twin?.taskSnapshot?.execution&&r.mailboxScope&&r.status!=="CLOSED"?'<button class="outline mini" data-action="RUN_GMAIL_AGENT">Run advisory agent</button><button class="outline mini" data-action="REVIEW_GMAIL_CASE">Record legacy review</button><button class="outline mini" data-action="CLOSE_GMAIL_CASE">Close legacy reviewed case</button>':r.previewScope&&r.status!=="CLOSED"?'<button class="outline mini" data-action="REVIEW_DEMO_MESSAGE_CASE">Record human review</button><button class="outline mini" data-action="CLOSE_DEMO_MESSAGE_CASE">Close reviewed case</button>':"")+'</div><div class="case360-towers"><section><h3>Incoming correspondence</h3><p>'+messages.length+' indexed message(s) in current page</p></section><section><h3>Task state</h3><p>'+esc(r.twin?.taskSnapshot?.stage||r.tasks?.length+" task entries")+'</p></section><section><h3>Finance boundary</h3><p>Unconfirmed external settlement</p><span class="status-chip warning">Not projected</span></section></div><div class="case360-section"><h3>Agent and human tasks</h3><div class="case-thread">'+(r.twin?.taskSnapshot?.tasks||r.tasks||[]).map(t=>'<article class="thread-message"><strong>'+esc(t.persona||t.agentId||"Agent task")+'</strong><span class="status-chip">'+esc(t.state||"UNKNOWN")+'</span><p>'+esc(t.id||"")+' · '+esc((t.inputRefs||[]).join(", "))+'</p>'+(t.output?'<small>Recorded outcome: '+esc(JSON.stringify(t.output).slice(0,700))+'</small>':"")+(t.review?'<small>Reviewer reason: '+esc(t.review.rationale||"")+'</small>':"")+'</article>').join("")+'</div><h3>Case timeline</h3><ol class="case360-timeline">'+events.map((e,i)=>'<li><span class="case360-seq">'+esc(e.eventId||e.event_id||i+1)+'</span><div><strong>'+esc(e.type||"Event")+'</strong><p>'+esc(e.actor||"Unknown actor")+' · '+esc(e.at||e.created_at||"No time")+'</p>'+(e.recordedPayload?.proposal?.summary?'<p>Agent proposal: '+esc(e.recordedPayload.proposal.summary)+'</p>':"")+(e.recordedPayload?.mode?'<small>'+esc(e.recordedPayload.mode)+' · '+esc(e.recordedPayload.model||e.recordedPayload.reason||"No provider response")+'</small>':"")+'</div></li>').join("")+'</ol><h3>Vendor messages</h3><div class="case-thread">'+messages.map(m=>'<article class="thread-message"><strong>'+esc(m.subject||"Untitled message")+'</strong><p>'+esc(m.summary||"No stored summary")+'</p><small>'+esc(m.message_id||"")+" · "+esc(m.thread_id||"")+'</small></article>').join("")+'</div><h3>Attachments</h3><div class="case-thread">'+files.map(a=>'<p>'+esc(a.filename||"Attachment")+' · '+esc(a.inspection_status||"Unverified")+'</p>').join("")+'</div><h3>Versioned outputs / mail</h3><div class="case-thread">'+output.map(o=>'<article class="thread-message"><strong>'+esc(o.subject||o.kind||"Output")+'</strong><span class="status-chip warning">'+esc(o.status||"UNKNOWN")+'</span><p>'+esc(o.body||"No stored body")+'</p></article>').join("")+'</div><p class="muted tiny">Live PostgreSQL view is read-only until a fully authorized workflow task is projected. Do not assume a debit amount or real posting from email evidence.</p></div></section>';
}
function demoHistoryCards(){
 const cases=state.order.map(k=>state.cases[k]).filter(c=>c?.status==="CLOSED");
 const filtered=cases.filter(c=>{
  const date=String(c.closedAt||"").slice(0,10);
  return (!state.historyFrom||date>=state.historyFrom)&&(!state.historyTo||date<=state.historyTo)&&(!state.historyQuery||[c.id,c.vendor,c.type].some(v=>String(v||"").toLowerCase().includes(state.historyQuery.toLowerCase())));
 });
 return '<section class="card wide-panel"><div class="panel-headline"><h2>Closed demonstration cases</h2><span class="counter">'+cases.length+' in history</span></div>'+(filtered.map(c=>'<div class="detail-pair"><div><strong>'+esc(c.vendor)+'</strong><small>'+esc(c.id)+' · Closed '+esc(c.closedAt||"date unrecorded")+'</small></div><button class="outline mini" data-demo-history="'+esc(c.key)+'">Open history</button></div>').join("")||'<p class="muted tiny">No closed demo cases match the history filters.</p>')+'</section>';
}
function saveDemoHistory(){
 try{localStorage.setItem("vd-synthetic-actions-v1",JSON.stringify(state.actions));localStorage.setItem("vd-synthetic-loaded-v1",state.demoLoaded?"true":"false");}catch{notice("Local demonstration history is available only for this browser session.",true);}
}
async function syntheticClosure(code){
 const cc=getCase();if(!cc||cc.status==="CLOSED"||cc.key==="CUSTOM")throw Error("Select an open seeded case.");
 let action;
 if(code==="REVIEW_DEMO_CASE"){
  const disposition=window.prompt("Disposition: WORK_COMPLETE (full AP-ready handoff), or NO_CLAIM_REQUIRED (human withdrawal)",cc.status==="AP_HANDED_OVER"&&cc.money.openMinor===0?"WORK_COMPLETE":"NO_CLAIM_REQUIRED");
  if(!disposition)return;
  const rationale=window.prompt("Evidence-based review rationale (minimum 12 characters):","");
  if(!rationale)return;
  action={type:"REVIEW_CLOSURE",disposition:disposition.trim().toUpperCase(),rationale:rationale.trim(),at:new Date().toISOString()};
 }else{
  if(!cc.closureReview)throw Error("Record a human closure review first.");
  const rationale=window.prompt("Closure reason (minimum 12 characters):","");
  if(!rationale)return;
  if(!window.confirm("Move this synthetic case to history? No vendor acceptance or external settlement is implied."))return;
  action={type:"CLOSE",rationale:rationale.trim(),at:new Date().toISOString()};
 }
 const actions=[...(state.actions[cc.key]||[]),action];
 const next=await request("/api/workbench",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:cc.key,actions})});
 if(state.ledgerToken){
  const stored=await request("/api/case-ledger",{method:"POST",headers:ledgerHeaders(),body:JSON.stringify({type:"SYNTHETIC_REPLAY",key:cc.key,actions,expectedRevision:state.savedRevisions[cc.key]||0})});
  state.savedRevisions[cc.key]=Number(stored.replayRevision);
 }
 state.actions[cc.key]=actions;state.cases[cc.key]=next;state.page="case360";state.eventIndex=null;saveDemoHistory();render();
 notice(code==="CLOSE_DEMO_CASE"?"Case moved to searchable demonstration history.":"Review disposition recorded; closure requires a separate action.");
}
function renderCase360(){
 root.innerHTML=heading("Case 360°","One case ID · both operating workflows · evidence, decisions and full recorded lifecycle",'<button class="outline" data-action="OPEN_DEBIT">Debit Operations</button><button class="outline" data-action="OPEN_DISPUTE">Dispute Resolution</button>')+gmailCaseCards()+demoCommunicationCards()+demoHistoryCards()+(state.ledgerToken?'<section class="remote-explorer"><h3>Persisted case records</h3><div class="remote-case-buttons">'+state.remoteCases.filter(x=>!state.order.some(k=>state.cases[k]?.id===x.case_id)).slice(0,12).map(x=>'<button class="outline mini" data-remote-case="'+esc(x.case_id)+'">'+esc(x.case_id+" · "+x.vendor)+'</button>').join("")+'</div></section>':"")+(state.remoteCase?remoteCase360():'<div class="queue-shell">'+inbox()+case360Body(getCase())+'</div>');
 const current=getCase();
 if(state.case360Tab==="knowledge"&&state.ledgerToken&&!state.v4Reference&&!state.v4Loading&&!state.v4Error)loadV4Knowledge();
 if(current&&state.ledgerToken&&state.case360Tab==="communication"&&!Object.prototype.hasOwnProperty.call(state.linkedMessages,current.id)){
  state.linkedMessages[current.id]={loading:true};loadLinkedCaseData(current,"communication");
 }
 if(current&&state.ledgerToken&&state.case360Tab==="outputs"&&!Object.prototype.hasOwnProperty.call(state.linkedPosting,current.id)){state.linkedPosting[current.id]={loading:true};loadLinkedCaseData(current,"posting");}
 if(current&&state.ledgerToken&&["outputs","communication"].includes(state.case360Tab)&&!Object.prototype.hasOwnProperty.call(state.linkedOutputs,current.id)){
  state.linkedOutputs[current.id]={loading:true};loadLinkedCaseData(current,"outputs");
 }
}
function renderDisputes(){
 const cs=all().filter(isDisputeCase),c=getCase(),disputeReason=(c?.events||[]).filter(e=>/DISPUTE|REJECT|ESCALAT|RECONCILE/.test(e.type||"")).slice(-1)[0];
 const evidence=c?.identifiers?'IMEI check: '+(c.identifiers.deviceIMEI===c.identifiers.vendorIMEI&&c.identifiers.deviceIMEI===c.identifiers.returnIMEI?"Current sources match":"Mismatch / evidence review required"):"Review invoice, PO, receipt, return and vendor response references.";
 root.innerHTML=heading("Dispute resolution","Investigate vendor objections and repeat cycles without losing the original debit history",'<button class="outline" data-action="OPEN_CASE360">Open Case 360°</button>')+
 '<div class="tower-ribbon"><div><span>Dispute-relevant cases</span><strong>'+cs.length+'</strong></div><div><span>Recorded dispute cycles</span><strong>'+cs.reduce((n,v)=>n+Number(v.disputeCycles||0),0)+'</strong></div><div><span>Human controls pending</span><strong>'+cs.filter(v=>v.hasHumanTask).length+'</strong></div></div>'+
 '<div class="queue-shell">'+inbox()+'<div class="dispute-workspace"><section class="card dispute-brief"><div class="panel-headline"><div><div class="micro">VENDOR OBJECTION & INVESTIGATION</div><h2>'+esc(c?.id||"Select a dispute")+'</h2></div><span class="status-chip warning">Dispute work tower</span></div><div class="dispute-brief-grid"><div><small>Latest objection / escalation</small><strong>'+esc(disputeReason?.reason||c?.blocker||"Inspect current vendor response or source hold")+'</strong></div><div><small>Evidence comparison</small><strong>'+esc(evidence)+'</strong></div><div><small>Current open exposure</small><strong>'+esc(c?money(c.money.openMinor,c.money.currency):"—")+'</strong></div></div><div class="section-actions"><button class="outline mini" data-tab="documents">Inspect source comparison</button><button class="outline mini" data-action="OPEN_CASE360">View complete lifecycle</button></div></section>'+caseDetail(c)+'</div></div>';
}
function renderManager(){
 const cases=all(),byRegion=r=>cases.filter(c=>c.region===r),sum=cs=>cs.reduce((n,c)=>n+Number(c.money.openMinor||0),0);
 root.innerHTML=heading("Manager performance overview","Synthetic case portfolio, not measured production SLA or employee performance",'<button class="outline" data-nav="productivity">Open productivity & value lab</button>')+
 '<div class="manager-metrics"><div class="stat-card"><small>Cases in this demonstration</small><strong>'+cases.length+'</strong><div class="stat-foot">Source: current case projection</div></div><div class="stat-card"><small>Case exposure</small><strong>'+esc(money(sum(cases)))+'</strong><div class="stat-foot">Open demonstration claim value</div></div><div class="stat-card"><small>Human review cases</small><strong>'+cases.filter(c=>c.hasHumanTask).length+'</strong><div class="stat-foot">Recorded review flags</div></div><div class="stat-card"><small>Gmail cases awaiting review</small><strong>'+state.gmailCases.filter(c=>c.status!=="CLOSED"&&Number(c.humanTasks)>0).length+'</strong><div class="stat-foot">Persisted Gmail intake; not part of demo totals</div></div><div class="stat-card"><small>SLA attainment</small><strong>Not measured</strong><div class="stat-foot">No valid live deadline observations</div></div></div><section class="card wide-panel"><div class="panel-headline"><h2>Region comparison</h2><button class="outline mini" data-nav="twin">Inspect process flow</button></div><div class="manager-region-grid">'+["APAC","EMEA"].map(r=>'<div><h3>'+r+'</h3><p>'+byRegion(r).length+' cases · '+byRegion(r).filter(isDisputeCase).length+' dispute-relevant</p><strong>'+esc(money(sum(byRegion(r))))+'</strong><small>Open exposure</small></div>').join("")+'</div><p class="muted tiny">Employee utilization, quality, measured STP and SLA trends require named identity and actual timestamps; none are invented here.</p></section>';
}
function renderPlatform(){
 if(state.ledgerToken&&!state.agentQuality&&!state.agentQualityLoading)loadAgentQuality();
 const cases=all(),events=cases.flatMap(c=>c.events||[]),holds=events.filter(e=>/HOLD|FAIL|ERROR/.test(e.type||""));
 root.innerHTML=heading("Platform & execution health","Technical diagnosis of rules, agents and handoffs — recorded scenario event evidence",'<a class="outline" href="/admin/models.html">Manage models & prompts</a>')+
 '<section class="card wide-panel"><h2>Human correction signals</h2><p class="muted tiny">Observed, categorized reviewer feedback. These counts are not invented accuracy scores or direct evidence that a model needs retraining.</p>'+(state.agentQuality?.error?'<p class="muted tiny">'+esc(state.agentQuality.error)+'</p>':Array.isArray(state.agentQuality?.items)?'<div class="feedback-metrics">'+(state.agentQuality.items.map(item=>'<div><strong>'+esc(item.agent_id)+'</strong><small>'+esc(item.category)+'</small><b>'+esc(item.count)+'</b></div>').join("")||'No correction events recorded.')+'</div>':'<p class="muted tiny">Connect case ledger to load observed feedback.</p>')+'</section>'+
 '<div class="manager-metrics"><div class="stat-card"><small>Configured specialist personas</small><strong>'+state.personas.length+'</strong><div class="stat-foot">Manifest available to browser</div></div><div class="stat-card"><small>Recorded case events</small><strong>'+events.length+'</strong><div class="stat-foot">Current demonstration cases only</div></div><div class="stat-card"><small>Hold/error events</small><strong>'+holds.length+'</strong><div class="stat-foot">Event-type matching; not provider health</div></div><div class="stat-card"><small>Live model status</small><strong>Not verified</strong><div class="stat-foot">Requires authenticated gateway telemetry</div></div></div><section class="card wide-panel"><h2>Diagnosis and governance</h2><p>Inspect the actual case execution twin to identify rule holds, retries, agent-to-human handoffs and evidence changes. Change model/prompt versions only through the governed Admin console.</p><div class="section-actions"><button class="outline" data-nav="twin">Inspect process twin</button><button class="outline" data-nav="agents">Review agent roles</button><a class="outline" href="/vendor-debit/demo/agent-workforce.html">Agent task journal</a></div><p class="muted tiny">These counters do not assert 200-user concurrency, real email intake, real LLM throughput or production reliability.</p></section>';
}

function renderOperations(){
 const sub=state.page==="exceptions"?"Only cases with a recorded exception, active dispute or escalation are shown.":"Operate demonstration vendor debit cases from source intake to AP-ready handover.";
 root.innerHTML=heading(state.page==="exceptions"?"Exception workbench":"Vendor debit operations",sub,'<button class="outline" data-action="CONNECT_SHARED_LEDGER">'+(state.ledgerToken?"● Shared ledger connected":"Connect shared ledger")+'</button><button class="outline" data-action="SYNC_SHARED" '+(state.ledgerToken?"":"disabled")+'>Refresh shared cases</button><button class="outline" data-action="IMPORT_EXCEL">+ Import Excel</button><a class="outline" href="/api/excel-template" download="vendor-debit-intake-template.xlsx">Excel template</a><button class="outline" data-action="IMPORT_JSON">Import JSON</button><button class="subtle" data-action="RESET_ALL">Reset session</button>')+stats()+'<div class="queue-shell">'+inbox()+caseDetail(getCase())+'</div>';
}
function renderCommand(){
 const cs=all(),needs=cs.filter(c=>c.hasHumanTask),exceptions=cs.filter(hasException),ap=cs.filter(c=>c.states?.ap==="HANDED_OVER");
 const last=c=>c.events.length?c.events[c.events.length-1]:null;
 const region=(key)=>cs.filter(c=>c.region===key);
 const regionBox=key=>{const group=region(key);return '<article class="command-region"><div class="command-region-head"><h3>'+esc(key)+'</h3><span>'+group.length+' cases</span></div><div class="command-figures"><span><b>'+group.filter(hasException).length+'</b> exception</span><span><b>'+group.filter(c=>c.hasHumanTask).length+'</b> HITL</span><span><b>'+group.filter(c=>c.states?.ap==="HANDED_OVER").length+'</b> AP-ready</span></div><div class="command-track"><span style="width:'+(group.length?Math.round(group.filter(c=>c.states?.ap==="HANDED_OVER").length/group.length*100):0)+'%"></span></div><small>AP-ready share of demonstration cases · not actual processing throughput</small></article>';};
 const hitl=needs.length?needs.map(c=>'<button class="command-item critical" data-case="'+esc(c.key)+'"><span><strong>'+esc(c.id)+'</strong><small>'+esc(c.vendor+' · '+c.country+' · '+(c.tasks[0]?.reason||"Approval required"))+'</small></span><span class="status-chip warning">Decision needed</span></button>').join(""):'<p class="empty-command">No supervisor decisions pending in the current demonstration session.</p>';
 const line=cs.map(c=>{const e=last(c),agent=c.advisory?.[0];return '<button class="command-item" data-case="'+esc(c.key)+'"><span class="command-case"><strong>'+esc(c.id)+'</strong><small>'+esc(c.region+' / '+c.vendor)+'</small></span><span class="command-action">'+chip(c.status)+'<small>'+esc(e?e.type.replace(/_/g," "):"Not started")+'</small></span><span class="command-owner"><strong>'+esc(c.owner)+'</strong><small>'+esc(agent?agent.persona:"Workflow control · no agent scheduled")+'</small></span><span class="command-value">'+esc(money(c.money.openMinor,c.money.currency))+'</span></button>';}).join("");
 const stageDefs=[["Source intake","INTAKE"],["Rule validation","VALIDATE"],["Debit control","ISSUE_MOCK_DEBIT"],["Vendor response","VENDOR_ACCEPT"],["Dispute/HITL","OPEN_DISPUTE"],["Handover","HANDOVER_AP"]];
 const journal=cs.flatMap(c=>c.events),stageCount=k=>journal.filter(e=>k==="VENDOR_ACCEPT"?["VENDOR_ACCEPT","VENDOR_PARTIAL"].includes(e.type):k==="OPEN_DISPUTE"?["OPEN_DISPUTE","OPEN_REVIEW","REOPEN_REVIEW"].includes(e.type):e.type===k).length;
 const processGraph='<section class="card wide-panel command-twin"><div class="panel-headline"><div><h2>Live process digital twin</h2><p class="muted tiny">Select a stage to inspect recorded cases, controls, and handoffs.</p></div><button class="outline mini" data-nav="twin">Open full twin</button></div><div class="command-twin-rail">'+stageDefs.map(([name,k],i)=>'<button class="command-twin-node" data-nav="twin"><span>0'+(i+1)+'</span><strong>'+esc(name)+'</strong><b>'+stageCount(k)+'</b><small>Recorded transitions</small></button>').join('<span class="command-twin-arrow">→</span>')+'</div><div class="command-twin-footer"><span>STP: controlled automated steps</span><span>HITL: evidence, authority or vendor dispute</span><a href="/vendor-debit/demo/agent-workforce.html">Inspect agent-to-human handoff ↗</a></div></section>';
 const agentLane='<section class="card wide-panel command-agents"><div class="panel-headline"><div><h2>Multi-agent execution workforce</h2><p class="muted tiny">Nine bounded specialist roles. Case-specific actions remain subject to the canonical controls.</p></div><a class="outline mini" href="/vendor-debit/demo/agent-workforce.html">Open agent execution</a></div><div class="command-agent-list">'+state.personas.map(p=>'<div><strong>'+esc(p.name)+'</strong><small>'+esc(p.stage||"Specialist")+'</small></div>').join("")+'</div></section>';
 root.innerHTML=heading("Operations command center","Observed case execution, ownership and exception controls · demonstration session only.",'<button class="primary" data-nav="operations">Open operator workbench</button>')+
 stats()+'<div class="command-ribbon"><span><b>'+needs.length+'</b> Human approvals pending</span><span><b>'+exceptions.length+'</b> Cases needing attention</span><span><b>'+ap.length+'</b> AP handovers</span><span><b>'+cs.reduce((n,c)=>n+c.events.length,0)+'</b> Recorded transitions</span></div>'+
 processGraph+agentLane+'<div class="command-two"><section class="card wide-panel"><div class="panel-headline"><h2>Regional operations</h2><span class="counter">Actual demonstration cases</span></div><div class="command-regions">'+regionBox("APAC")+regionBox("EMEA")+'</div></section>'+
 '<section class="card wide-panel"><div class="panel-headline"><h2>Human decision queue</h2><span class="counter">'+needs.length+' pending</span></div><p class="muted tiny">A human decision appears only when the deterministic escalation gate pauses execution. Click a case to inspect the decision and evidence.</p>'+hitl+'</section></div>'+
 '<section class="card wide-panel command-register"><div class="panel-headline"><div><h2>Live case orchestration board</h2><p class="muted tiny">Status, responsible owner and last recorded event; AI specialists are suggestions, not running workers.</p></div><button class="outline mini" data-nav="twin">Inspect execution twin</button></div><div class="command-table-head"><span>CASE / REGION</span><span>EXECUTION STATE</span><span>OWNER / ADVISORY ROUTE</span><span>OPEN EXPOSURE</span></div>'+line+'</section>'+
 '<div class="command-bottom-note">Command view is a projection of the canonical case event journal. No elapsed processing time, Gmail intake, persistent agent run or real AP posting is implied.</div>';
}
function renderTwin(){
 const cs=all(),selected=getCase(),events=cs.flatMap(c=>c.events),counts={};
 for(const e of events)counts[e.type]=(counts[e.type]||0)+1;
 const steps=[["Source intake","INTAKE"],["Evidence validated","VALIDATE"],["Debit issued","ISSUE_MOCK_DEBIT"],["Vendor outcome","VENDOR_ACCEPT"],["Disputes raised","OPEN_DISPUTE"],["AP handover","HANDOVER_AP"]];
 const count=key=>key==="VENDOR_ACCEPT"?events.filter(e=>["VENDOR_ACCEPT","VENDOR_PARTIAL"].includes(e.type)).length:counts[key]||0;
 root.innerHTML=heading("Process execution twin","All figures below are computed from the recorded scenario event journal, not animated or estimated.","<button class=\"outline\" data-nav=\"operations\">Open case workspace</button>")+
 '<div class="stats-grid">'+[
  ["Executed case events",events.length,"Actual recorded events, demonstration cases"],["Human review entries",(counts.OPEN_REVIEW||0)+(counts.REOPEN_REVIEW||0),"Approvals appear only on escalation"],["Dispute branches",counts.OPEN_DISPUTE||0,"Recorded vendor rejection paths"],["Handover events",counts.HANDOVER_AP||0,"Operational AP-ready events"]
 ].map(([a,b,d])=>'<div class="stat-card"><small>'+esc(a)+'</small><strong>'+esc(b)+'</strong><div class="stat-foot">'+esc(d)+'</div></div>').join("")+'</div>'+
 '<div class="card wide-panel" style="margin-bottom:16px"><div class="panel-headline"><h2>Observed stage activity</h2><span class="status-chip wait">Recorded counts</span></div><div class="large-process">'+steps.map(([label,k],i)=>'<div class="flow-step done"><span class="flow-number">'+(i+1)+'</span><strong>'+esc(label)+'</strong><small class="flow-count">'+count(k)+'</small><small>Event-backed transitions</small></div>').join("")+'</div><div class="flow-branch active"><span><b>↳ Exception route</b> &nbsp; Cases branch only when rule, evidence, response or threshold requires it.</span><span>'+esc((counts.RULE_HOLD||0)+(counts.OPEN_DISPUTE||0)+(counts.OPEN_REVIEW||0))+' recorded exception entries</span></div></div>'+
 '<div class="section-grid"><section class="card wide-panel"><div class="panel-headline"><h2>Case event replay</h2><select id="twinSelect" aria-label="Select case for replay" style="padding:9px;border:1px solid #d7e4e8;border-radius:7px">'+cs.map(c=>'<option value="'+esc(c.key)+'" '+(c.key===selected.key?"selected":"")+'>'+esc(c.id+" — "+c.vendor)+'</option>').join("")+'</select></div><div class="micro">CURRENT CASE FLOW</div><div style="margin:13px 0 20px">'+stageRail(selected)+branch(selected)+'</div>'+inspector(selected)+'</section><section class="card wide-panel"><div class="panel-headline"><h2>Event sequence</h2><span class="counter">'+selected.events.length+' recorded</span></div><div style="max-height:650px;overflow:auto">'+(selected.events.length?eventRows(selected):'<div class="empty-state">No journal entries.</div>')+'</div></section></div>';
}
function renderOutputs(){
 const cases=all().filter(c=>c.states?.ap==="HANDED_OVER"&&c.apPacket);
 if(state.ledgerToken)for(const item of cases){if(!Object.prototype.hasOwnProperty.call(state.linkedPosting,item.id)){state.linkedPosting[item.id]={loading:true};loadLinkedCaseData(item,"posting");}}
 const rows=cases.map(c=>'<tr><td><button class="text-link" data-case="'+esc(c.key)+'">'+esc(c.id)+'</button><small class="table-muted">'+esc(c.vendor+' · '+c.region+'/'+c.country)+'</small></td><td>'+esc(c.apPacket?.claimRef||c.apPacket?.debitRef||"Synthetic output")+'</td><td>'+esc(money(c.money.acceptedMinor,c.money.currency))+'</td><td>'+chip(c.status)+'</td><td><span class="status-chip '+(state.linkedPosting[c.id]?.status==="MOCK_POSTED"?"success":"wait")+'">'+(state.linkedPosting[c.id]?.status==="MOCK_POSTED"?"Mock posted · no external ERP":"Prepared · not posted")+'</span></td><td><button class="outline" data-export-case="'+esc(c.key)+'">Download AP package</button></td></tr>').join("");
 root.innerHTML=heading("AP-ready outputs","Versioned demonstration outputs. AP is a consumer; vendor debit does not post or reconcile the ledger.",'<button class="outline" data-nav="operations">Open cases</button>')+stats()+
 '<section class="card wide-panel"><div class="panel-headline"><div><h2>Output register</h2><p class="muted tiny">Only demonstration cases that reached the AP handover gate are listed.</p></div><span class="status-chip wait">'+cases.length+' prepared</span></div>'+
 (cases.length?'<div class="table-scroll"><table class="output-table"><thead><tr><th>Case and vendor</th><th>Output reference</th><th>Accepted amount</th><th>Case status</th><th>Finance boundary</th><th>Action</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<div class="empty-state">No AP-ready outputs yet. Complete a vendor acceptance or partial acceptance in a demonstration case, then return here.</div>')+
 '<p class="muted tiny">All files are JSON exports for demonstration; they are not evidence of actual vendor acceptance, ERP posting or cash settlement.</p></section>';
}
function renderAgents(){
 root.innerHTML=heading("Agent directory","Nine specialist personas · explicit on-demand proposals, never autonomous financial authority.","<button class=\"outline\" data-nav=\"operations\">Open case workspace</button>")+
 '<div class="card wide-panel" style="margin-bottom:17px"><strong>How the multiagent system works</strong><p class="muted tiny" style="margin:9px 0 0">Case-level agents are requested explicitly from Agent analysis. The runtime also recommends evidence and dispute specialists at defined holds. Routine debits do not call AI. Proposals cannot change state, approve exceptions or post to AP. A model provider is optional and must be configured securely.</p></div>'+
 '<div class="agent-grid">'+state.personas.map((p,i)=>'<article class="agent-card"><span class="index">0'+(i+1)+'</span><div class="micro">'+esc(p.stage)+' · '+esc(p.id.toUpperCase())+'</div><h3>'+esc(p.name)+'</h3><p>'+esc(p.mandate)+'</p><div class="agent-meta"><b>Deliverable</b><br>'+esc(p.deliverable)+'<br><br><b>Handoff</b><br>'+esc(p.handoff)+'<br><br><b>Prohibited</b><br>'+esc(p.forbidden.join(" · "))+'</div></article>').join("")+'</div>';
}
function segments(){
 const cs=all().filter(c=>c.key!=="CUSTOM"),counts={APAC:cs.filter(c=>c.region==="APAC").length,EMEA:cs.filter(c=>c.region==="EMEA").length},ix={APAC:0,EMEA:0};
 return cs.map(c=>{
  const volumeTotal=c.region==="APAC"?state.lab.apac:state.lab.emea,group=counts[c.region],idx=ix[c.region]++;
  const volume=Math.floor(volumeTotal/group)+(idx<volumeTotal%group?1:0);
  const m=c.baselineMinutes||40,b={intake:Math.round(m*.2),validation:Math.round(m*.35),debit:Math.round(m*.15),communication:Math.round(m*.1),dispute:Math.round(m*.15)};
  b.handover=m-Object.values(b).reduce((a,x)=>a+x,0);
  const residual=Object.fromEntries(Object.keys(b).map(k=>[k,Math.round(b[k]*state.lab.residual/100*100)/100]));
  const review=c.hasHumanTask?0.4:0.08,rework=/DISPUTE/.test(c.type)?0.25:0.08;
  return {id:c.id,region:c.region,vendor:c.vendor,type:c.type,volume,baseline:b,residual,reviewRate:review,reviewMinutes:8,reworkRate:rework,reworkMinutes:12,supportMinutes:1};
 });
}
function renderLab(){
 const f=state.forecast;
 root.innerHTML=heading("Productivity & value lab","Illustrative case mix and effort model; AP labor excluded. This is a forecast, not an Ingram benefit claim.")+
 '<div class="lab-layout"><section class="card wide-panel"><h2>Scenario assumptions</h2><p class="muted tiny">Edit volumes and residual time; the engine recomputes weighted manual effort, reviews and rework.</p>'+
 '<div class="form-row"><label for="apacVolume">Illustrative APAC cases</label><input id="apacVolume" type="number" min="0" max="1000000" value="'+state.lab.apac+'"></div>'+
 '<div class="form-row"><label for="emeaVolume">Illustrative EMEA cases</label><input id="emeaVolume" type="number" min="0" max="1000000" value="'+state.lab.emea+'"></div>'+
 '<div class="form-row"><label for="residualPercent">Residual manual effort per stage (%)</label><input id="residualPercent" type="number" min="1" max="100" value="'+state.lab.residual+'"><small>Reviews, rework and support are added separately; not hidden in residual effort.</small></div>'+
 '<button class="primary" data-action="CALCULATE_LAB">Recalculate scenario</button><div class="lab-note">Source: seven explicitly demonstration case archetypes. EMEA mix is illustrative, not a confirmed dispute rate or volume. The 52% productivity-uplift target is not 52% labor hours saved.</div></section>'+
 '<section class="card wide-panel"><div class="panel-headline"><h2>Weighted productivity forecast</h2><span class="status-chip wait">Assumption-based</span></div><div id="labResults">'+(f?labResults(f):'<div class="empty-state">Computing weighted forecast from the shared model…</div>')+'</div></section></div>';
 if(!f&&!state.forecastBusy)refreshForecast();
}
function labResults(f){
 const fmt=n=>new Intl.NumberFormat("en-US",{maximumFractionDigits:1}).format(n);
 const pct=n=>n===null?"Not bounded":(n*100).toFixed(1)+"%";
 return '<div class="lab-summary">'+[
 ["Baseline hours",fmt(f.baselineHours),"blue"],["Future human hours",fmt(f.futureHours),"green"],["Productivity uplift",pct(f.productivityUplift),f.targetMet?"green":"warn"]
 ].map(([a,b,cl])=>'<div><div class="micro">'+esc(a)+'</div><div class="lab-number '+cl+'">'+esc(b)+'</div></div>').join("")+'</div><hr class="divider"><div class="detail-pair"><span>Modeled cases</span><strong>'+esc(f.volume)+'</strong></div><div class="detail-pair"><span>Equivalent labor-hour reduction</span><strong>'+esc(pct(f.effortReduction))+'</strong></div><div class="detail-pair"><span>Illustrative uplift target</span><strong>'+esc(pct(f.targetUplift))+'</strong></div><div class="detail-pair"><span>Effort reduction equivalent to 52% uplift</span><strong>'+esc(pct(f.targetEquivalentEffortReduction))+'</strong></div><div class="detail-pair"><span>AP labor included</span><strong>No</strong></div><h3 style="margin:20px 0 11px">Forecast hours by region</h3>'+
 ["APAC","EMEA"].map(r=>{const d=f.byRegion[r],base=d.baselineMinutes/60,future=d.futureMinutes/60;return '<div style="margin:14px 0"><div class="detail-pair"><span>'+r+' · '+d.volume+' cases</span><strong>'+fmt(base)+'h → '+fmt(future)+'h</strong></div><div class="bar-track"><div class="bar-fill" style="width:'+Math.min(100,Math.max(0,base?future/base*100:0))+'%"></div></div></div>';}).join("")+
 '<div class="lab-note">'+esc(f.assumptions)+'</div>';
}
async function refreshForecast(){
 state.forecastBusy=true;try{const result=await request("/api/workbench",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"FORECAST",segments:segments()})});state.forecast=result;if(state.page==="productivity")renderLab();}catch(e){notice(e.message,true);const container=$("#labResults");if(container)container.textContent="Forecast unavailable: "+e.message;}finally{state.forecastBusy=false;}
}
function render(){
 updateRoleNav();
 if(state.page==="disputes"&&state.remoteCase&&!state.remoteCase.previewScope){
  const selected=state.gmailCases.find(x=>x.case_id===state.remoteCase.case_id);
  const claimType=selected?.claimType||state.remoteCase.claimType||
   state.remoteCase.execution?.candidate?.claimType||state.remoteCase.twin?.taskSnapshot?.execution?.batch?.claimType||state.remoteCase.twin?.taskSnapshot?.execution?.candidate?.claimType;
  if(!["IMEI_DISPUTE","RETURN"].includes(claimType)&&
    !/DISPUTE|HITL_CORRELATION/.test(state.remoteCase.execution?.stage||state.remoteCase.status||""))
   state.remoteCase=null;
 }
 if(state.page==="disputes"&&!isDisputeCase(getCase())){const first=all().find(isDisputeCase);if(first)state.selected=first.key;}
  if(state.page==="exceptions"&&!hasException(getCase()||{})){const first=all().find(hasException);if(first)state.selected=first.key;}
 if(state.demoLoaded&&!all().length&&!(state.remoteCase&&["case360","operations","disputes","exceptions","command"].includes(state.page))&&["command","operations","disputes","exceptions"].includes(state.page)){
  setHeading();root.innerHTML=heading("All active work completed","No active demonstration cases. Closed cases remain in Case 360° history.")+
  '<section class="card wide-panel"><h2>Zero active demonstration cases</h2><button class="outline" data-action="OPEN_DEMO_HISTORY">View historical cases</button></section>'+gmailCaseCards();
  return;
 }
 if(state.remoteCase&&!state.remoteCase.previewScope&&["operations","disputes","exceptions"].includes(state.page)){
  setHeading();root.innerHTML=heading("Case execution workbench","One persisted case · one workflow · source evidence, recorded actions and human decisions")+
   '<div class="queue-shell remote-queue-shell">'+remoteCaseQueue()+gmailOperationalWorkbench()+"</div>";return;
 }
 if(!state.demoLoaded&&!(state.remoteCase&&["case360","operations","disputes","exceptions","command"].includes(state.page))&&["command","operations","disputes","case360","exceptions"].includes(state.page)){
  setHeading();
  root.innerHTML=heading(state.page==="case360"?"Case 360°":"Vendor Debit Operations","No demonstration scenarios loaded. Gmail cases are retrieved independently from PostgreSQL.")+
  '<section class="card wide-panel"><h2>Operational case queue</h2><p class="muted tiny">No demonstration scenarios are loaded. Any intake channel uses the same case processing engine.</p><div class="section-actions"><button class="outline" data-action="OPEN_MANUAL_CASE">+ Create manual case</button><button class="outline" data-action="LOAD_DEMO_SCENARIOS">Load seven demonstration cases</button><button class="outline" data-action="CONNECT_SHARED_LEDGER">Connect shared ledger</button><a class="outline" href="/vendor-debit/demo/communications.html">Open Gmail intake</a></div></section>'+manualCaseCreationForm()+gmailCaseCards(state.page==="exceptions")+sharedIntakeCaseCards(state.page==="exceptions")+gmailOperationalWorkbench()+demoCommunicationCards(state.page==="exceptions")+(state.page==="case360"?demoHistoryCards():"");
  return;
 }
 if(!state.demoLoaded&&state.remoteCase&&["operations","disputes","exceptions","command"].includes(state.page)){
  setHeading();root.innerHTML=heading("Vendor Debit case workbench","Source evidence, agent execution, human handoff and next action")+
  gmailCaseCards(state.page==="exceptions")+gmailOperationalWorkbench();return;
 }
 if(!state.order.length&&!(state.remoteCase&&state.page==="case360")){root.innerHTML='<div class="empty-state"><h2>No cases available</h2><p>Check the workflow API.</p></div>';return;}
 setHeading();
 if(state.page==="command")renderCommand();
 else if(state.page==="operations"||state.page==="exceptions")renderOperations();
  else if(state.page==="disputes")renderDisputes();
  else if(state.page==="case360")renderCase360();
  else if(state.page==="manager")renderManager();
  else if(state.page==="platform")renderPlatform();
 else if(state.page==="twin")renderTwin();
 else if(state.page==="outputs")renderOutputs();
 else if(state.page==="productivity")renderLab();
 else renderAgents();
 if(["command","operations","disputes","exceptions","manager"].includes(state.page))root.insertAdjacentHTML("afterbegin",gmailCaseCards(state.page==="exceptions")+sharedIntakeCaseCards(state.page==="exceptions")+demoCommunicationCards(state.page==="exceptions"));
}
function renderQueueList(){
 const n=$("#caseList");if(!n)return;
 const cs=all().filter(caseFiltered);n.innerHTML=cs.length?cs.map(caseRow).join(""):'<div class="empty-state">No cases match these filters.</div>';
 const count=$("#queueCount");if(count)count.textContent=cs.length+" cases";
}
function openModal(code){
 const c=getCase();if(!c)return;
 const isVendor=["ACCEPT","REJECT","PARTIAL"].includes(code),isReview=["SUP_APPROVE","SUP_REJECT"].includes(code),isCorrection=["ADD_CONFIRMATION","RECONCILE_IMEI","FIX_AGREEMENT"].includes(code),isAssign=code==="REASSIGN";
 if((isReview||isAssign)&&state.role!=="supervisor"){notice("Switch the selected persona to Supervisor before this action.",true);return;}
 let title="",explain="",fields="";
 if(isVendor){
  title=code==="ACCEPT"?"Record vendor acceptance":code==="REJECT"?"Record vendor rejection":"Record partial acceptance";
  explain="This is a simulated vendor outcome. Provide a source reference; no actual vendor is contacted.";
  fields='<div class="form-row"><label for="responseRef">Vendor response reference</label><input id="responseRef" name="reference" required maxlength="120" pattern=".{3,120}" value="'+esc("SIM-"+c.key+"-RESPONSE-"+((state.actions[c.key]||[]).length+1))+'"></div>';
  if(code==="PARTIAL")fields+='<div class="form-row"><label for="acceptedValue">Accepted amount ('+esc(c.money.currency)+')</label><input id="acceptedValue" name="accepted" type="number" step="0.01" min="0.01" max="'+esc((c.money.claimMinor/100).toFixed(2))+'" value="'+esc((c.money.claimMinor*.4/100).toFixed(2))+'" required><small>Unaccepted amount stays open; no financial settlement is claimed.</small></div>';
 }else if(isReview){
  title=code==="SUP_APPROVE"?"Approve exception":"Reject exception";
  explain="The reviewer decision is journaled as a demonstration supervisor action. Approval does not establish vendor agreement or settle funds.";
  fields='<div class="form-row"><label for="rationale">Review rationale</label><textarea id="rationale" name="rationale" required minlength="6" maxlength="300" placeholder="Evidence reviewed and reason for this decision"></textarea></div>';
 }else if(isCorrection){
  title=code==="RECONCILE_IMEI"?"Simulate verified IMEI correction":code==="FIX_AGREEMENT"?"Correct agreement mapping":"Add vendor confirmation";
  explain="This action modifies only this illustrative source fixture, journals the rationale and revalidates. No real Ingram records are changed.";
  fields='<div class="form-row"><label for="rationale">Source correction rationale</label><textarea id="rationale" name="rationale" required minlength="6" maxlength="300" placeholder="Describe the scenario source evidence reviewed"></textarea></div>';
 }else if(isAssign){
  title="Reassign case";explain="Supervisor-only demonstration reassignment. The current work queue and audit history will update.";
  fields='<div class="form-row"><label for="ownerName">New owner</label><input id="ownerName" name="owner" value="Demo Vendor Specialist" required maxlength="70"></div><div class="form-row"><label for="rationale">Reassignment rationale</label><textarea id="rationale" name="rationale" required minlength="6" maxlength="300"></textarea></div>';
 }else if(code==="RESET_ALL"){
  title="Reset this browser session?";explain="All simulated case actions will be cleared. The seven source fixtures will be reloaded in their initial states.";fields="";
 }else return;
 modalHost.innerHTML='<div class="modal-backdrop"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle"><h2 id="modalTitle">'+esc(title)+'</h2><p>'+esc(explain)+'</p><form id="actionForm" data-code="'+esc(code)+'">'+fields+'<div class="modal-footer"><button type="button" class="subtle" data-action="CLOSE_MODAL">Cancel</button><button type="submit" class="'+(code==="SUP_REJECT"?"danger-btn":"primary")+'">'+esc(code==="RESET_ALL"?"Reset session":"Confirm simulated action")+'</button></div></form></div></div>';
 const field=modalHost.querySelector("input,textarea");if(field)field.focus();
}
function closeModal(){modalHost.innerHTML="";}
async function submitModal(event){
 event.preventDefault();
 const form=event.target,code=form.dataset.code,c=getCase(),data=new FormData(form);
 const rationale=String(data.get("rationale")||"").trim();
 if(code==="RESET_ALL"){closeModal();const response=await request("/api/workbench");state.actions={};state.batches={};state.cases=Object.fromEntries(response.cases.map(x=>[x.key,x]));state.order=response.cases.map(x=>x.key);state.selected="S1";state.agentResults={};state.page="operations";state.tab="overview";state.forecast=null;render();notice("Session reset to demonstration seed.");return;}
 let action;
 if(["ACCEPT","REJECT","PARTIAL"].includes(code)){
  action={type:"VENDOR",outcome:code==="ACCEPT"?"ACCEPT":code==="REJECT"?"REJECT":"PARTIAL",reference:String(data.get("reference")||"").trim()};
  if(code==="PARTIAL"){const val=String(data.get("accepted")||"");if(!/^\d+(\.\d{1,2})?$/.test(val))throw Error("Enter an amount with at most two decimals.");action.acceptedMinor=Math.round(Number(val)*100);}
 }else if(["SUP_APPROVE","SUP_REJECT"].includes(code))action={type:"SUPERVISOR",approved:code==="SUP_APPROVE",rationale};
 else if(["ADD_CONFIRMATION","RECONCILE_IMEI","FIX_AGREEMENT"].includes(code))action={type:"CORRECT",mode:code,rationale};
 else if(code==="REASSIGN")action={type:"REASSIGN",owner:String(data.get("owner")||"").trim(),rationale};
 else throw Error("Unsupported action");
 if(rationale&&rationale.length<6)throw Error("Provide a meaningful rationale.");
 const prior=state.actions[c.key]||[],actions=[...prior,action];
 const next=await request("/api/workbench",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:c.key,actions,batch:state.batches[c.key]})});
 if(state.ledgerToken&&c.key!=="CUSTOM"){
  const stored=await request("/api/case-ledger",{method:"POST",headers:ledgerHeaders(),body:JSON.stringify({type:"SYNTHETIC_REPLAY",key:c.key,actions,expectedRevision:state.savedRevisions[c.key]||0})});
  state.savedRevisions[c.key]=Number(stored.replayRevision);state.savedCases[c.key]={caseId:c.id,key:c.key,replayRevision:Number(stored.replayRevision)};
 }
 state.actions[c.key]=actions;state.cases[c.key]=next;saveDemoHistory();delete state.agentResults[c.key];delete state.linkedMessages[c.id];delete state.linkedOutputs[c.id];delete state.linkedPosting[c.id];state.eventIndex=null;state.forecast=null;closeModal();render();notice(state.ledgerToken?"Case action committed to shared ledger.":"Synthetic event executed and case twin updated.");
}
function downloadAP(c){
 if(!c.apPacket){notice("AP-ready output not available.",true);return;}
 const blob=new Blob([JSON.stringify(c.apPacket,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="synthetic-ap-"+c.id.replace(/[^\w-]/g,"-")+".json";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);notice("Synthetic AP package exported. No financial posting.");
}
async function runAgent(c,overrideAgent){
 if(c.key==="CUSTOM"){notice("Custom uploaded records are not sent to external models in this demo.",true);return;}
 const selected=c.advisory[0],agent=overrideAgent||selected?.key||(c.status==="AWAIT_VENDOR"?"communication":null);
 if(!agent){notice("No agent action scheduled for this process step.");return;}
 const persona=state.personas.find(p=>p.id===agent);
 const input=JSON.stringify({synthetic:true,caseId:c.id,region:c.region,vendor:c.vendor,claimType:c.type,ruleId:c.ruleId,state:c.states,sourceRefs:c.documents.filter(d=>d.present).map(d=>d.ref),blocker:c.blocker,task:selected?.reason||"DRAFT_UNSENT_FOLLOW_UP"});
 if(input.length>12000){notice("Agent context exceeds demonstration input limit.",true);return;}
 const headers={"Content-Type":"application/json"};
 if(state.ledgerToken)headers.Authorization="Bearer "+state.ledgerToken;
 const response=state.ledgerToken?await request("/api/agents",{method:"POST",headers,body:JSON.stringify({agent,input})}):{mode:"DETERMINISTIC_FALLBACK",reason:"OPERATOR_NOT_CONNECTED",proposal:{summary:"Connect the shared demo ledger to request model analysis. Until then, use deterministic case evidence and the human work queue.",findings:[],nextActions:["Connect shared ledger","Inspect source evidence and operating rules"]},appliedActions:[],requiresHumanReview:true};

 state.agentResults[c.key]={...response,persona:persona?.name||agent};render();notice(response.mode==="AI_PROPOSAL"?"Agent proposal received. No case action applied.":state.ledgerToken?"Model unavailable. Deterministic no-action fallback.":"Demo operator not connected. Deterministic no-action fallback.");
}
async function runTrackedAgent(c,agent){
 if(!state.ledgerToken)throw Error("Connect the shared demo ledger before running a tracked agent.");
 if(c.key==="CUSTOM"||!state.personas.some(p=>p.id===agent))throw Error("Tracked agents require a seeded demonstration case and valid specialist.");
 await saveSharedCase(c);
 const runKey="AG-"+c.key+"-"+agent+"-"+state.savedRevisions[c.key];
 if(runKey.length>40)throw Error("Tracked task key too long.");
 const task=await request("/api/case-ledger",{method:"POST",headers:ledgerHeaders(),body:JSON.stringify({type:"RUN_AGENT",caseId:c.id,agentId:agent,runKey})});
 const persona=state.personas.find(p=>p.id===agent);
 state.agentResults[c.key]={persona:persona?.name||agent,mode:task.state==="COMPLETED"?"AI_PROPOSAL":"DETERMINISTIC_FALLBACK",reason:task.reason||null,proposal:task.result?{summary:task.result.summary||"Advisory work recorded",findings:task.result.findings||[],nextActions:task.result.nextActions||[]}:{summary:"Agent task "+String(task.state||"HELD")+" · human review is required.",findings:[],nextActions:["Review this task in the shared case ledger before resuming."]},tracked:true,taskId:task.taskId};
 state.tab="agent";render();
 notice(task.state==="COMPLETED"?"Agent task recorded in shared journal.":"Agent task held for human review. No business action applied.");
}
async function importExcel(file){
 if(!file||file.size>1000000||!/\.xlsx$/i.test(file.name))throw Error("Select a .xlsx workbook up to 1 MB.");
 const buffer=await file.arrayBuffer(),bytes=new Uint8Array(buffer);let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 const data=await request("/api/import-excel",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({base64:btoa(binary)})});
state.lastImportChannel="EXCEL";state.batches.CUSTOM=data.batch;state.actions.CUSTOM=[];state.cases.CUSTOM=data.case;state.order=["CUSTOM",...state.order.filter(x=>x!=="CUSTOM")];state.selected="CUSTOM";state.page="operations";state.tab="documents";state.eventIndex=null;state.forecast=null;render();notice("Excel case processed by the canonical workflow. Session-only demonstration intake.");
}
async function importJSON(file){
 if(!file||file.size>30000)throw Error("Only demonstration structured JSON files up to 30 KB are allowed.");
 const text=await file.text();let batch;try{batch=JSON.parse(text);}catch{throw Error("Invalid JSON file.");}
 const result=await request("/api/workbench",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:"CUSTOM",batch,actions:[]})});
 state.lastImportChannel="MANUAL";state.batches.CUSTOM=batch;state.actions.CUSTOM=[];state.cases.CUSTOM=result;state.order=["CUSTOM",...state.order.filter(x=>x!=="CUSTOM")];state.selected="CUSTOM";state.page="operations";state.tab="documents";state.eventIndex=null;state.forecast=null;render();notice("Synthetic structured case imported. This browser session is not persisted.");
}
async function handleAction(code){
 if(code==="RETRY"){location.reload();return;}
 if(code==="REVIEW_DEMO_CASE"||code==="CLOSE_DEMO_CASE"){await syntheticClosure(code);return;}
 if(code==="OPEN_DEMO_HISTORY"){state.page="case360";render();return;}
 if(code==="LOAD_DEMO_SCENARIOS"){state.demoLoaded=true;saveDemoHistory();render();notice("Seven demonstration scenarios loaded.");return;}
 if(code==="REVIEW_DEMO_MESSAGE_CASE"){previewMessageAction("review");return;}
 if(code==="CLOSE_DEMO_MESSAGE_CASE"){previewMessageAction("close");return;}
 if(code==="ACTIVATE_COMMON_CASE"){
  const selected=state.remoteCase;
  if(!selected?.mailboxScope||selected.execution)throw Error("Select an existing Gmail case that has not started standard processing.");
  if(!window.confirm("Start common processing on this existing Gmail case? Original source records and previous reviews will be retained."))return;
  const result=await request("/api/gmail-oauth/workstep",{
   method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({caseId:selected.case_id,decision:{type:"REGISTER_COMMON_EXECUTION"}})});
  await loadGmailCases();await loadRemoteCase(selected.case_id);state.page="operations";render();
  notice("Common processing activated. Stage: "+result.stage);return;
 }
 if(code==="OPEN_MANUAL_CASE"){
  if(!state.ledgerToken)throw Error("Connect the authorized shared ledger to register persistent manual cases.");
  state.manualCreate=true;state.manualDraftId="VD-"+crypto.randomUUID();
  state.page="operations";render();return;
 }
 if(code==="CANCEL_MANUAL_CASE"){state.manualCreate=false;render();return;}
 if(code==="SUBMIT_MANUAL_INTAKE_HOLD"){
  if(!state.manualCreate||!state.manualDraftId||!state.ledgerToken)throw Error("Start authorized manual case creation first.");
  const value=id=>String(document.getElementById(id)?.value||"").trim();
  const vendor=value("commonVendor"),claimType=value("commonClaimType"),country=value("commonCountry").toUpperCase(),
   rationale=value("commonEvidenceRationale");
  if(vendor.length<3||country.length!==2||rationale.length<12)
   throw Error("Provide vendor, two-letter country and at least 12 characters of source context.");
  if(!window.confirm("Register an incomplete case? It will remain on human intake hold until source documents are verified."))return;
  const id=state.manualDraftId;
  const result=await request("/api/case-ledger",{
   method:"POST",headers:ledgerHeaders(),
   body:JSON.stringify({type:"CREATE_CASE",channel:"MANUAL",caseId:id,
    sourceId:"MANUAL-INCOMPLETE-"+id,batch:null,
    candidate:{vendor,claimType,country,sourceNotes:rationale},verifiedSourceRefs:[]})});
  state.manualCreate=false;await loadSharedCases();await loadRemoteCase(id);state.page="operations";render();
  notice("Manual case created on "+result.stage+". An assigned human must supply evidence before AI validation.");return;
 }
 if(code==="SUBMIT_MANUAL_CASE"){
  if(!state.manualCreate||!state.manualDraftId||!state.ledgerToken)throw Error("Start authorized manual case creation first.");
  const extracted=readVerifiedTradeBatch(state.manualDraftId);
  const rationale=String(document.getElementById("commonEvidenceRationale")?.value||"").trim();
  if(rationale.length<12)throw Error("Enter a source provenance rationale of at least 12 characters.");
  const verified=document.getElementById("manualVerifiedSourceRefs")?.checked===true;
  const result=await request("/api/case-ledger",{
   method:"POST",headers:ledgerHeaders(),
   body:JSON.stringify({type:"CREATE_CASE",channel:"MANUAL",caseId:state.manualDraftId,
    sourceId:"MANUAL-ENTRY-"+state.manualDraftId,batch:extracted.batch,
    verifiedSourceRefs:verified?extracted.verifiedSourceRefs:[],notes:rationale})});
  const id=state.manualDraftId;state.manualCreate=false;
  await loadSharedCases();await loadRemoteCase(id);state.page="operations";render();
  notice("Case "+id+" registered. Common engine stage: "+result.stage);return;
 }
 if(code==="COMMON_RESUME_EVIDENCE"){
  const r=state.remoteCase;if(!r?.execution)throw Error("Common processing unavailable.");
  const body=readVerifiedTradeBatch(r.case_id);
  const rationale=String(document.getElementById("commonEvidenceRationale")?.value||"").trim();
  if(rationale.length<12)throw Error("Evidence verification rationale must be at least 12 characters.");
  await commonCaseDecision({type:"CORRECT_EVIDENCE",rationale,...body});return;
 }
 if(code==="COMMON_REQUEST_EVIDENCE"){
  const rationale=window.prompt("Identify the source evidence to request (minimum 12 characters)","");
  if(!rationale)return;await commonCaseDecision({type:"REQUEST_EVIDENCE",rationale});return;
 }
 if(code==="COMMON_NO_CLAIM"){
  const rationale=window.prompt("Record why no debit claim is required (minimum 12 characters)","");
  if(!rationale)return;
  if(!window.confirm("Record no-claim disposition without financial posting?"))return;
  await commonCaseDecision({type:"NO_CLAIM_REQUIRED",rationale});return;
 }
 if(code==="COMMON_CORRECT_DISPUTE"){
  const current=state.remoteCase;
  if(current?.execution?.stage!=="DISPUTE_INVESTIGATION")throw Error("No dispute correction work item is active.");
  const kind=window.prompt("Correction type: IMEI or AGREEMENT","IMEI");
  if(!kind)return;
  const ref=window.prompt("Verified source document ID supporting this correction","");
  if(!ref?.trim()||ref.trim().length<3)throw Error("Provide an actual source document ID.");
  const rationale=window.prompt("Explain the discrepancy, verified correction, and supporting evidence","");
  if(!rationale?.trim()||rationale.trim().length<12)throw Error("Correction rationale must be at least 12 characters.");
  let patch;
  if(kind.trim().toUpperCase()==="IMEI"){
   const device=window.prompt("Verified device IMEI from the source document","");
   const vendor=window.prompt("Verified vendor IMEI from the source document","");
   const returned=window.prompt("Verified return IMEI from the source document","");
   if(!device||!vendor||!returned)throw Error("All verified IMEI sources must be provided.");
   patch={identifiers:{deviceIMEI:device.trim(),vendorIMEI:vendor.trim(),returnIMEI:returned.trim()}};
  }else if(kind.trim().toUpperCase()==="AGREEMENT"){
   const agreement=window.prompt("Verified agreement reference","");
   if(!agreement?.trim())throw Error("Agreement reference is required.");
   patch={agreement:agreement.trim()};
  }else throw Error("Choose IMEI or AGREEMENT.");
  await commonCaseDecision({type:"CORRECT_DISPUTE",patch,sourceRefs:[ref.trim()],rationale:rationale.trim()});return;
 }
 if(code==="COMMON_CLOSE_OPERATIONAL"){
  const rationale=window.prompt("Operational closure evidence and rationale (minimum 12 characters)","");
  if(!rationale)return;
  if(!window.confirm("Close this case operationally? External AP settlement remains unconfirmed."))return;
  await commonCaseDecision({type:"CLOSE_OPERATIONAL_CASE",rationale:rationale.trim()});return;
 }
 if(code==="COMMON_SUPERVISOR_APPROVE"||code==="COMMON_SUPERVISOR_REJECT"){
  const c=state.remoteCase;
  if(!c?.execution||!state.ledgerToken)throw Error("Supervisor-authorized shared ledger is required.");
  const approve=code==="COMMON_SUPERVISOR_APPROVE";
  const rationale=window.prompt((approve?"Approval":"Rejection")+" evidence and control rationale (minimum 12 characters)","");
  if(!rationale)return;
  const result=await request("/api/case-ledger",{
   method:"POST",headers:ledgerHeaders(),
   body:JSON.stringify({type:"ADVANCE_CASE",caseId:c.case_id,action:{
    type:"SUPERVISOR_REVIEW",approved:approve,key:"SUPERVISOR-"+crypto.randomUUID(),
    expectedVersion:c.execution.version,rationale:rationale.trim()}})});
  await loadGmailCases();await loadRemoteCase(c.case_id);state.page="operations";render();
  notice("Supervisor decision recorded. Next stage: "+result.stage);return;
 }
 if(code==="COMMON_AUTHORIZE_POSTING"){await commonFinancePosting();return;}
 if(code==="COMMON_VENDOR_RESPONSE"){
  const outcome=window.prompt("Documented vendor outcome: ACCEPT, REJECT or PARTIAL","ACCEPT");
  if(!outcome)return;const normalized=outcome.trim().toUpperCase();
  if(!["ACCEPT","REJECT","PARTIAL"].includes(normalized))throw Error("Choose ACCEPT, REJECT or PARTIAL.");
  const reference=window.prompt("Actual vendor response document/reference ID","");
  if(!reference)return;const rationale=window.prompt("Evidence-based vendor response decision rationale","");
  if(!rationale)return;
  const extra=normalized==="PARTIAL"?{acceptedMinor:Number(window.prompt("Vendor accepted amount in minor currency units",""))}:{};
  await commonCaseDecision({type:"RECORD_VENDOR_RESPONSE",outcome:normalized,reference,rationale,...extra});return;
 }
 if(code==="RUN_GMAIL_AGENT"){await runGmailAgent();return;}
 if(code==="REVIEW_GMAIL_CASE"){await gmailCaseAction("review");return;}
 if(code==="CLOSE_GMAIL_CASE"){await gmailCaseAction("close");return;}
 if(code==="REFRESH_GMAIL_CASES"){await loadGmailCases();render();return;}
 if(code==="FILTER_GMAIL_CASES"){state.historyView=document.getElementById("gmailHistoryView")?.value||"active";state.historyFrom=document.getElementById("gmailHistoryFrom")?.value||"";state.historyTo=document.getElementById("gmailHistoryTo")?.value||"";state.historyQuery=String(document.getElementById("gmailHistoryQuery")?.value||"").trim().slice(0,120);render();return;}
 if(code==="SUGGEST_EMAIL"){await suggestCaseEmail();return;}
 if(code==="SEARCH_V4"){const field=document.getElementById("v4Query");state.v4Query=String(field?.value||"").trim().slice(0,120);render();return;}
 if(code==="SAVE_FOR_POSTING"){await saveSharedCase(getCase());delete state.linkedPosting[getCase().id];await loadLinkedCaseData(getCase(),"posting");return;}
 if(code==="AUTHORIZE_POSTING"){await postingDecision("authorize");return;}
 if(code==="COMMIT_MOCK_POSTING"){await postingDecision("commit");return;}
 if(code==="REFRESH_POSTING"){const cc=getCase();delete state.linkedPosting[cc.id];await loadLinkedCaseData(cc,"posting");return;}
  if(code==="LOAD_MORE_MESSAGES"){const c=getCase();if(c&&state.ledgerToken)await loadLinkedCaseData(c,"communication",true);return;}
  if(code==="CLOSE_GMAIL_WORKBENCH"){state.remoteCase=null;render();return;}
  if(code==="CLOSE_REMOTE_CASE"){state.remoteCase=null;state.page="case360";render();return;}
  if(code==="OPEN_CASE360"){state.page="case360";state.case360Tab="timeline";render();return;}
  if(code==="OPEN_DEBIT"){state.page="operations";state.tab="overview";render();return;}
  if(code==="OPEN_DISPUTE"){state.page="disputes";state.tab="overview";render();return;}
 const c=getCase();
 if(["ACCEPT","REJECT","PARTIAL","SUP_APPROVE","SUP_REJECT","ADD_CONFIRMATION","RECONCILE_IMEI","FIX_AGREEMENT","REASSIGN","RESET_ALL"].includes(code)){openModal(code);return;}
 if(code==="RESET_CASE"){
  // Preview-only reset; persisted append-only case history remains untouched and restorable.
  const next=await request("/api/workbench",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key:c.key,batch:state.batches[c.key],actions:[]})});state.actions[c.key]=[];state.cases[c.key]=next;delete state.agentResults[c.key];state.eventIndex=null;render();notice("Case reset to the demonstration starting state.");return;
 }
 if(code==="CONNECT_SHARED_LEDGER"){await connectSharedLedger();return;}
 if(code==="SYNC_SHARED"){if(!state.ledgerToken)throw Error("Connect case ledger first.");const count=await loadSharedCases();render();notice("Refreshed "+count+" shared case checkpoint(s).");return;}
 if(code==="SAVE_SHARED_CASE"){await saveSharedCase(c);return;}
 if(code==="RESTORE_SHARED_CASE"){await restoreSharedCase(c);return;}
 if(code==="EXPORT_AP"){downloadAP(c);return;}
 if(code==="SHOW_TWIN"){state.page="twin";state.eventIndex=null;render();return;}
 if(code==="AGENT"){await runAgent(c);return;}
 if(code==="RUN_SELECTED_AGENT"){const selected=$("#agentPersonaSelect");if(!selected)throw Error("Select a specialist.");await runAgent(c,selected.value);state.tab="agent";render();return;}
 if(code==="RUN_TRACKED_AGENT"){const selected=$("#agentPersonaSelect");if(!selected)throw Error("Select a specialist.");await runTrackedAgent(c,selected.value);return;}
 if(code==="CLOSE_MODAL"){closeModal();return;}
 if(code==="REGISTER_IMPORTED_CASE"){
  const batch=state.batches.CUSTOM;
  if(!batch||!state.ledgerToken)throw Error("Import a structured case and connect the shared ledger first.");
  const channel=state.lastImportChannel||"MANUAL";
  if(!window.confirm("Register this "+channel+" case for common agentic processing? Evidence must be verified before any financial step."))return;
  const result=await request("/api/case-ledger",{
   method:"POST",headers:ledgerHeaders(),
   body:JSON.stringify({type:"CREATE_CASE",channel,
    sourceId:channel+"-SUBMISSION-"+batch.caseId,caseId:batch.caseId,
    batch,verifiedSourceRefs:[]})});
  await loadSharedCases();await loadRemoteCase(batch.caseId);state.page="operations";render();
  notice("Case registered. Current processing stage: "+result.stage);
  return;
 }
 if(code==="IMPORT_JSON"){$("#jsonImport").click();return;}
 if(code==="IMPORT_EXCEL"){$("#excelImport").click();return;}
 if(code==="CALCULATE_LAB"){
  const a=Number($("#apacVolume").value),e=Number($("#emeaVolume").value),r=Number($("#residualPercent").value);
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(e)||a<0||e<0||a+e<=0||a>1000000||e>1000000||!Number.isFinite(r)||r<1||r>100)throw Error("Enter valid nonzero volumes and residual effort between 1% and 100%.");
  state.lab={apac:a,emea:e,residual:r};state.forecast=null;renderLab();return;
 }
}
async function boot(){
 try{
  const data=await request("/api/workbench");state.cases=Object.fromEntries(data.cases.map(c=>[c.key,c]));state.order=data.cases.map(c=>c.key);state.personas=data.personas;state.selected=state.cases.S1?"S1":state.order[0];
  try{
   state.demoLoaded=localStorage.getItem("vd-synthetic-loaded-v1")==="true";
   const saved=JSON.parse(localStorage.getItem("vd-synthetic-actions-v1")||"{}");
   if(saved&&typeof saved==="object"&&!Array.isArray(saved)){
    for(const key of state.order){
     const actions=saved[key];
     if(!Array.isArray(actions)||!actions.length||actions.length>24)continue;
     try{
      const replay=await request("/api/workbench",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({key,actions})});
      state.actions[key]=actions;state.cases[key]=replay;
     }catch{ /* Reject invalid local history; never substitute a fabricated case status. */ }
    }
   }
  }catch{state.demoLoaded=false;}
  try{const snap=JSON.parse(localStorage.getItem("vd-demo-communication-v1")||"null");if(snap?.version===1&&Array.isArray(snap.cases)&&snap.cases.length<=50&&Array.isArray(snap.decisions))state.demoCommunication=snap;}catch{}
  await loadGmailCases();render();const requested=new URLSearchParams(location.search).get("gmailCase");if(requested&&state.gmailCases.some(c=>c.case_id===requested))await loadRemoteCase(requested);else {const d=new URLSearchParams(location.search).get("demoCase");if(d&&state.demoCommunication?.cases?.some(c=>c.caseId===d))openDemoMessageCase(d);}
 }catch(e){root.innerHTML='<div class="card empty-state"><div class="empty-icon">◇</div><h3>Unable to open the case workspace</h3><p>'+esc(e.message)+'</p><p>The demo requires the connected server-side workflow API.</p><button class="outline" data-action="RETRY">Retry connection</button></div>';}
}
document.addEventListener("click",event=>{
 if(event.target.closest("#collapseNav")){const collapsed=document.body.classList.toggle("nav-collapsed");const toggle=document.getElementById("collapseNav");toggle.setAttribute("aria-expanded",String(!collapsed));toggle.setAttribute("aria-label",collapsed?"Expand left navigation":"Collapse left navigation");return;}
  const nav=event.target.closest("[data-nav]");if(nav){state.page=nav.dataset.nav;state.eventIndex=null;state.forecast=null;render();return;}
 const out=event.target.closest("[data-export-case]");if(out){const item=state.cases[out.dataset.exportCase];if(item)downloadAP(item);return;}
 const demoMail=event.target.closest("[data-demo-message-case]");if(demoMail){openDemoMessageCase(demoMail.dataset.demoMessageCase);return;}
 const demoHistory=event.target.closest("[data-demo-history]");if(demoHistory){state.selected=demoHistory.dataset.demoHistory;state.page="case360";state.remoteCase=null;render();return;}
 const row=event.target.closest("[data-case]");if(row){state.remoteCase=null;state.selected=row.dataset.case;if(["command","outputs"].includes(state.page))state.page="operations";state.tab="overview";state.eventIndex=null;render();return;}
 const em=event.target.closest("[data-email-action]");if(em){emailAction(em.dataset.emailAction,em.dataset.emailId).catch(err=>notice(err.message,true));return;}
  const work=event.target.closest("[data-gmail-workbench]");if(work){loadRemoteCase(work.dataset.gmailWorkbench).then(()=>{state.page="operations";render();}).catch(e=>notice(e.message,true));return;}
  const remote=event.target.closest("[data-remote-case]");if(remote){loadRemoteCase(remote.dataset.remoteCase).catch(e=>notice(e.message,true));return;}
  const c360tab=event.target.closest("[data-case360-tab]");if(c360tab){state.case360Tab=c360tab.dataset.case360Tab;state.eventIndex=null;render();return;}
  const tab=event.target.closest("[data-tab]");if(tab){state.tab=tab.dataset.tab;state.eventIndex=null;render();return;}
 const e=event.target.closest("[data-event]");if(e){state.eventIndex=Number(e.dataset.event);render();return;}
 const btn=event.target.closest("[data-action]");if(btn){handleAction(btn.dataset.action).catch(err=>notice(err.message,true));return;}
 if(event.target.classList.contains("modal-backdrop"))closeModal();
});
document.addEventListener("input",event=>{if(event.target.id==="caseSearch"){state.filter.query=event.target.value;renderQueueList();}});
document.addEventListener("change",event=>{
 if(event.target.matches("[data-posting-check]")){const cc=getCase(),status=state.linkedPosting[cc.id]||{},key=postingReviewKey(cc,status);state.postingVerifications[key]={...(state.postingVerifications[key]||{}),[event.target.dataset.postingCheck]:event.target.checked};renderCase360();return;}
 if(event.target.id==="v4StageSelect"){state.v4Stage=event.target.value;state.v4Query="";render();return;}
  if(event.target.id==="demoRole"){if(state.roleLocked){notice("Server-assigned role cannot be changed in the demo selector.",true);return;}state.role=event.target.value;state.page=roleLanding(state.role);render();}
 if(event.target.id==="regionFilter"){state.filter.region=event.target.value;renderQueueList();}
 if(event.target.id==="workFilter"){state.filter.status=event.target.value;renderQueueList();}
 if(event.target.id==="mobileNav"){const value=event.target.value;if(value.startsWith("/")){location.assign(value);return;}state.page=value;state.eventIndex=null;render();}
 if(event.target.id==="twinSelect"){state.selected=event.target.value;state.eventIndex=null;render();}
 if(event.target.id==="excelImport"){importExcel(event.target.files?.[0]).catch(e=>notice(e.message,true));event.target.value="";}
 if(event.target.id==="jsonImport"){importJSON(event.target.files?.[0]).catch(e=>notice(e.message,true));event.target.value="";}
});
document.addEventListener("submit",event=>{if(event.target.id==="caseEmailForm"){event.preventDefault();caseEmailDraft(event.target).catch(e=>notice(e.message,true));return;}if(event.target.id==="agentFeedbackForm"){event.preventDefault();submitAgentFeedback(event.target).catch(e=>notice(e.message,true));return;}if(event.target.id==="actionForm")submitModal(event).catch(e=>notice(e.message,true));});
document.addEventListener("keydown",event=>{
 if(event.key==="Escape")closeModal();
 if(event.key!=="Enter"||event.target.id!=="globalCaseSearch")return;
 event.preventDefault();
 const query=event.target.value.trim().toLowerCase();if(!query)return;
 const local=all().filter(c=>[c.id,c.key,c.vendor,c.country,c.owner,c.type,c.agreement,...(c.documents||[]).map(d=>d.ref),...(c.identifiers?Object.values(c.identifiers):[])].some(v=>String(v||"").toLowerCase().includes(query)));
 if(local.length){
  state.remoteCase=null;state.selected=local[0].key;state.page="case360";state.case360Tab="timeline";render();notice(local.length>1?local.length+" matching cases; showing the first match.":"Case found in Case 360°.");return;
 }
 if(!state.ledgerToken){notice("No local match. Connect the shared ledger to search across vendor emails, tasks and source references.",true);return;}
 request("/api/case-ledger?view=search&term="+encodeURIComponent(query)+"&limit=15",{headers:ledgerHeaders()})
 .then(res=>{const hits=Array.isArray(res.cases)?res.cases:[];if(!hits.length){notice("No matching persisted case found.",true);return;}return loadRemoteCase(hits[0].case_id).then(()=>notice(hits.length+" persisted matching case(s); showing the first."));})
 .catch(err=>notice("Shared search unavailable: "+err.message,true));
});
boot();
})();
