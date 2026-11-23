"use strict";
/** In-browser handoff acceptance over an isolated fake HTTP transport.
 * The common engine is real; the Gmail and ledger transport is simulated.
 * PostgreSQL persistence and financial role controls are tested separately. */
const {chromium}=require("playwright");
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const assert=require("node:assert/strict");
const workbench=require("../../api/workbench");
const common=require("../core/channel-neutral-case-processing");
const caseId="VD-COMMON-EMAIL-001",stamp="2026-11-23T08:00:00.000Z";
let stage=common.register({channel:"EMAIL",caseId,sourceId:"gmail-ci-mail-001",
 candidate:{vendor:"Vendor Alpha",claimType:"SHORTAGE"},verifiedSourceRefs:[]});
const messages=[{message_id:"gmail-ci-mail-001",subject:"Shortage vendor debit: PO-445",
 body:"Trade shortage inquiry; PO, invoice and receipt require review.",summary:"Unverified shortage case",
 source:"GMAIL",sent_at:stamp}];
const tasks=[{id:caseId+":CLASSIFY",agentId:"intake",state:"COMPLETED",
 inputRefs:["gmail-ci-mail-001"],output:{candidateClaimType:"SHORTAGE",modelUsed:false}},
 {id:caseId+":EVIDENCE",agentId:"evidence",state:"WAIT_HUMAN",inputRefs:["gmail-ci-mail-001"]}];
const assets=new Map(["workbench.html","workbench.js","workbench.css"].map(name=>
 ["/vendor-debit/demo/"+name,path.resolve("vendor-debit/demo/"+name)]));
