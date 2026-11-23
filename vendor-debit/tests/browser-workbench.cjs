"use strict";
const {chromium}=require("playwright"),http=require("node:http");
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const api=require("../../api/workbench"),agent=require("../../api/agents"),excel=require("../../api/import-excel"),template=require("../../api/excel-template");
const evidence=path.resolve("vendor-debit/tests/browser-evidence");fs.mkdirSync(evidence,{recursive:true});
const sharedReplays=new Map(),postingByCase=new Map(),draftsById=new Map(),qualityFeedback=[];
let agentApiCalls=0,lastAgentAuth="";
process.env.AI_ENABLED="false";
process.env.DEMO_OPERATOR_TOKEN="SYNTHETIC_BROWSER_TEST_ONLY";
const allowed=new Map([["/",path.resolve("vendor-debit/demo/workbench.html")],["/vendor-debit/demo/workbench.html",path.resolve("vendor-debit/demo/workbench.html")],["/vendor-debit/demo/workbench.css",path.resolve("vendor-debit/demo/workbench.css")],["/vendor-debit/demo/workbench.js",path.resolve("vendor-debit/demo/workbench.js")]]);
function handleAPI(fn,req,res,body){
 const view={setHeader:(k,v)=>res.setHeader(k,v),status(n){res.statusCode=n;return this;},json(v){res.setHeader("Content-Type","application/json");res.end(JSON.stringify(v));return this;},end(v){res.end(v);return this;}};
 return Promise.resolve(fn({...req,headers:req.headers,body},view));
}
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,"http://127.0.0.1"),pathname=url.pathname;
 if(allowed.has(pathname)){const p=allowed.get(pathname);res.setHeader("Content-Type",p.endsWith(".html")?"text/html; charset=utf-8":p.endsWith(".css")?"text/css":p.endsWith(".json")?"application/json; charset=utf-8":"application/javascript");return fs.createReadStream(p).pipe(res);}
 if(!["/api/workbench","/api/agents","/api/import-excel","/api/excel-template","/api/case-ledger","/api/gmail-oauth","/api/knowledge"].includes(pathname)){res.writeHead(404);return res.end("Not found");}
 const chunks=[];req.on("data",c=>chunks.push(c));req.on("end",async()=>{
  let body;try{body=JSON.parse(Buffer.concat(chunks).toString("utf8")||"{}");}catch{res.writeHead(400);return res.end("Bad JSON");}
  try{
   if(pathname==="/api/case-ledger"){
    const reply=(status,v)=>{res.statusCode=status;res.setHeader("Content-Type","application/json");res.end(JSON.stringify(v));};
    if(!["SYNTHETIC_BROWSER_TEST_ONLY","SYNTHETIC_MANAGER_ROLE_TOKEN"].includes(req.headers["x-demo-operator-token"]))return reply(401,{error:"DEMO_ACCESS_REQUIRED"});
    if(req.method==="GET"&&url.searchParams.get("view")==="agent-feedback")return reply(200,{source:"BROWSER_TEST_FIXTURE",items:qualityFeedback.map(x=>({agent_id:x.agentId,category:x.category,count:1})),qualityScoreCalculated:false});
    if(req.method==="GET"&&url.searchParams.get("view")==="identity")return reply(200,req.headers["x-demo-operator-token"]==="SYNTHETIC_MANAGER_ROLE_TOKEN"?{role:"manager",actor:"Demo manager account",mode:"role_tokens",namedIdentity:false,permissions:["read"]}:{role:"demo_legacy",actor:"Authorized Demo Operator",mode:"legacy",namedIdentity:false,permissions:["read","ingest","replay","task","agent","feedback","posting"]});
    if(req.method==="GET"&&url.searchParams.get("view")==="worklist")return reply(200,{tasks:[{caseId:"LIVE-CASE-001",taskId:"TASK-REMOTE-1",owner:"APAC Processor",state:"WAITING_HUMAN",agentId:"evidence"}],source:"PERSISTED_SYNTHETIC_TEST_TASKS"});
    if(req.method==="GET"&&url.searchParams.get("view")==="search")return reply(200,{cases:url.searchParams.get("term")==="po-remote"?[{case_id:"LIVE-CASE-001",vendor:"Test remote vendor"}]:[]});
    if(req.method==="GET"&&url.searchParams.get("view")==="twin")return reply(200,{case:{case_id:url.searchParams.get("caseId")},events:[{eventId:1,type:"INGEST",actor:"SYNTHETIC_TEST"}],taskSnapshot:{stage:"HITL"},attachments:[],outbound:[]});
    if(req.method==="GET"&&!url.searchParams.has("caseId")&&!url.searchParams.has("view"))return reply(200,{cases:[{case_id:"LIVE-CASE-001",vendor:"Test remote vendor",status:"HITL_CORRELATION"}]});
    if(req.method==="GET"&&url.searchParams.get("view")==="saved")return reply(200,{items:[...sharedReplays.values()].map(v=>({caseId:v.caseId,key:v.key,replayRevision:v.replayRevision,synthetic:true}))});
    if(req.method==="GET"&&url.searchParams.get("view")==="outputs")return reply(200,{caseId:url.searchParams.get("caseId"),outputs:[{id:"SYNTHETIC-OUTPUT-1",kind:"VENDOR_COMMUNICATION",subject:"Vendor resolution draft",status:"PENDING_APPROVAL",createdAt:"2026-11-21",approvedBy:null},...[...draftsById.values()].filter(d=>d.caseId===url.searchParams.get("caseId")).map(d=>({id:d.approvalId,kind:"VENDOR_COMMUNICATION",...d}))]});
    if(req.method==="GET"&&url.searchParams.get("view")==="posting"){const caseId=url.searchParams.get("caseId"),saved=sharedReplays.get(caseId),p=postingByCase.get(caseId);return reply(200,saved?{caseId,replayRevision:saved.replayRevision,packet:{replayRevision:saved.replayRevision,digest:"synthetic-test-digest",caseId},status:p&&p.replayRevision===saved.replayRevision?p.status:"AWAITING_HUMAN",authorization:p&&p.status!=="AWAITING_HUMAN"?{actor:"Demo Finance Reviewer",rationale:"Verified amount and evidence"}:null}:{caseId,status:"NOT_PERSISTED"});}
    if(req.method==="GET"&&url.searchParams.has("caseId")&&!url.searchParams.has("view"))return reply(200,{case_id:url.searchParams.get("caseId"),vendor:"Test remote vendor",status:"HITL_CORRELATION",messages:[{message_id:"SYNTHETIC-MESSAGE-1",source:"BROWSER_TEST_FIXTURE",subject:"Synthetic vendor clarification",summary:"Identifier evidence requested; email is indexed to this case.",thread_id:"SYNTHETIC-THREAD-1",indexed_at:"2026-11-21"}],nextCursor:null});
    if(req.method==="GET"&&url.searchParams.get("view")==="replay"){const hit=sharedReplays.get(url.searchParams.get("caseId"));return reply(hit?200:404,hit||{error:"NOT_FOUND"});}
    if(req.method==="POST"&&body.type==="SYNTHETIC_REPLAY"){
      const proj=api.result(body.key,body.actions||[]),prev=sharedReplays.get(proj.id);
      if(prev&&JSON.stringify(prev.actions)===JSON.stringify(body.actions||[]))return reply(200,{caseId:proj.id,replayRevision:prev.replayRevision,idempotent:true});
      if(Number(body.expectedRevision)!==Number(prev?.replayRevision||0))return reply(409,{error:"STALE_REPLAY_REVISION"});
      if(prev&&JSON.stringify((body.actions||[]).slice(0,prev.actions.length))!==JSON.stringify(prev.actions))return reply(409,{error:"REPLAY_HISTORY_CONFLICT"});
      const next={caseId:proj.id,key:body.key,actions:body.actions||[],replayRevision:Number(prev?.replayRevision||0)+1};
      sharedReplays.set(proj.id,next);return reply(200,{caseId:proj.id,replayRevision:next.replayRevision,idempotent:false});
    }
    if(req.method==="POST"&&body.type==="AGENT_FEEDBACK"){qualityFeedback.push(body);return reply(200,{caseId:body.caseId,recorded:true,idempotent:false});}
    if(req.method==="POST"&&body.type==="AUTHORIZE_POSTING"){
      if(req.headers["x-demo-finance-token"]!=="SYNTHETIC_BROWSER_TEST_ONLY")return reply(403,{error:"FINANCE_REVIEWER_AUTH_REQUIRED"});
      const saved=sharedReplays.get(body.caseId);if(!saved||saved.replayRevision!==body.expectedRevision)return reply(409,{error:"STALE_POSTING_REVISION"});
      postingByCase.set(body.caseId,{status:"AUTHORIZED",replayRevision:saved.replayRevision});return reply(200,{caseId:body.caseId,status:"AUTHORIZED",idempotent:false});
    }
    if(req.method==="POST"&&body.type==="COMMIT_MOCK_POSTING"){
      const saved=sharedReplays.get(body.caseId),p=postingByCase.get(body.caseId);
      if(!saved||saved.replayRevision!==body.expectedRevision)return reply(409,{error:"STALE_POSTING_REVISION"});
      if(!p||p.replayRevision!==saved.replayRevision)return reply(422,{error:"HUMAN_POSTING_AUTHORIZATION_REQUIRED"});
      const idempotent=p.status==="MOCK_POSTED";p.status="MOCK_POSTED";return reply(200,{caseId:body.caseId,status:"MOCK_POSTED",idempotent,externalPosting:false});
    }
    return reply(422,{error:"UNKNOWN_OPERATION"});
   }
   if(pathname==="/api/knowledge"){
    res.setHeader("Content-Type","application/json");
    if(req.headers["x-demo-operator-token"]!=="SYNTHETIC_BROWSER_TEST_ONLY"){res.statusCode=401;return res.end(JSON.stringify({error:"DEMO_ACCESS_REQUIRED"}));}
    if(url.searchParams.get("view")!=="v4"){res.statusCode=422;return res.end(JSON.stringify({error:"UNKNOWN_KNOWLEDGE_VIEW"}));}
    return res.end(fs.readFileSync(path.resolve("vendor-debit/knowledge/v4-process-reference.json"),"utf8"));
   }
   if(pathname==="/api/gmail-oauth"){
    const reply=(status,v)=>{res.statusCode=status;res.setHeader("Content-Type","application/json");res.end(JSON.stringify(v));};
    if(req.headers["x-demo-operator-token"]!=="SYNTHETIC_BROWSER_TEST_ONLY")return reply(401,{error:"DEMO_ACCESS_REQUIRED"});
    const action=url.searchParams.get("action");
    if(action==="prepare"&&req.method==="POST"){
      if(!sharedReplays.has(body.caseId))return reply(422,{error:"CASE_NOT_PERSISTED"});
      draftsById.set(body.approvalId,{approvalId:body.approvalId,caseId:body.caseId,recipient:body.recipient,mailbox:body.mailbox,subject:body.subject,body:body.body,status:"PENDING_APPROVAL",createdAt:"2026-11-21"});
      return reply(200,{approvalId:body.approvalId,caseId:body.caseId,status:"PENDING_APPROVAL",sent:false});
    }
    if(["approve","send"].includes(action)&&req.method==="POST"){
      const draft=draftsById.get(body.approvalId);if(!draft)return reply(404,{error:"DRAFT_NOT_FOUND"});
      if(action==="approve"){if(draft.status!=="PENDING_APPROVAL")return reply(422,{error:"ALREADY_APPROVED"});draft.status="APPROVED";draft.approvedBy="Authorized Demo Operator";}
      else {if(draft.status!=="APPROVED")return reply(422,{error:"APPROVAL_REQUIRED"});draft.status="SENT";draft.gmailMessageId="SYNTHETIC-TEST-NO-GMAIL";}
      return reply(200,{approvalId:body.approvalId,status:draft.status,caseId:draft.caseId});
    }
    return reply(405,{error:"METHOD_NOT_ALLOWED"});
   }
   if(pathname==="/api/agents"){agentApiCalls++;lastAgentAuth=req.headers.authorization||"";res.setHeader("Content-Type","application/json");return res.end(JSON.stringify({mode:"DETERMINISTIC_FALLBACK",reason:"SYNTHETIC_BROWSER_AI_DISABLED",proposal:{summary:"Human review required",findings:[],nextActions:["Review source evidence"]},appliedActions:[],requiresHumanReview:true}));}await handleAPI(pathname==="/api/workbench"?api:pathname==="/api/import-excel"?excel:pathname==="/api/excel-template"?template:agent,req,res,body);}catch(e){res.writeHead(500);res.end(JSON.stringify({error:"MOCK_ROUTE_FAILED",detail:e.message}));}
 });
});
async function screenshot(page,name){
 await page.screenshot({path:path.join(evidence,name+".png"),fullPage:true});
 if(process.env.CAPTURE_UI_AUDIT==="1"&&["workbench-operations-before","workbench-command-center","workbench-output-register","workbench-agent-console","workbench-s2-dispute-and-twin","workbench-process-twin","workbench-responsive-mobile"].includes(name)){
  const raw=(await page.screenshot({type:"jpeg",quality:47,fullPage:false})).toString("base64");
  for(let i=0;i<raw.length;i+=4000)console.log("UXAUDIT|"+name+"|"+Math.floor(i/4000)+"|"+raw.slice(i,i+4000));
 }
}
async function activeStatus(page,text){await page.waitForFunction(t=>document.querySelector("#caseDetail .status-chip")?.textContent.includes(t),text);}
async function choose(page,key){await page.locator('[data-case="'+key+'"]').click();}
async function approve(page){
 const b=page.locator('#caseDetail [data-action="SUP_APPROVE"]');assert.equal(await b.isDisabled(),false);
 await b.click();await page.locator('#actionForm textarea[name="rationale"]').fill("Synthetic supervisor verified contractual basis and source references.");await page.locator('#actionForm button[type="submit"]').click();await page.locator("#actionForm").waitFor({state:"detached"});
}
async function action(page,code,reason){
 await page.locator('#caseDetail [data-action="'+code+'"]').click();
 if(reason){const t=page.locator('#actionForm textarea[name="rationale"]');if(await t.count())await t.fill(reason);}
 await page.locator('#actionForm button[type="submit"]').click();try{await page.locator("#actionForm").waitFor({state:"detached",timeout:7000});}catch(e){const detail=await page.locator("#actionForm").evaluate(form=>({valid:form.checkValidity(),fields:[...form.elements].map(x=>({name:x.name,value:x.value,valid:x.checkValidity(),validationMessage:x.validationMessage}))}));console.error("ACTION_BLOCKED",code,JSON.stringify(detail),"toast:",await page.locator("#toast").innerText());throw e;}
}
(async()=>{
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const origin="http://127.0.0.1:"+server.address().port,browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1600,height:1060},deviceScaleFactor:1}),errors=[],outcomes=[];
 page.on("pageerror",e=>errors.push(e.message));
 page.on("dialog",d=>d.type()==="prompt"?d.accept("SYNTHETIC_BROWSER_TEST_ONLY"):d.accept());
 try{
  await page.goto(origin+"/");await page.getByRole("heading",{name:"Vendor debit operations"}).waitFor();
  assert.equal(await page.locator('a[href="/admin/models.html"]').count(),1);
  assert.equal((await page.locator(".main-nav").innerText()).includes("\\n"),false,"No visible literal escaped-newline artifacts in navigation");

  // Operational workbench starts without automatically loaded scenarios.
  assert.equal(await page.locator("#caseDetail").count(),0);
  await page.locator('[data-action="LOAD_DEMO_SCENARIOS"]').click();
  assert.match(await page.locator("#caseDetail").innerText(),/Vendor Alpha/);
  assert.match(await page.locator("#caseDetail").innerText(),/Debit submitted. Awaiting vendor response/);
  assert.equal(await page.locator('#caseDetail [data-action="SUP_APPROVE"]').count(),0);
  assert.equal(await page.locator(".flow-step").count(),6);
  await screenshot(page,"workbench-operations-before");
  outcomes.push({scenario:"PROCESS_FIRST_DEFAULT_NO_ROUTINE_HITL",status:"PASS"});
  // Command center: portfolio control view derives counts and HITL cases from the event journal.
  await page.locator('#demoRole').selectOption('supervisor');
  await page.locator('.main-nav [data-nav="command"]').click();
  await page.getByRole("heading",{name:"Operations command center"}).waitFor();
  assert.match(await page.locator("#app").innerText(),/Human decision queue/);
  assert.match(await page.locator("#app").innerText(),/Live case orchestration board/);
  assert.equal(await page.locator(".command-twin-node").count(),6);
  assert.equal(await page.locator(".command-agent-list > div").count(),13);
  assert.equal(await page.locator(".command-twin-node").first().innerText().then(s=>s.includes("Source intake")),true);
  await screenshot(page,"workbench-command-center");
  await page.locator('#demoRole').selectOption('operator');
  await page.locator('.main-nav [data-nav="operations"]').click();
  outcomes.push({scenario:"EVENT_BACKED_COMMAND_CENTER",status:"PASS"});
  // Agent console: named specialist can be requested, but AI-disabled fallback has no financial effects.
  await page.locator('#caseDetail [data-tab="agent"]').click();
  await page.locator("#agentPersonaSelect").selectOption("case_management");
  await page.locator('[data-action="RUN_SELECTED_AGENT"]').click();
  await page.waitForFunction(()=>document.querySelector(".agent-result")?.textContent.includes("DETERMINISTIC_FALLBACK"));
  assert.match(await page.locator(".agent-result").innerText(),/applied actions: 0/);
  await screenshot(page,"workbench-agent-console");
  await page.locator('#caseDetail [data-tab="overview"]').click();
  assert.equal(agentApiCalls,0,"Disconnected synthetic workspace must not call the external model gateway");
  outcomes.push({scenario:"NAMED_CASE_MANAGER_ADVISORY_FALLBACK",status:"PASS"});
  // S1: straight-through processing and manual synthetic vendor response only.
  await action(page,"ACCEPT");await activeStatus(page,"AP handed over");
  assert.match(await page.locator("#caseDetail").innerText(),/\$0.00/);
  await page.locator('#caseDetail [data-action="EXPORT_AP"]').click();
  await page.locator('#caseDetail [data-tab="audit"]').click();assert.match(await page.locator(".inspector").innerText(),/HANDOVER AP/);
  await screenshot(page,"workbench-s1-handover");outcomes.push({scenario:"S1_STRAIGHT_THROUGH_AP_OUTPUT",status:"PASS"});
  await page.locator('.main-nav [data-nav="outputs"]').click();
  await page.getByRole("heading",{name:"AP-ready outputs"}).waitFor();
  assert.match(await page.locator(".output-table").innerText(),/S1-DOC/);
  assert.match(await page.locator(".output-table").innerText(),/Prepared · not posted/);
  await screenshot(page,"workbench-output-register");
  await page.locator('.output-table [data-case="S1"]').click();
  await page.getByRole("heading",{name:"Vendor debit operations"}).waitFor();
  outcomes.push({scenario:"SYNTHETIC_AP_OUTPUT_REGISTER_AND_CASE_DRILLDOWN",status:"PASS"});
  await page.locator('[data-action="CONNECT_SHARED_LEDGER"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-action="SAVE_SHARED_CASE"]'));
  assert.equal(await page.locator('.shared-intake-queue [data-gmail-workbench="LIVE-CASE-001"]').count(),1,
   "Other persisted cases must be accessible from the operations queue");
  // Persisted task ownership and cross-index search resolve to Case 360, not a second app.
  assert.equal(await page.locator('.shared-task-row[data-remote-case="LIVE-CASE-001"]').count(),1);
  await page.locator('.shared-task-row[data-remote-case="LIVE-CASE-001"]').click();
  await page.getByRole("heading",{name:"Case 360°"}).waitFor();
  assert.match(await page.locator(".remote-360").innerText(),/LIVE-CASE-001/);
  await page.locator("#globalCaseSearch").fill("PO-REMOTE");
  await page.locator("#globalCaseSearch").press("Enter");
  await page.waitForFunction(()=>document.querySelector(".remote-360")?.textContent.includes("Test remote vendor"));
  await page.locator('[data-nav="operations"]').click();
  await page.locator(".gmail-operational-workbench").waitFor();
  assert.match(await page.locator(".gmail-operational-workbench").innerText(),/LIVE-CASE-001/);
  await page.locator('[data-action="CLOSE_GMAIL_WORKBENCH"]').first().click();
  outcomes.push({scenario:"PERSISTED_TASK_WORKLIST_AND_CROSS_MESSAGE_GLOBAL_SEARCH",status:"PASS"});

  await page.locator('[data-action="SAVE_SHARED_CASE"]').click();
  await page.waitForFunction(()=>document.querySelector('[data-action="RESTORE_SHARED_CASE"]'));
  assert.equal(sharedReplays.get("S1-DOC")?.replayRevision,1);
  assert.equal(sharedReplays.get("S1-DOC")?.actions.length,1);
  // Routine reset was intentionally removed; restore a saved checkpoint without discarding the case.
  await page.locator('#caseDetail [data-action="RESTORE_SHARED_CASE"]').click();
  await activeStatus(page,"AP handed over");
  assert.equal(sharedReplays.get("S1-DOC")?.replayRevision,1);
  outcomes.push({scenario:"SYNTHETIC_PERSISTENCE_SAVE_RESTORE_NO_RESET",status:"PASS"});
  await page.locator('#caseDetail [data-tab="agent"]').click();
  await page.locator("#agentPersonaSelect").selectOption("vendor_response");
  await page.locator('[data-action="RUN_SELECTED_AGENT"]').click();
  await page.waitForFunction(()=>document.querySelector(".agent-result")?.textContent.includes("DETERMINISTIC_FALLBACK"));
  assert.equal(agentApiCalls,1,"Connected user should invoke protected agent route once");
  assert.equal(lastAgentAuth,"Bearer SYNTHETIC_BROWSER_TEST_ONLY");
   await page.locator('#agentFeedbackForm select[name="category"]').selectOption("MODEL_ERROR");
   await page.locator('#agentFeedbackForm textarea[name="reason"]').fill("AI misinterpreted an IMEI reference in the synthetic evidence.");
   await page.locator("#agentFeedbackForm button[type=submit]").click();
   await page.waitForFunction(()=>document.querySelector("#toast")?.textContent.includes("Human feedback recorded"));
   assert.equal(qualityFeedback.length,1);
   outcomes.push({scenario:"AUDITABLE_AGENT_FEEDBACK_CLASSIFIED_FOR_ADMIN_DIAGNOSIS",status:"PASS"});

  await page.locator('#caseDetail [data-tab="overview"]').click();
  outcomes.push({scenario:"AUTHORIZED_MODEL_GATEWAY_CONNECTED_OPERATOR",status:"PASS"});



  // S2: real stage-specific supervisor pause -> rejection -> dispute -> correction -> revalidation -> acceptance.
  await choose(page,"S2");await activeStatus(page,"Review required");
  assert.equal(await page.locator('#caseDetail [data-action="SUP_APPROVE"]').isDisabled(),true);
  await page.locator("#demoRole").selectOption("supervisor");await page.locator('.main-nav [data-nav="operations"]').click();await approve(page);await activeStatus(page,"Awaiting vendor");
  await action(page,"REJECT");await activeStatus(page,"Dispute investigation");
  assert.match(await page.locator("#caseDetail").innerText(),/Vendor Dispute Investigation Agent/);
  await action(page,"RECONCILE_IMEI","Synthetic correction verified against the device source record.");
  await activeStatus(page,"Review required");await approve(page);await activeStatus(page,"Awaiting vendor");
  await action(page,"ACCEPT");await activeStatus(page,"AP handed over");
  await page.locator('#caseDetail [data-tab="audit"]').click();
  assert.match(await page.locator("#caseDetail").innerText(),/OPEN DISPUTE/);
  assert.match(await page.locator("#caseDetail").innerText(),/RESUBMIT MOCK/);
  await screenshot(page,"workbench-s2-dispute-and-twin");outcomes.push({scenario:"S2_IMEI_DISPUTE_ESCALATION_CORRECTION",status:"PASS"});
  // Frozen PRD §§27-28: two distinct workflows, canonical Case 360 and handoff evidence.
  await page.locator('.main-nav [data-nav="disputes"]').click();
  await page.getByRole("heading",{name:"Dispute resolution"}).waitFor();
  assert.match(await page.locator(".dispute-brief").innerText(),/S2-DOC/);
  assert.match(await page.locator(".dispute-brief").innerText(),/Evidence comparison/);
  assert.equal(await page.locator("#caseDetail .handoff-answer").count(),5);
  for(const label of ["Why has this case come to me?","What did the AI agents already complete?","What evidence supports their conclusions?","Exactly what decision or action is required from me?","What happens after I take that action?"])assert.match(await page.locator(".handoff-card").innerText(),new RegExp(label.replace("?","\\?")));
  await screenshot(page,"workbench-dispute-specific");
  outcomes.push({scenario:"DISTINCT_DISPUTE_WORKFLOW_AND_FIVE_QUESTION_HANDOFF",status:"PASS"});
  // A resolved dispute returns to Debit Operations without a new case ID.
  await page.locator('.main-nav [data-nav="operations"]').click();
  assert.match(await page.locator("#caseDetail").innerText(),/S2-DOC/);
  assert.match(await page.locator("#caseDetail").innerText(),/AP handed over|AP_HANDED_OVER/i);
  outcomes.push({scenario:"S2_DISPUTE_RETURN_TO_DEBIT_SAME_CASE",status:"PASS"});
  await page.locator('.main-nav [data-nav="disputes"]').click();

  await page.locator('.main-nav [data-nav="case360"]').click();
  await page.getByRole("heading",{name:"Case 360°"}).waitFor();
  assert.equal(await page.locator("#case360Detail .case360-towers section").count(),3);
  assert.match(await page.locator("#case360Detail").innerText(),/OPEN DISPUTE/);
  assert.match(await page.locator("#case360Detail").innerText(),/RESUBMIT MOCK/);
  await page.locator('#case360Detail [data-case360-tab="evidence"]').click();
  assert.match(await page.locator("#case360Detail").innerText(),/Identifier comparison/);
  await page.locator('#case360Detail [data-case360-tab="knowledge"]').click();
  assert.match(await page.locator("#case360Detail").innerText(),/DE-BETA-1/);
  assert.match(await page.locator("#case360Detail").innerText(),/Required evidence under this rule/);
  const noPublicV4=await page.request.get(origin+"/vendor-debit/knowledge/v4-process-reference.json");
  assert.equal(noPublicV4.status(),404,"Full V4 knowledge must not be public static data");
  const noAuthV4=await page.request.get(origin+"/api/knowledge?view=v4");
  assert.equal(noAuthV4.status(),401,"V4 API must reject requests without operator session");
  await page.waitForFunction(()=>document.querySelector("#case360Detail")?.textContent.includes("55 A5 work definitions"));
  assert.equal(await page.locator("#case360Detail .v4-task").count(),6,"VD-01 definitions should render as six work items");
  assert.match(await page.locator("#case360Detail").innerText(),/36 rules · 24 exceptions/);
  await page.locator('#v4StageSelect').selectOption("VD-09");
  assert.match(await page.locator("#case360Detail").innerText(),/VD-09.06/);
  assert.match(await page.locator("#case360Detail").innerText(),/NOT executable in this MVP/);
  await screenshot(page,"workbench-v4-reference");
  await page.locator('#v4StageSelect').selectOption("VD-02");
  assert.match(await page.locator("#case360Detail").innerText(),/VD-02.01/);
  await page.locator("#v4Query").fill("IMEI");
  await page.locator('[data-action="SEARCH_V4"]').click();
  assert.match(await page.locator("#case360Detail").innerText(),/matching definitions across all stages/);
  outcomes.push({scenario:"FULL_V4_REFERENCE_55_A5_36_RULES_24_EXCEPTIONS_AND_AP_SCOPE",status:"PASS"});

  await page.locator('#case360Detail [data-case360-tab="communication"]').click();
  await page.waitForFunction(()=>document.querySelector("#case360Detail")?.textContent.includes("Synthetic vendor clarification"));
  assert.match(await page.locator("#case360Detail").innerText(),/Case communication history/);
  assert.match(await page.locator("#case360Detail").innerText(),/Synthetic vendor clarification/);
  await page.locator(".email-compose summary").click();
  await page.locator('[data-action="SUGGEST_EMAIL"]').click();
  await page.waitForFunction(()=>document.querySelector('#caseEmailForm textarea[name="body"]')?.value.includes("vendor debit reference"));
  assert.match(await page.locator("#draftSuggestStatus").innerText(),/Deterministic template/);
  assert.equal(draftsById.size,0,"Suggestion alone must not create an outbound message");
  await page.locator('#caseEmailForm input[name="mailbox"]').fill("demo-inbox@example.com");
  await page.locator('#caseEmailForm input[name="recipient"]').fill("vendor@example.com");
  await page.locator('#caseEmailForm textarea[name="body"]').fill("Please verify the IMEI and return the updated source records for this debit.");
  await page.locator("#caseEmailForm button[type=submit]").click();
  await page.waitForFunction(()=>document.querySelector(".case-thread")?.textContent.includes("Vendor debit S2-DOC"));
  assert.match(await page.locator("#case360Detail").innerText(),/PENDING_APPROVAL/);
  await page.locator('[data-email-action="approve"]').last().click();
  await page.waitForFunction(()=>document.querySelector("#case360Detail")?.textContent.includes("APPROVED"));
  await page.locator('[data-email-action="send"]').last().click();
  await page.waitForFunction(()=>document.querySelector("#case360Detail")?.textContent.includes("SYNTHETIC-TEST-NO-GMAIL"));
  assert.match(await page.locator("#case360Detail").innerText(),/SENT/);
  outcomes.push({scenario:"CASE_NATIVE_EMAIL_DRAFT_APPROVE_SEND_AND_HISTORICAL_THREAD",status:"PASS"});

  await page.locator('#case360Detail [data-case360-tab="outputs"]').click();
  assert.match(await page.locator("#case360Detail").innerText(),/ERP posting not confirmed/);
  await page.waitForFunction(()=>document.querySelector("#case360Detail")?.textContent.includes("Vendor resolution draft"));
  assert.match(await page.locator("#case360Detail").innerText(),/PENDING_APPROVAL/);
  const revision=sharedReplays.get("S2-DOC").replayRevision;
  const pre=await page.request.post(origin+"/api/case-ledger",{headers:{"x-demo-operator-token":"SYNTHETIC_BROWSER_TEST_ONLY"},data:{type:"COMMIT_MOCK_POSTING",caseId:"S2-DOC",expectedRevision:revision}});
  assert.equal(pre.status(),422,"Cannot post mock financial transaction before human authorization");
  assert.equal(await page.locator('[data-action="AUTHORIZE_POSTING"]').isDisabled(),true,"Review cannot authorize until all verification questions are acknowledged");
  for(const id of ["sources","references","amount","duplicate","policy"])await page.locator('[data-posting-check="'+id+'"]').check();
  assert.equal(await page.locator('[data-action="AUTHORIZE_POSTING"]').isDisabled(),false,"All review controls allow authorization");
  await page.locator('[data-action="AUTHORIZE_POSTING"]').click();
  await page.waitForFunction(()=>document.querySelector("#case360Detail")?.textContent.includes("Authorized, awaiting final click"));
  await page.locator('[data-action="COMMIT_MOCK_POSTING"]').click();
  await page.waitForFunction(()=>document.querySelector("#case360Detail")?.textContent.includes("MOCK POSTED"));
  assert.equal(postingByCase.get("S2-DOC").status,"MOCK_POSTED");
  await screenshot(page,"workbench-human-controlled-posting");
  outcomes.push({scenario:"FINANCIAL_HUMAN_AUTHORIZATION_MOCK_POSTING_AND_NO_BYPASS",status:"PASS"});
  await page.locator('#case360Detail [data-case360-tab="audit"]').click();
  assert.match(await page.locator("#case360Detail .inspector").innerText(),/Actor/);
  await page.locator('#case360Detail [data-case360-tab="timeline"]').click();
  await screenshot(page,"workbench-case360-cross-tower");
  await page.locator('#globalCaseSearch').fill("Vendor Beta");
  await page.locator('#globalCaseSearch').press("Enter");
  assert.match(await page.locator("#case360Detail").innerText(),/Vendor Beta/);
  await page.locator('#case360Detail [data-action="OPEN_DEBIT"]').click();
  await page.getByRole("heading",{name:"Vendor debit operations"}).waitFor();
  await page.locator('#caseDetail [data-action="OPEN_CASE360"]').click();
  await page.getByRole("heading",{name:"Case 360°"}).waitFor();
  assert.match(await page.locator("#case360Detail").innerText(),/OPEN DISPUTE/);
  outcomes.push({scenario:"CANONICAL_CASE360_RECONSTRUCTS_DEBIT_DISPUTE_AND_GLOBAL_SEARCH",status:"PASS"});
  await page.locator("#demoRole").selectOption("manager");
  await page.getByRole("heading",{name:"Manager performance overview"}).waitFor();
  assert.match(await page.locator("#app").innerText(),/SLA attainment/);
  await page.locator("#demoRole").selectOption("admin");
  await page.getByRole("heading",{name:"Platform & execution health"}).waitFor();
  assert.match(await page.locator("#app").innerText(),/Live model status/);
  await page.locator("#demoRole").selectOption("supervisor");
  await page.locator('.main-nav [data-nav="operations"]').click();
  outcomes.push({scenario:"MANAGER_ADMIN_ROLE_LANDINGS_NO_INVENTED_TELEMETRY",status:"PASS"});
  // S3: partial acceptance.
  await choose(page,"S3");await action(page,"PARTIAL");await activeStatus(page,"Partial handover");
  assert.match(await page.locator("#caseDetail").innerText(),/\$900.00/);
  await screenshot(page,"workbench-s3-partial");outcomes.push({scenario:"S3_PARTIAL_AP_HANDOVER",status:"PASS"});
  // S4/S5: controlled source hold and agreement correction.
  await choose(page,"S4");await activeStatus(page,"Source / rule hold");
  await action(page,"ADD_CONFIRMATION","Vendor confirmation added from a verified synthetic source.");
  await activeStatus(page,"Review required");await approve(page);await activeStatus(page,"Awaiting vendor");
  await choose(page,"S5");await activeStatus(page,"Source / rule hold");
  await action(page,"FIX_AGREEMENT","Corrected mapping from illustrative policy register.");await activeStatus(page,"Awaiting vendor");
  await screenshot(page,"workbench-s4-s5-rule-variation");outcomes.push({scenario:"S4_S5_SOURCE_AND_POLICY_GATES",status:"PASS"});
  // Global twin with recorded event counts and playback.
  await page.locator('.main-nav [data-nav="twin"]').click();
  await page.getByRole("heading",{name:"Process execution twin"}).waitFor();
  assert.match(await page.locator("#app").innerText(),/Observed stage activity/);
  await page.locator("#twinSelect").selectOption("S2");assert.match(await page.locator(".inspector").innerText(),/HANDOVER AP/);
  await page.locator("[data-event]").last().click();assert.match(await page.locator(".inspector").innerText(),/INTAKE/);
  assert.equal(await page.locator(".inspector-technical").getAttribute("open"),null,"Technical JSON starts collapsed");
  assert.match(await page.locator(".inspector").innerText(),/Actor/);
  assert.match(await page.locator(".inspector").innerText(),/Source evidence/);
  await page.locator(".inspector-technical summary").click();
  assert.match(await page.locator(".inspector-technical").innerText(),/BEFORE/);
  await screenshot(page,"workbench-process-twin");outcomes.push({scenario:"EVENT_BACKED_PROCESS_TWIN_REPLAY",status:"PASS"});
  // Productivity calls canonical weighted model.
  await page.locator('#demoRole').selectOption('manager');
  await page.locator('.main-nav [data-nav="productivity"]').click();await page.getByRole("heading",{name:"Productivity & value lab"}).waitFor();
  await page.waitForFunction(()=>document.querySelector("#labResults")?.textContent.includes("Baseline hours"));
  assert.match(await page.locator("#labResults").innerText(),/Equivalent labor-hour reduction/);
  await page.locator("#apacVolume").fill("120");await page.locator("#emeaVolume").fill("180");
  await page.locator("#residualPercent").fill("60");
  await page.locator('[data-action="CALCULATE_LAB"]').click();
  await page.waitForFunction(()=>document.querySelector("#labResults")?.textContent.includes("300"));
  await screenshot(page,"workbench-productivity");outcomes.push({scenario:"WEIGHTED_PRODUCTIVITY_SCENARIO",status:"PASS"});
  // Specialist directory and no implicit model execution.
  await page.locator('#demoRole').selectOption('admin');
  await page.locator('.main-nav [data-nav="agents"]').click();
  for(const title of ["Debit Intake & Classification Agent","Trade Evidence & IMEI Reconciliation Agent","Vendor Dispute Investigation Agent","Vendor Correspondence Drafting Agent"])assert.match(await page.locator("#app").innerText(),new RegExp(title));
  await screenshot(page,"workbench-agent-directory");outcomes.push({scenario:"FOUR_NAMED_AGENT_PERSONAS",status:"PASS"});
  // Synthetic JSON import and XSS defense (no real documents or binary OCR).
  const sample=JSON.parse(fs.readFileSync(path.resolve("vendor-debit/fixtures/structured-synthetic-cases.json"),"utf8")).cases.S1;
  sample.caseId="CUSTOM-BROWSER-1";sample.vendor='Synthetic <img src=x onerror=alert("xss")>';sample.documents[0].ref="CUSTOM-PO-1";
  await page.locator('#demoRole').selectOption('operator');
  await page.locator('.main-nav [data-nav="operations"]').click();await page.locator('[data-action="IMPORT_JSON"]').click();
  await page.locator("#jsonImport").setInputFiles({name:"custom-synthetic-case.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(sample))});
  await page.waitForFunction(()=>document.querySelector("#caseDetail")?.textContent.includes("CUSTOM-BROWSER-1"));
  assert.equal(await page.locator("#caseDetail img").count(),0);assert.deepEqual(errors,[]);
  await screenshot(page,"workbench-json-import");outcomes.push({scenario:"STRUCTURED_JSON_IMPORT_AND_XSS_SAFE_RENDER",status:"PASS"});
  // Excel: real downloadable workbook is parsed by the server and becomes a canonical case.
  await page.locator('[data-action="IMPORT_EXCEL"]').click();
  const xlsx=await page.request.get(origin+"/api/excel-template");assert.equal(xlsx.status(),200);
  await page.locator("#excelImport").setInputFiles({name:"vendor-debit-intake-template.xlsx",mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",buffer:await xlsx.body()});
  try{await page.waitForFunction(()=>document.querySelector("#caseDetail")?.textContent.includes("DEMO-EXCEL-01"),{timeout:10000});}catch(e){console.error("EXCEL_IMPORT_DIAGNOSTICS",JSON.stringify({toast:await page.locator("#toast").innerText(),caseText:(await page.locator("#caseDetail").innerText()).slice(0,700),pageErrors:errors}));throw e;}
  assert.match(await page.locator("#caseDetail").innerText(),/Awaiting vendor/);
  await screenshot(page,"workbench-excel-intake");outcomes.push({scenario:"XLSX_TEMPLATE_TO_CANONICAL_CASE",status:"PASS"});
  // Server-returned role is authoritative even when the browser initially shows Operator.
  const rolePage=await browser.newPage({viewport:{width:1280,height:900}});
  rolePage.on("dialog",dialog=>dialog.accept("SYNTHETIC_MANAGER_ROLE_TOKEN"));
  try{
   await rolePage.goto(origin+"/");await rolePage.getByRole("heading",{name:"Vendor debit operations"}).waitFor();
   await rolePage.locator('[data-action="CONNECT_SHARED_LEDGER"]').click();
   await rolePage.getByRole("heading",{name:"Manager performance overview"}).waitFor();
   assert.equal(await rolePage.locator("#demoRole").isDisabled(),true);
   assert.equal(await rolePage.locator('.main-nav [data-nav="operations"]').isVisible(),true);
   assert.equal(await rolePage.locator('.main-nav [data-nav="manager"]').isVisible(),true);
   assert.equal(await rolePage.locator("#mobileNav option[value='operations']").isDisabled(),false);
   await screenshot(rolePage,"workbench-manager-locked-role");
   outcomes.push({scenario:"SERVER_ASSIGNED_MANAGER_ROLE_AND_RESTRICTED_NAVIGATION",status:"PASS"});
  }finally{await rolePage.close();}
  // Responsive access: no horizontal overflow and the case action area remains usable.
  const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
  const mobileErrors=[];mobile.on("pageerror",e=>mobileErrors.push(e.message));
  try{
   await mobile.goto(origin+"/");await mobile.getByRole("heading",{name:"Vendor debit operations"}).waitFor();
   const width=await mobile.evaluate(()=>({document:document.documentElement.scrollWidth,viewport:window.innerWidth}));
   if(width.document>width.viewport+2){const offenders=await mobile.evaluate(()=>[...document.querySelectorAll("body *")].map(el=>({tag:el.tagName,cls:String(el.className||"").slice(0,80),id:el.id,left:Math.round(el.getBoundingClientRect().left),right:Math.round(el.getBoundingClientRect().right),width:Math.round(el.getBoundingClientRect().width)})).filter(x=>x.right>window.innerWidth+2||x.left<-2).sort((a,b)=>b.right-a.right).slice(0,20));console.error("MOBILE_OVERFLOW_OFFENDERS",JSON.stringify(offenders));}
   assert.ok(width.document<=width.viewport+2,"Unexpected mobile horizontal overflow: "+JSON.stringify(width));
   await mobile.locator('[data-action="LOAD_DEMO_SCENARIOS"]').click();
   assert.match(await mobile.locator("#caseDetail").innerText(),/Awaiting vendor response/);
   assert.equal(await mobile.locator("#mobileNav").isVisible(),true);
   await mobile.locator("#demoRole").selectOption("supervisor");
   await mobile.locator("#mobileNav").selectOption("twin");
   await mobile.getByRole("heading",{name:"Process execution twin"}).waitFor();
   await screenshot(mobile,"workbench-responsive-mobile");assert.deepEqual(mobileErrors,[]);

   // Basic automated accessibility signals; not a screen-reader or WCAG certification.
   assert.equal(await mobile.getByRole("combobox",{name:"Switch workspace"}).count(),1);
   const semantic=await mobile.evaluate(()=>{
    const ids=[...document.querySelectorAll("[id]")].map(el=>el.id);
    const dup=ids.filter((id,i)=>id&&ids.indexOf(id)!==i);
    const focusables=[...document.querySelectorAll("button:not([disabled]),a[href],select:not([disabled]),input:not([disabled])")].filter(el=>{const s=getComputedStyle(el);return s.display!=="none"&&s.visibility!=="hidden"&&el.getClientRects().length>0;}).length;
    return {duplicates:dup,focusables};
   });
   assert.deepEqual(semantic.duplicates,[],"Duplicate element IDs violate accessible label routing");
   assert.ok(semantic.focusables>=3,"Mobile workflow must expose keyboard reachable controls");
   await mobile.keyboard.press("Tab");
   const focused=await mobile.evaluate(()=>document.activeElement!==document.body&&document.activeElement?.tagName);
   assert.ok(["BUTTON","A","INPUT","SELECT"].includes(focused),"Keyboard focus must move to a control");
   outcomes.push({scenario:"MOBILE_KEYBOARD_SEMANTICS_AND_ACCESSIBLE_NAVIGATION",status:"PASS"});

   outcomes.push({scenario:"RESPONSIVE_MOBILE_LAYOUT",status:"PASS"});
  }finally{await mobile.close();}

  console.log(JSON.stringify({status:"PASS",total:outcomes.length,scenarios:outcomes,pageErrors:errors},null,2));
 }finally{fs.writeFileSync(path.join(evidence,"workbench-results.json"),JSON.stringify({scenarios:outcomes,pageErrors:errors},null,2));await page.close();await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
