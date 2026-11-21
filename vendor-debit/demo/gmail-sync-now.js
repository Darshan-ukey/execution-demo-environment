"use strict";
(function(){
 const button=document.getElementById("syncGmailNow");
 const status=document.getElementById("gmailSyncStatus");
 const results=document.getElementById("gmailSyncResults");
 if(!button||!status||!results)return;
 const mailbox="darsh.testmail@gmail.com";
 function show(text){status.textContent=text;}
 function render(items){
  results.replaceChildren();
  results.style.display="block";
  if(!items.length){results.textContent="No messages returned.";return;}
  const heading=document.createElement("strong");heading.textContent="Synchronization results";results.append(heading);
  for(const item of items){
   const line=document.createElement("div");line.className="feed-item";
   line.textContent=[item.messageId||item.id||"Message",item.status||item.decision||"Processed",item.caseId||""].filter(Boolean).join(" · ");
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
   render(Array.isArray(data.results)?data.results:[]);
   show("Sync completed: "+(data.processed??0)+" message(s) checked. Open the case queue to review newly indexed cases."+(data.nextPageToken?" More inbox messages remain; select Sync Now again to check the latest page.":""));
  }catch(error){show("Sync unavailable: "+error.message);}
  finally{button.disabled=false;}
 });
})();