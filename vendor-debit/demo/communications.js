"use strict";
(function(){
 const $=id=>document.getElementById(id),messages=[],safe=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const example=[
  {messageId:"msg-001",vendor:"Vendor Alpha",subject:"Debit notification",body:"Please review debit for INV-2201, PO-1001.",refs:{invoice:"INV-2201",purchaseOrder:"PO-1001"},threadId:"alpha-1"},
  {messageId:"msg-002",vendor:"Vendor Alpha",subject:"Supporting documents",body:"Delivery document for invoice INV-2201.",refs:{invoice:"INV-2201"},threadId:"other-2"},
  {messageId:"msg-003",vendor:"Vendor Alpha",subject:"New claim follow up",body:"Reopening claim for the same invoice INV-2201.",refs:{invoice:"INV-2201"},threadId:"other-3"},
  {messageId:"msg-004",vendor:"Vendor Alpha",subject:"Vendor disputes amount",body:"We dispute invoice INV-2201 and request device serial evidence.",refs:{invoice:"INV-2201"},threadId:"other-4"},
  {messageId:"msg-005",vendor:"Vendor Beta",subject:"Confirmed debit",body:"We agree the claim for INV-9009.",refs:{invoice:"INV-9009"},threadId:"beta-5"}
 ];
 async function refresh(){
  const result=await fetch("/api/case-communications",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages})});
  const data=await result.json();if(!result.ok)throw Error(data.error||"Correlation error");
  $("received").textContent=data.received;$("unique").textContent=data.uniqueMessages;$("groups").textContent=data.cases.length;
  $("review").textContent=data.cases.filter(c=>c.status==="HITL_CORRELATION").length;
  $("feed").innerHTML=messages.map(m=>'<div class="feed-item"><strong>'+safe(m.vendor)+' · '+safe(m.subject)+'</strong><span class="muted">'+safe(m.messageId)+' · '+safe(m.refs.invoice||"No invoice reference")+'</span></div>').join("")||'<div class="empty">No messages received yet</div>';
  $("cases").innerHTML=data.cases.map(c=>'<article class="case"><div class="case-head"><h3>'+safe(c.caseId)+' · '+safe(c.vendor)+'</h3><span class="tag '+(c.status==="HITL_CORRELATION"?"warn":"")+'">'+safe(c.status)+'</span></div><p>'+c.messageCount+' related message(s) · '+c.messageIds.map(safe).join(", ")+'</p><div class="refs">'+safe(JSON.stringify(c.references))+'</div><p>'+safe(c.summary)+'</p></article>').join("")||'<div class="empty">Case records appear as messages are processed.</div>';
  $("trace").innerHTML=data.decisions.map(d=>'<li><b>'+safe(d.decision)+'</b><span>'+safe(d.messageId)+' → '+safe(d.caseId)+(d.reasons.length?" · "+safe(d.reasons.join(", ")):"")+'</span></li>').join("")||'<li class="muted">No decisions yet.</li>';
 }
 async function add(m){messages.push(m);try{await refresh();$("error").textContent="";}catch(e){messages.pop();$("error").textContent=e.message;}}
 $("inboxForm").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);add({messageId:f.get("messageId"),vendor:f.get("vendor"),subject:f.get("subject"),body:f.get("body"),threadId:f.get("threadId"),refs:{invoice:f.get("invoice"),purchaseOrder:f.get("purchaseOrder")}});});
 $("loadDemo").addEventListener("click",async()=>{messages.length=0;for(const m of example){messages.push(m);try{await refresh()}catch(e){$("error").textContent=e.message;break}}});
 $("resetDemo").addEventListener("click",()=>{messages.length=0;refresh().catch(e=>$("error").textContent=e.message);$("error").textContent="";});
 refresh().catch(e=>$("error").textContent=e.message);
})();
