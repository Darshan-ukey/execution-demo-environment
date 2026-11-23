"use strict";
/** Browser UAT of the current Gmail screens against an intentionally isolated
 * fake HTTP service. Real PostgreSQL acceptance is tested separately. */
const {chromium}=require("playwright");
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const workbench=require("../../api/workbench");
const caseId="VD-UAT-GMAIL-CASE-0001";
let status="INTAKE_HOLD",terminal=false,reviewCount=0,agentCount=0;
let tasks=[{id:caseId+":CLASSIFY",agentId:"intake",persona:"Intake",state:"COMPLETED",inputRefs:["uat-message-1"],output:{candidateClaimType:"SHORTAGE"}},
 {id:caseId+":EVIDENCE",agentId:"evidence",persona:"Evidence",state:"WAIT_HUMAN",inputRefs:["uat-message-1"]}];
const stamp="2026-11-23T05:30:00.000Z",events=[{eventId:1,type:"CASE_CREATED",actor:"CORRELATION_ENGINE",at:stamp,recordedPayload:{}},
 {eventId:2,type:"INTAKE_EVIDENCE_REQUIRED",actor:"CASE_MANAGEMENT",at:stamp,recordedPayload:{}}];
const assets=new Map(["workbench.html","workbench.css","workbench.js"].map(name=>["/vendor-debit/demo/"+name,path.resolve("vendor-debit/demo/"+name)]));
const respond=(res,statusCode,body)=>{res.statusCode=statusCode;res.setHeader("Content-Type","application/json");res.end(JSON.stringify(body));};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1"),p=u.pathname;
 if(assets.has(p)){const file=assets.get(p);res.setHeader("Content-Type",p.endsWith(".css")?"text/css":p.endsWith(".js")?"application/javascript":"text/html");return fs.createReadStream(file).pipe(res);}
 const chunks=[];req.on("data",buf=>chunks.push(buf));req.on("end",async()=>{
  let body={};try{body=JSON.parse(Buffer.concat(chunks).toString()||"{}");}catch{return respond(res,400,{error:"BAD_JSON"});}
  if(p==="/api/workbench"){
   const shim={setHeader(k,v){res.setHeader(k,v);return this;},status(s){res.statusCode=s;return this;},json(payload){respond(res,res.statusCode||200,payload);return this;}};
   return workbench({method:req.method,body},shim);
  }
  if(p==="/api/gmail-oauth/cases"){
   return respond(res,200,{source:"BROWSER_FIXTURE",cases:[{case_id:caseId,vendor:"UAT Vendor",status,message_count:1,subject:"Shortage vendor debit",
    created_at:stamp,updated_at:stamp,ageHours:1,stageHours:1,slaStatus:"NOT_CONFIGURED",dueAt:null,claimType:"SHORTAGE",humanTasks:status==="CLOSED"?0:1}]});
  }
  if(p==="/api/gmail-oauth/case"){
   return respond(res,200,{case_id:caseId,vendor:"UAT Vendor",status,mailboxScope:true,
    messages:[{message_id:"uat-message-1",subject:"Shortage vendor debit",summary:"Ordered 100, received 95",body:"Purchase order PO-445. Ordered 100 units, received 95 units. Please validate.",source:"GMAIL",sent_at:stamp}],
    tasks,twin:{case:{case_id:caseId,status},events,taskSnapshot:{tasks},attachments:[]},outputs:{outputs:[]}});
  }
  if(p==="/api/gmail-oauth/agent-proposal"&&req.method==="POST"){
   agentCount++;
   events.push({eventId:events.length+1,type:"AGENT_CASE_PROPOSAL",actor:"UAT_BROWSER",at:stamp,
    recordedPayload:{agentId:body.agent,mode:"DETERMINISTIC_FALLBACK",reason:"PROVIDER_NOT_CONFIGURED",
     proposal:{summary:"Evidence requires human validation",findings:[],nextActions:["Review evidence"]}}});
   return respond(res,200,{caseId,agent:body.agent,mode:"DETERMINISTIC_FALLBACK",reason:"PROVIDER_NOT_CONFIGURED",
    requiresHumanReview:true,financialEffect:false});
  }
  if(p==="/api/gmail-oauth/case-action"&&req.method==="POST"){
   if(body.action==="review"){
    reviewCount++;terminal=["TEST_SCENARIO_COMPLETE","NO_CLAIM_REQUIRED"].includes(body.decision);
    events.push({eventId:events.length+1,type:"HUMAN_CASE_REVIEWED",actor:"UAT_BROWSER",at:stamp,recordedPayload:{decision:body.decision}});
    if(terminal)tasks=tasks.map(t=>({...t,state:"COMPLETED"}));
    return respond(res,200,{caseId,terminal,reviewed:true});
   }
   if(body.action==="close"){
    if(!terminal)return respond(res,422,{error:"CLOSURE_REQUIRES_TERMINAL_HUMAN_REVIEW"});
    status="CLOSED";events.push({eventId:events.length+1,type:"CASE_CLOSED",actor:"UAT_BROWSER",at:stamp,recordedPayload:{financialEffect:false}});
    return respond(res,200,{caseId,status:"CLOSED",closed:true});
   }
  }
  return respond(res,404,{error:"NOT_FOUND"});
 });
});
(async()=>{
 await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
 const origin="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:960}}),errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("dialog",dialog=>{
   const msg=dialog.message();
   const answer=msg.includes("Select advisory agent")?"evidence":msg.includes("Human review disposition")?"TEST_SCENARIO_COMPLETE":
    msg.includes("rationale")||msg.includes("Closure")?"UAT reviewer confirmed evidence and demonstration completion":"UAT review rationale with documented evidence";
   dialog.accept(answer).catch(()=>{});
  });
  await page.goto(origin+"/vendor-debit/demo/workbench.html?gmailCase="+encodeURIComponent(caseId));
  await page.getByText(caseId,{exact:false}).first().waitFor();
  await page.locator('[data-action="RUN_GMAIL_AGENT"]').waitFor();
  assert.match(await page.locator(".remote-360").innerText(),/WAIT_HUMAN/);
  // Same Gmail case appears for supervisor/manager and in the debit tower.
  // A shortage must not be misrouted into the dispute tower before a dispute exists.
  await page.locator("#demoRole").selectOption("supervisor");
  assert.equal(await page.locator('[data-remote-case="'+caseId+'"]').count(),1);
  await page.locator('.main-nav [data-nav="disputes"]').click();
  assert.equal(await page.locator('[data-remote-case="'+caseId+'"]').count(),0);
  await page.locator('.main-nav [data-nav="operations"]').click();
  assert.equal(await page.locator('[data-remote-case="'+caseId+'"]').count(),1);
  await page.locator('[data-gmail-workbench="'+caseId+'"]').click();
  await page.locator(".gmail-operational-workbench").waitFor();
  const workbenchText=await page.locator(".gmail-operational-workbench").innerText();
  assert.match(workbenchText,/Extracted claim candidate/);
  assert.match(workbenchText,/SHORTAGE/);
  assert.match(workbenchText,/Agent execution and handoff/);
  assert.match(workbenchText,/Human reviewer: inspect source correspondence/);
  await page.locator(".gmail-operational-workbench summary").first().click();
  assert.match(await page.locator(".gmail-source-body").first().innerText(),/PO-445/);
  await page.locator('[data-action="CLOSE_GMAIL_WORKBENCH"]').click();

  await page.locator("#demoRole").selectOption("manager");
  assert.match(await page.locator(".manager-metrics").innerText(),/Gmail cases awaiting review\s*1/);
  await page.locator("#demoRole").selectOption("operator");
  await page.locator('.main-nav [data-nav="case360"]').click();
  await page.locator('[data-remote-case="'+caseId+'"]').click();
  await page.locator('[data-action="RUN_GMAIL_AGENT"]').waitFor();

  await page.locator('[data-action="RUN_GMAIL_AGENT"]').click();
  await page.waitForFunction(()=>document.querySelector(".remote-360")?.textContent.includes("AGENT_CASE_PROPOSAL"));
  assert.equal(agentCount,1);
  assert.match(await page.locator(".remote-360").innerText(),/PROVIDER_NOT_CONFIGURED/);
  await page.locator('[data-action="REVIEW_GMAIL_CASE"]').click();
  await page.waitForFunction(()=>document.querySelector(".remote-360")?.textContent.includes("HUMAN_CASE_REVIEWED"));
  assert.equal(reviewCount,1);
  assert.match(await page.locator(".remote-360").innerText(),/COMPLETED/);
  await page.locator('[data-action="CLOSE_GMAIL_CASE"]').click();
  await page.waitForFunction(()=>document.querySelector(".remote-360")?.textContent.includes("CASE_CLOSED"));
  assert.equal(status,"CLOSED");
  await page.locator('[data-action="CLOSE_REMOTE_CASE"]').click();
  await page.locator("#gmailHistoryView").selectOption("history");
  await page.locator('[data-action="FILTER_GMAIL_CASES"]').click();
  assert.match(await page.locator("body").innerText(),/VD-UAT-GMAIL-CASE-0001/);
  await page.locator("#gmailHistoryFrom").fill("2026-11-24");
  await page.locator('[data-action="FILTER_GMAIL_CASES"]').click();
  assert.match(await page.locator("body").innerText(),/No Gmail cases match these filters/);
  await page.locator("#gmailHistoryFrom").fill("2026-11-23");
  await page.locator('[data-action="FILTER_GMAIL_CASES"]').click();
  await page.locator('[data-remote-case="'+caseId+'"]').click();
  assert.match(await page.locator(".remote-360").innerText(),/CASE_CLOSED/);
  assert.match(await page.locator(".remote-360").innerText(),/Ordered 100, received 95/);
  assert.equal(errors.length,0,errors.join("; "));
  fs.mkdirSync(path.resolve("vendor-debit/tests/browser-evidence"),{recursive:true});
  await page.screenshot({path:path.resolve("vendor-debit/tests/browser-evidence/gmail-lifecycle.png"),fullPage:true});
  console.log(JSON.stringify({scenario:"GMAIL_CASE_LIFECYCLE",status:"PASS",scope:"BROWSER_FIXTURE",
   agentRuns:agentCount,humanReviews:reviewCount,closed:true,historyFilter:true,financialActions:0,pageErrors:errors.length}));
 }finally{await browser.close();await new Promise(ok=>server.close(ok));}
})().catch(error=>{console.error(error.stack);process.exitCode=1;server.close()});
