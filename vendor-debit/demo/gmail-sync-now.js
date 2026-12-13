"use strict";
(function(){
 const button=document.getElementById("syncGmailNow");
 const status=document.getElementById("gmailSyncStatus");
 const results=document.getElementById("gmailSyncResults");
 if(!button||!status||!results)return;
 const mailbox="darsh.testmail@gmail.com";
 const QUEUE={FIELDS_VALIDATED:"in the queue, ready to work",WAITING_INFORMATION:"in the queue, waiting for information",SOURCE_REVIEW_REQUIRED:"in the queue, needs a person",CHANGE_HELD_FOR_PERSON:"in the queue, changed terms held for a person",CLOSED_CASE_FLAGGED:"closed case flagged",PROGRAM_REFERENCE_REQUIRED:"not added, no program number or lines found",REVIEW_REQUIRED:"not re-read, an earlier copy was left as it was",PROCESSING_HELD:"NOT added, processing failed",DISABLED:"not added, the new intake is off"};
 function show(text){status.textContent=text;}
 function render(items){
  results.replaceChildren();
  results.style.display="block";
  if(!items.length){results.textContent="No messages returned.";return;}
  const heading=document.createElement("strong");heading.textContent="Synchronization results";results.append(heading);
  const counts={duplicates:0,created:0,followups:0,review:0,conflicts:0,failed:0};
  for(const item of items){
   const d=String(item.status||item.decision||"");
   if(d==="DUPLICATE_DELIVERY")counts.duplicates++;
   else if(d==="CONTENT_CONFLICT_REVIEW")counts.conflicts++;
   else if(d==="INGEST_FAILED")counts.failed++;
   else if(d==="HUMAN_REVIEW"){counts.review++;if(item.caseId)counts.created++;}
   else if(d==="RELATED_MESSAGE")counts.followups++;
   else if(d==="NEW_CASE"&&item.caseId)counts.created++;
  }
  const summary=document.createElement("p");
  summary.textContent="Checked "+items.length+" · New case outcomes (including correlation review) "+counts.created+" · Follow-up outcomes "+counts.followups+" · Correlation reviews "+counts.review+" · Duplicate deliveries "+counts.duplicates+" · Existing-message conflicts "+counts.conflicts+" · Ingestion failures "+counts.failed+". Review case IDs below; these are ingestion decisions, not verified agent runs.";
  results.append(summary);
  for(const item of items){
   const line=document.createElement("div");line.className="feed-item";
   const outcome=item.status||item.decision||"Processed";
   const label=document.createElement("span");
   label.textContent=[item.messageId||item.id||"Message",outcome,item.caseStatus||"",item.reason||""].filter(Boolean).join(" · ");
   line.append(label);
   if(item.lifecycle){
    const queue=document.createElement("div");queue.style.fontWeight="600";
    queue.textContent="Work queue: "+(QUEUE[item.lifecycle.status]||item.lifecycle.status)+(item.lifecycle.reason?" ("+item.lifecycle.reason+")":"");
    line.append(queue);
   }
   if(item.caseId){
    const link=document.createElement("a");
    link.href="/vendor-debit/demo/workbench.html?gmailCase="+encodeURIComponent(item.caseId);
    link.textContent="Review "+item.caseId+" in Case 360°";
    link.style.marginLeft="10px";
    line.append(link);
   }
   results.append(line);
  }
 }
 button.addEventListener("click",async()=>{
  button.disabled=true;show("Checking Gmail authorization…");
  try{
   const auth=await fetch("/api/gmail-oauth/status",{credentials:"same-origin",cache:"no-store"});
   if(!auth.ok)throw Error(auth.status===401?"Gmail browser session expired. Select Reconnect Gmail and authorize again.":"Unable to verify Gmail connection ("+auth.status+").");
   const connection=await auth.json();
   if(!connection.connected)throw Error("Gmail is not connected in this browser. Select Reconnect Gmail.");
   show("Retrieving up to 20 inbox messages…");
   const response=await fetch("/api/gmail-oauth/sync",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({mailbox:connection.mailbox||mailbox,max:20})});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw Error(data.error==="DEMO_ACCESS_REQUIRED"||response.status===401?"Session expired. Select Reconnect Gmail.":data.error||"Gmail sync failed ("+response.status+").");
   const records=Array.isArray(data.results)?data.results:[];
   render(records);
   const duplicates=records.filter(x=>(x.status||x.decision)==="DUPLICATE_DELIVERY").length;
   const review=records.filter(x=>(x.status||x.decision)==="HUMAN_REVIEW").length;
   const fresh=records.filter(x=>["NEW_CASE","HUMAN_REVIEW","RELATED_MESSAGE"].includes(x.status||x.decision)).length;
   for(const [key,value] of [["received",records.length],["unique",fresh],["groups",new Set(records.filter(x=>["NEW_CASE","HUMAN_REVIEW"].includes(x.status||x.decision)).map(x=>x.caseId)).size],["review",review]]){
    const el=document.getElementById(key);if(el)el.textContent=String(value);
   }
   show("Sync completed: "+(data.processed??0)+" message(s) checked. "+records.filter(x=>(x.status||x.decision)==="INGEST_FAILED").length+" ingestion failure(s). Open the case queue to process indexed cases."+(data.nextPageToken?" More inbox messages remain; select Sync Now again to check the latest page.":""));
  }catch(error){show("Sync unavailable: "+error.message);}
  finally{button.disabled=false;}
 });
})();