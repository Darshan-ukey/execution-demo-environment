"use strict";
(function(){
 const button=document.getElementById("syncGmailNow"),status=document.getElementById("gmailSyncStatus"),results=document.getElementById("gmailSyncResults");
 const caseList=document.getElementById("gmailCaseList"),counters=document.getElementById("gmailCaseCounters");
 if(!button||!status||!results)return;
 const text=(el,value)=>{if(el)el.textContent=String(value);};
 function el(tag,value,cls){const n=document.createElement(tag);if(value!==undefined)n.textContent=String(value);if(cls)n.className=cls;return n;}
 function link(caseId,label="Open Case 360°"){const a=el("a",label,"btn secondary");a.href="/vendor-debit/demo/workbench.html?case="+encodeURIComponent(caseId);return a;}
 function render(items){
  results.replaceChildren();results.style.display="block";
  if(!items.length){text(results,"No messages returned.");return;}
  const totals={new:0,followup:0,duplicate:0,review:0,unrelated:0,error:0};
  for(const item of items){
   const d=item.decision||item.status||"UNKNOWN";
   if(d==="NEW_CASE")totals.new++;
   else if(d==="HUMAN_REVIEW"){totals.new++;totals.review++;}
   else if(d==="RELATED_MESSAGE")totals.followup++;
   else if(d==="DUPLICATE_DELIVERY")totals.duplicate++;
   else if(d.startsWith("SKIPPED"))totals.unrelated++;
   else totals.error++;
  }
  results.append(el("h3","Sync results: "+items.length+" messages checked"));
  results.append(el("p",totals.new+" new cases · "+totals.followup+" follow-ups linked · "+totals.duplicate+" duplicate deliveries · "+totals.unrelated+" skipped/unrelated · "+totals.review+" human correlation reviews · "+totals.error+" other outcomes"));
  for(const item of items){
   const d=item.decision||item.status||"UNKNOWN",row=el("div",undefined,"feed-item");
   row.style.display="flex";row.style.alignItems="center";row.style.gap="12px";row.style.flexWrap="wrap";
   row.append(el("span",(item.messageId||item.id||"Message")+" · "+d+" · "+(item.caseStatus||"")));
   if(item.caseId){row.append(el("small",item.caseId));row.append(link(item.caseId));}
   results.append(row);
  }
 }
 async function refreshCases(){
  if(!caseList||!counters)return;
  const res=await fetch("/api/gmail-oauth?action=cases&limit=200",{credentials:"same-origin",cache:"no-store"});
  if(res.status===401||res.status===403){text(counters,"Connect Gmail to see persisted mailbox cases. This register does not require the separate demo-ledger token.");text(caseList,"");return;}
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw Error(data.error||"Gmail case register unavailable");
  const cases=Array.isArray(data.cases)?data.cases:[];
  const active=cases.filter(c=>c.status!=="CLOSED"),closed=cases.filter(c=>c.status==="CLOSED");
  text(counters,cases.length+" Gmail-origin case(s) · "+active.length+" active · "+closed.length+" closed in history. These are persistent records, separate from the five-message preview.");
  caseList.replaceChildren();
  if(!cases.length){caseList.append(el("p","No Gmail cases yet. Synchronize one new vendor message to create a case."));return;}
  for(const c of cases){
   const row=el("div",undefined,"feed-item");row.style.display="flex";row.style.justifyContent="space-between";row.style.flexWrap="wrap";row.style.gap="10px";
   const detail=el("div");detail.append(el("strong",(c.vendor||"Unknown vendor")+" · "+c.case_id));detail.append(el("p",(c.status||"OPEN")+" · "+c.message_count+" message(s) · Created "+(c.created_at?new Date(c.created_at).toLocaleString():"unknown")));
   if(c.first_subject)detail.append(el("small",c.first_subject));
   row.append(detail,link(c.case_id));caseList.append(row);
  }
 }
 button.addEventListener("click",async()=>{
  button.disabled=true;text(status,"Checking Gmail authorization…");
  try{
   const auth=await fetch("/api/gmail-oauth?action=status",{credentials:"same-origin",cache:"no-store"});
   if(!auth.ok)throw Error(auth.status===401?"Gmail session expired. Reconnect Gmail.":"Unable to verify Gmail connection ("+auth.status+").");
   const connection=await auth.json();
   if(!connection.connected)throw Error("Gmail is not connected in this browser. Reconnect Gmail.");
   text(status,"Retrieving up to 20 inbox messages…");
   const response=await fetch("/api/gmail-oauth?action=sync",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({mailbox:connection.mailbox,max:20})});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(data.error||"Gmail sync failed ("+response.status+").");
   render(Array.isArray(data.results)?data.results:[]);
   text(status,"Sync completed: "+(data.processed??0)+" message(s) checked. Select Open Case 360° to trace case creation and human review."+(data.nextPageToken?" Further messages available on another inbox page.":""));
   await refreshCases();
  }catch(error){text(status,"Sync unavailable: "+error.message);}
  finally{button.disabled=false;}
 });
 refreshCases().catch(e=>text(counters,"Case register unavailable: "+e.message));
})();
