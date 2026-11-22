"use strict";
(function(){
 const $=id=>document.getElementById(id),messages=[],safe=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let shared=false,token="",cursor="",sharedCases=[],lastCase=null;
 const example=[
  {messageId:"msg-001",vendor:"Vendor Alpha",subject:"Debit notification",body:"Please review debit for INV-2201, PO-1001.",refs:{invoice:"INV-2201",purchaseOrder:"PO-1001"},threadId:"alpha-1"},
  {messageId:"msg-002",vendor:"Vendor Alpha",subject:"Supporting documents",body:"Delivery document for invoice INV-2201.",refs:{invoice:"INV-2201"},threadId:"other-2"},
  {messageId:"msg-003",vendor:"Vendor Alpha",subject:"New claim follow up",body:"Reopening claim for the same invoice INV-2201.",refs:{invoice:"INV-2201"},threadId:"other-3"},
  {messageId:"msg-004",vendor:"Vendor Alpha",subject:"Vendor disputes amount",body:"We dispute invoice INV-2201 and request device serial evidence.",refs:{invoice:"INV-2201"},threadId:"other-4"},
  {messageId:"msg-005",vendor:"Vendor Beta",subject:"Confirmed debit",body:"We agree the claim for INV-9009.",refs:{invoice:"INV-9009"},threadId:"beta-5"}
 ];
 function feed(items){$("feed").innerHTML=items.map(m=>'<div class="feed-item"><strong>'+safe(m.vendor||m.source)+' · '+safe(m.subject||m.type)+'</strong><span class="muted">'+safe(m.messageId||m.id)+' · '+safe(m.refs?.invoice||m.summary||"")+'</span></div>').join("")||'<div class="empty">No messages received yet</div>';}
 function previewDisplay(data){
  $("received").textContent=data.received;$("unique").textContent=data.uniqueMessages;$("groups").textContent=data.totalCases;
  $("review").textContent=data.cases.filter(c=>c.status==="HITL_CORRELATION").length;
  feed(messages);
  if(messages.length&&Array.isArray(data.cases)&&Array.isArray(data.decisions)){
   const snapshot={version:1,loadedAt:new Date().toISOString(),cases:data.cases,decisions:data.decisions};
   try{const encoded=JSON.stringify(snapshot);if(encoded.length<120000)localStorage.setItem("vd-demo-communication-v1",encoded);}catch{ /* Synthetic preview remains available in the current tab. */ }
  }
  $("cases").innerHTML=data.cases.map(c=>'<article class="case"><div class="case-head"><h3>'+safe(c.caseId)+' · '+safe(c.vendor)+'</h3><span class="tag '+(c.status==="HITL_CORRELATION"?"warn":"")+'">'+safe(c.status)+'</span></div><p>'+c.messageCount+' related message(s) · '+c.messageIds.map(safe).join(", ")+'</p><div class="refs">'+safe(JSON.stringify(c.references))+'</div><p>'+safe(c.summary)+'</p><a class="btn secondary" style="display:inline-block;margin-top:10px" href="/vendor-debit/demo/workbench.html?demoCase='+encodeURIComponent(c.caseId)+'">Open synthetic Case 360°</a></article>').join("")||'<div class="empty">Case records appear as messages are processed.</div>';
  $("trace").innerHTML=data.decisions.map(d=>'<li><b>'+safe(d.decision)+'</b><span>'+safe(d.messageId)+' → '+safe(d.caseId)+(d.reasons.length?" · "+safe(d.reasons.join(", ")):"")+'</span></li>').join("")||'<li class="muted">No decisions yet.</li>';
 }
 async function request(url,options={}){
  const response=await fetch(url,options),type=response.headers.get("content-type")||"";
  if(!type.includes("json"))throw Error("Ledger API not available");
  const data=await response.json();if(!response.ok)throw Error(data.error||"Request failed");return data;
 }
 const auth=()=>({"Content-Type":"application/json","x-demo-operator-token":token});
 async function refreshPreview(){
  const data=await request("/api/case-communications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages,pageSize:50})});
  previewDisplay(data);
 }
 function renderShared(){
  $("received").textContent=messages.length;$("unique").textContent=messages.length;
  $("groups").textContent=sharedCases.length+(cursor?" +":"");$("review").textContent=sharedCases.filter(c=>c.status==="HITL_CORRELATION").length;
  $("cases").innerHTML=sharedCases.map(c=>'<article class="case"><div class="case-head"><h3>'+safe(c.case_id)+' · '+safe(c.vendor)+'</h3><span class="tag '+(c.status==="HITL_CORRELATION"?"warn":"")+'">'+safe(c.status)+'</span></div><p>'+Number(c.message_count)+' indexed email(s)</p><button class="btn secondary" data-caseid="'+safe(c.case_id)+'">Inspect case history</button></article>').join("")||'<div class="empty">No indexed cases in this workspace.</div>';
  if(cursor)$("cases").innerHTML+='<button class="btn secondary" id="moreCases">Load more cases</button>';
  feed(messages);
  $("trace").innerHTML='<li class="muted">Select a case to view its recorded communication and task events.</li>';
 }
 async function loadShared(reset=true){
  if(reset){cursor="";sharedCases=[];}
  const data=await request("/api/case-ledger?limit=50&cursor="+encodeURIComponent(cursor),{headers:auth()});
  sharedCases.push(...data.cases);cursor=data.nextCursor||"";renderShared();
 }
 async function inspect(caseId,after=0,append=false){
  const data=await request("/api/case-ledger?caseId="+encodeURIComponent(caseId)+"&limit=50&cursor="+encodeURIComponent(after),{headers:auth()});
  lastCase=caseId;
  const previous=append?$("feed").innerHTML:"";
  $("feed").innerHTML=previous+data.messages.map(m=>'<div class="feed-item"><strong>'+safe(m.source)+' · '+safe(m.subject)+'</strong><span class="muted">'+safe(m.message_id)+' · '+safe(m.summary)+'</span></div>').join("");
  if(data.nextCursor)$("feed").innerHTML+='<button id="moreMessages" class="btn secondary" data-next="'+safe(data.nextCursor)+'">Load more communications</button>';
  $("trace").innerHTML=data.events.map(e=>'<li><b>'+safe(e.type)+'</b><span>'+safe(e.actor)+' · '+safe(JSON.stringify(e.payload).slice(0,170))+'</span></li>').join("")||'<li class="muted">No events recorded.</li>';
 }
 async function add(m){
  try{
   if(shared){
    const data=await request("/api/case-ledger",{method:"POST",headers:auth(),body:JSON.stringify({type:"INGEST",message:m})});
    messages.push(m);await loadShared();const id=data.results[0]?.caseId;if(id)await inspect(id);
   }else{
    messages.push(m);try{await refreshPreview()}catch(e){messages.pop();throw e;}
   }
   $("error").textContent="";
  }catch(e){$("error").textContent=e.message;}
 }
 $("inboxForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);add({messageId:f.get("messageId"),vendor:f.get("vendor"),subject:f.get("subject"),body:f.get("body"),threadId:f.get("threadId"),refs:{invoice:f.get("invoice"),purchaseOrder:f.get("purchaseOrder")}});});
 $("loadDemo").addEventListener("click",async()=>{
  if(!shared)messages.length=0;
  const suffix=shared?"-"+Date.now():"";
  for(const m of example){
   const refs=shared?Object.fromEntries(Object.entries(m.refs).map(([k,v])=>[k,v+suffix])):m.refs;
   await add({...m,messageId:m.messageId+suffix,refs,threadId:m.threadId+suffix});
  }
 });
 $("resetDemo").addEventListener("click",()=>{messages.length=0;if(shared){lastCase=null;loadShared().catch(e=>$("error").textContent=e.message);}else refreshPreview().catch(e=>$("error").textContent=e.message);$("error").textContent="";});
 $("connectLedger")?.addEventListener("click",async()=>{
  try{
   await request("/api/case-ledger?health=1");
   const value=window.prompt("Enter your shared ledger demo access token (server-configured):");
   if(!value)return;
   token=value;
   await request("/api/case-ledger?limit=1",{headers:auth()});
   shared=true;messages.length=0;$("modeLabel").textContent="● SHARED POSTGRES LEDGER";
   $("modeNote").textContent="Incremental intake enabled. Each message is stored once; histories and cases load by page. Five emails is a sample, not a limit.";
   $("resetDemo").textContent="Clear current view";
   await loadShared();
  }catch(e){token="";shared=false;$("error").textContent=e.message+". Session preview remains available.";}
 });
 $("cases").addEventListener("click",e=>{
  const match=e.target.closest("[data-caseid]");
  if(match)inspect(match.dataset.caseid).catch(x=>$("error").textContent=x.message);
  if(e.target.closest("#moreCases"))loadShared(false).catch(x=>$("error").textContent=x.message);
 });
 $("feed").addEventListener("click",e=>{
  const b=e.target.closest("#moreMessages");if(!b||!lastCase)return;
  b.remove();inspect(lastCase,Number(b.dataset.next),true).catch(x=>$("error").textContent=x.message);
 });
 refreshPreview().catch(e=>$("error").textContent=e.message);
})();