const send=(res,status,body)=>{res.statusCode=status;res.setHeader("content-type","application/json");res.end(JSON.stringify(body));};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1"),p=u.pathname;
 if(assets.has(p)){res.setHeader("content-type",p.endsWith(".css")?"text/css":p.endsWith(".js")?"text/javascript":"text/html");
  return fs.createReadStream(assets.get(p)).pipe(res);}
 const parts=[];req.on("data",b=>parts.push(b));req.on("end",async()=>{
  let body={};try{body=JSON.parse(Buffer.concat(parts).toString()||"{}");}catch{return send(res,400,{error:"BAD_JSON"});}
  if(p==="/api/workbench"){
   const reply={setHeader(k,v){res.setHeader(k,v);return this;},status(n){res.statusCode=n;return this;},
    json(obj){send(res,res.statusCode||200,obj);return this;}};
   return workbench({method:req.method,body},reply);
  }
  if(p==="/api/gmail-oauth/cases")return send(res,200,{cases:[{
    case_id:caseId,vendor:"Vendor Alpha",subject:messages[0].subject,
    status:"INTAKE_HOLD",claimType:"SHORTAGE",humanTasks:1,
    executionStage:stage.stage,created_at:stamp}]});
  if(p==="/api/gmail-oauth/case")return send(res,200,{
   case_id:caseId,vendor:"Vendor Alpha",status:stage.stage,
   mailboxScope:true,messages,tasks,execution:common.project(stage),
   twin:{case:{case_id:caseId,status:stage.stage},events:stage.events.map((event,i)=>({
    eventId:i+1,type:event.type,actor:event.actor||"INTAKE_ADAPTER",
    at:stamp,recordedPayload:event})),
    taskSnapshot:{tasks,execution:stage},attachments:[]},outputs:{outputs:[]}});
  if(p==="/api/gmail-oauth/workstep"&&req.method==="POST"){
   if(body.decision?.type==="AUTHORIZE_MOCK_POSTING")return send(res,403,{error:"FINANCE_AUTH_REQUIRED"});
   try{
    stage=common.applyHuman(stage,{...body.decision,actor:"QA Human Reviewer",role:"processor"});
    return send(res,200,common.project(stage));
   }catch(e){return send(res,422,{error:e.message});}
  }
  return send(res,404,{error:"NOT_FOUND"});
 });
});
(async()=>{
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on("pageerror",err=>errors.push(err.message));
  await page.goto(origin+"/vendor-debit/demo/workbench.html?gmailCase="+caseId);
  await page.locator('[data-remote-case="'+caseId+'"]').first().waitFor();
  await page.locator(".main-nav [data-nav='operations']").click();
  await page.locator('[data-gmail-workbench="'+caseId+'"]').click();
  await page.locator(".gmail-operational-workbench").waitFor();
  assert.equal(await page.locator(".remote-queue-shell").count(),1,"Persisted case must use the original queue and detail layout");
  assert.equal(await page.locator(".remote-process-flow .flow-step").count(),6,"Source-neutral processing rail must be visible");
  assert.match(await page.locator(".remote-process-flow").innerText(),/Evidence & rules/);
  assert.equal(await page.locator(".gmail-operational-workbench [data-action=REVIEW_GMAIL_CASE]").count(),0,"Separate Gmail review must not bypass standard worksteps");
  assert.equal(await page.locator(".gmail-operational-workbench [data-action=CLOSE_GMAIL_CASE]").count(),0,"Separate Gmail closure must not bypass standard worksteps");
  assert.match(await page.locator(".remote-source-panel").innerText(),/Shortage vendor debit/);
  fs.mkdirSync("vendor-debit/tests/browser-evidence",{recursive:true});
  await page.screenshot({path:"vendor-debit/tests/browser-evidence/common-source-neutral-workbench.png",fullPage:true});
  await page.locator('.gmail-operational-workbench [data-action="OPEN_CASE360"]').click();
  await page.locator(".remote-360").waitFor();
  assert.match(await page.locator(".remote-360").innerText(),/VD-COMMON-EMAIL-001/,
   "Case 360 must open directly from the persisted workbench with no demo cases loaded");
  await page.locator('.main-nav [data-nav="operations"]').click();
  await page.locator(".gmail-operational-workbench").waitFor();
  assert.match(await page.locator(".gmail-common-workstep").innerText(),/INTAKE HOLD/);
  assert.match(await page.locator(".gmail-common-workstep").innerText(),/What did automation complete/);
  await page.locator(".gmail-operational-workbench summary").first().click();
  assert.match(await page.locator(".gmail-source-body").first().innerText(),/Trade shortage inquiry/);
  assert.equal(await page.locator('[data-action="COMMON_AUTHORIZE_POSTING"]').count(),0,
   "Financial posting must be unavailable at intake hold");
  await page.locator(".gmail-human-evidence summary").click();
  const fill={commonVendor:"Vendor Alpha",commonCountry:"SG",commonAgreement:"A-1",
   commonDate:"2026-11-19",commonCurrency:"USD",commonPORef:"S1-DOC/PO",
   commonPOQty:"100",commonPOPrice:"12000",
   commonInvRef:"S1-DOC/INVOICE",commonInvQty:"100",commonInvPrice:"12000",
   commonReceiptRef:"S1-DOC/RECEIPT",commonReceiptQty:"95",
   commonEvidenceRationale:"I have verified actual PO, invoice and receipt source references."};
  for(const [id,value] of Object.entries(fill))await page.locator("#"+id).fill(value);
  await page.locator('[data-action="COMMON_RESUME_EVIDENCE"]').click();
  await page.waitForFunction(()=>document.querySelector(".gmail-common-workstep")?.textContent.includes("POSTING HUMAN REQUIRED"));
  assert.equal(stage.stage,"POSTING_HUMAN_REQUIRED");
  assert.match(await page.locator(".remote-process-flow .flow-step.active").innerText(),/Posting approval/);
  await page.screenshot({path:"vendor-debit/tests/browser-evidence/common-human-posting-hold.png",fullPage:true});
  assert.equal(await page.locator(".remote-activity-section").count(),1,"Agent task history must remain accessible");
  assert.equal(stage.runtime.snapshot.record.state.debit,"VALIDATED");
  assert.equal(stage.runtime.snapshot.record.state.vendor,"NOT_SUBMITTED");
  assert.equal(stage.runtime.postingAuthorization,null);
  assert.equal(await page.locator('[data-action="COMMON_AUTHORIZE_POSTING"]').count(),1);
  // No shared-ledger/independent finance token: UI must deny posting.
  await page.locator('[data-action="COMMON_AUTHORIZE_POSTING"]').click();
  await page.locator("#toast.error").waitFor();
  assert.match(await page.locator("#toast").innerText(),/Connect the shared ledger/);
  assert.equal(stage.stage,"POSTING_HUMAN_REQUIRED","UI denial must not change stage");
  await page.locator("[data-action=CLOSE_GMAIL_WORKBENCH]").first().click();
  await page.locator("[data-action=LOAD_DEMO_SCENARIOS]").click();
  await page.locator('[data-gmail-workbench="'+caseId+'"]').first().click();
  await page.locator(".gmail-operational-workbench").waitFor();
  assert.equal(await page.locator(".remote-queue-shell").count(),1,"Persisted case must retain processing screen when demo cases are loaded");
  assert.match(await page.locator(".remote-process-flow .flow-step.active").innerText(),/Posting approval/);
  assert.equal(errors.length,0,errors.join("; "));
  console.log(JSON.stringify({scenario:"COMMON_HUMAN_RESUME",status:"PASS",
   source:"EMAIL",transport:"INJECTED_GMAIL",stage:stage.stage,
   postingAuthorized:false,externalFinancialActions:0,browserErrors:errors.length}));
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error.stack);process.exitCode=1;server.close()});
