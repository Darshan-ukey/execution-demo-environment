"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {chromium}=require("playwright"),{makeCase}=require("../core/fo-operational-case");
const source={sender:"requester@example.test",subject:"Fictional operational approval",body:"Please validate this commercial request."};
const fields={vendor_name:{value:"Example Vendor",confidence:.99,status:"EXTRACTED",evidence:{quote:"Example Vendor",page:1}},reseller_id:{value:"R",confidence:.98,status:"EXTRACTED",evidence:{quote:"Reseller R",page:1}}};
const fact=(value)=>({value,confidence:.98,status:"EXTRACTED",evidence:{quote:"L1 VPN1 2 100.00 10.00",page:1}});
const line={fields:{line_id:fact("L1"),vpn:fact("VPN1"),quantity:fact(2),base:fact(10000),funding:fact(1000)},sourceValues:{}};
function make(id,held=false){
 const prepared={status:held?"HELD":"READY_FOR_EXISTING_EXECUTION_GATE",code:held?"FO_COMMERCIAL_REVIEW_REQUIRED":null,configRevision:1,asOf:"2026-12-18",reference:{requestRef:"RQ",approvalRef:"A",expectedRequestRevision:1,expectedCommercialRevision:1},email:{fields,lines:[line]},document:{fields:{...fields,end_user_name:{value:"Example Customer",confidence:.95,status:"EXTRACTED",evidence:{quote:"End customer Example Customer",page:2}}},lines:[line]},input:{email:{vendor_name:"Example Vendor",vendor_id:"V",country_code:"GB",programme_id:"P",approval_ref:"A",reseller_id:"R",currency:"GBP",valid_from:"2026-12-01",valid_to:"2027-01-31"},sourceEvidence:{documentSha256:"a".repeat(64)}},validation:{ready:!held,route:"SO_COP_SUBMIT",policyRevision:1,checks:[{id:"APPROVAL",stage:"approval",result:"PASS",reason:"Matched",expected:"A",observed:"A",applicability:"REQUIRED"},{id:"OPTIONAL",stage:"customer",result:"NA",reason:"Not applicable",applicability:"NOT_APPLICABLE"},{id:"SOURCE_VALUE",stage:"pricing",result:held?"FAIL":"PASS",expected:1000,observed:held?2000:1000,reason:"Exact minor-unit comparison",applicability:"REQUIRED"}],actions:held?[]:["SUBMIT_REQUEST"],control:{lineCount:1,quantity:2,fundingMinor:2000,currency:"GBP",tat:{status:"LATE",elapsedMinutes:61,limitMinutes:60,assessedAt:"2026-12-18T10:01:00Z"}}},operationalLines:[{line_id:"L1",vpn:"VPN1",sku:"SKU1",quantity:2,base_minor:10000,funding_minor:1000,currency:"GBP"}],trace:[{task:"fo_validation",status:held?"REVIEW":"PASS",at:"2026-12-18T10:01:00Z",configRevision:1,promptVersion:"fo-v1",details:{checks:[]}}]};
 if(held){prepared.clarification={body:"Please provide the missing approval revision.",fields:["approval revision"],requiresHumanReview:true,autoEligible:false};prepared.replayCandidates=[{id:"b".repeat(64),chunk:{id:"DOC",page:1,text:"Frozen source fragment"},original:{status:"FAILED",configRevision:1,promptVersion:"fo-v1"}}];}
 return makeCase({caseId:id,messageId:"MSG-"+id,source,documents:[{attachment_id:"ATT",filename:"approval.pdf",mime_type:"application/pdf"}],prepared,actor:"Browser test"});
}
(async()=>{
 const html=fs.readFileSync(path.join(__dirname,"../demo/lifecycle-standalone.html")),server=http.createServer((req,res)=>{res.setHeader("Content-Type","text/html");res.end(html);});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const browser=await chromium.launch({headless:true}),page=await browser.newPage(),errors=[],requests=[],cases=[make("VD-FO-READY"),make("VD-FO-HELD",true),make("VD-FO-REVIEW",true),make("VD-FO-PENDING"),make("VD-FO-NONRETRY"),make("VD-FO-ACTIVITY")];page.on("pageerror",e=>errors.push(e.message));
 const review=cases[2];review.operational.email=structuredClone(review.operational.email);review.operational.email.fields.reseller_id.confidence=.6;review.operational.email.fields.reseller_id.status="REVIEW";review.operational.email.issues=[{code:"LOW_CONFIDENCE",field:"reseller_id"}];
 for(const c of [cases[3],cases[4]]){c.operational.status=c===cases[3]?"LOAD_PENDING":"VERIFICATION_FAILED";c.operational.verification={actionId:"TEST",verificationStatus:c===cases[3]?"PENDING":"FAIL",canHandoff:false,observed:{retryEligible:c===cases[3]}};}
 const bridge=cases[5];bridge.stage=1;bridge.queue="Back Office";bridge.operational.status="VERIFIED";bridge.operational.verification={actionId:"ACT-FO",verificationStatus:"PASS",canHandoff:true};
 try{
  await page.goto("http://127.0.0.1:"+server.address().port);await page.waitForFunction(()=>!!window.LifecycleDemo);
  await page.route("**/api/case-ledger**",route=>{
   const req=route.request();if(!req.headers()["x-demo-operator-token"])return route.fulfill({status:401,json:{error:"DEMO_ACCESS_REQUIRED"}});
   if(req.method()==="GET")return route.fulfill({json:req.url().includes("lifecycle-status")?{autonomyEnabled:false,schedulerCredentialConfigured:false,operationalMode:true,boDirectEntry:true}:{cases}});
   const body=req.postDataJSON();requests.push(body);const c=cases.find(x=>x.id===body.caseId);
   if(body.type==="LIFECYCLE_FO_REPLAY"){c.operational.replayResults=[{mode:"ISOLATED_REPLAY",canAdvance:false,promptVersion:"fo-v2",candidateId:body.candidateId}];c.version++;return route.fulfill({json:c});}
   if(body.type==="LIFECYCLE_FO_CONFIRM"){
    assert.equal(body.caseId,"VD-FO-REVIEW");assert.equal(body.expectedVersion,c.version);assert.equal(body.sourceKind,"email");assert.equal(body.field,"reseller_id");assert.equal(body.reason,"Compared exact cited source value");assert.equal("value" in body,false);
    c.operational.email.fields.reseller_id.status="HUMAN_CONFIRMED";c.operational.email.issues=[];c.version++;return route.fulfill({json:c});
   }
   if(body.type==="LIFECYCLE_ACTION"&&body.action.type==="OPERATIONAL_RETRY_LOAD"){
    assert.equal(body.caseId,"VD-FO-PENDING");assert.equal(body.expectedVersion,c.version);assert.equal(body.action.reason,"Reviewed fictional pending load");c.operational.status="AWAITING_VERIFICATION";c.operational.verification=null;c.version++;return route.fulfill({json:c});
   }
   if(body.type==="LIFECYCLE_ACTION"&&body.action.type==="SIMULATE_COMMERCIAL_ACTIVITY"){
    assert.equal(body.caseId,"VD-FO-ACTIVITY");assert.equal(body.expectedVersion,c.version);assert.deepEqual(body.action,{type:"SIMULATE_COMMERCIAL_ACTIVITY"});
    c.operational.commercialActivity={receipt:{invoiceId:"INV-CI-1",commercialId:"B",commercialRevision:2,recipeId:"GENERIC-CI",recipeRevision:1,grossQuantity:2,netQuantity:1,expectedFundingMinor:1000,currency:"GBP"},verification:{status:"EVIDENCE_READY_FOR_BO",verified:true,canPrepareClaim:false}};c.version++;return route.fulfill({json:c});
   }
   if(body.type==="LIFECYCLE_ACTION"&&body.action.type==="BO_VALIDATE_CLAIM"){
    assert.equal(body.caseId,"VD-FO-ACTIVITY");assert.equal(body.expectedVersion,c.version);assert.deepEqual(body.action,{type:"BO_VALIDATE_CLAIM"});
    c.operational.boAdmission={status:"READY_FOR_BO_SUBMIT",claimOrigin:"BACK_OFFICE",amountMinor:1000,quantity:1,currency:"GBP",lines:[{invoice:"INV-CI-1",invoiceLine:"L1",vpn:"VPN1",grossQuantity:2,returnQuantity:1,quantity:1,unitMinor:1000,amountMinor:1000,currency:"GBP"}]};c.version++;return route.fulfill({json:c});
   }
   if(body.type==="LIFECYCLE_ACTION"&&body.action.type==="SUBMIT"&&c.id==="VD-FO-ACTIVITY"){
    assert.equal(c.operational.boAdmission.status,"READY_FOR_BO_SUBMIT");assert.equal(body.expectedVersion,c.version);assert.deepEqual(body.action,{type:"SUBMIT"});
    c.operational.boClaim={receipt:{claimId:"CLAIM-CI",reference:"DN-CI",amountMinor:1000,quantity:1,currency:"GBP"},verification:{status:"VERIFIED_CLAIM",verified:true,canPost:false}};c.stage=2;c.queue='Collection';c.version++;return route.fulfill({json:c});
   }
   if(body.type==="LIFECYCLE_ACTION"&&body.action.type==="BO_MATCH_PREPARE"){
    assert.equal(c.stage,2);assert.equal(body.expectedVersion,c.version);
    c.operational.boPayment={status:"READY_FOR_MATCH_REVIEW",currency:"GBP",claimMinor:1000,allocationMinor:1000,residualMinor:0,observed:{observedPaidMinor:1000,lines:[{invoice:"INV-CI-1",vpn:"VPN1",claimQuantity:1,observedPaidQuantity:1,claimMinor:1000,observedPaidMinor:1000,amountDifferenceMinor:0}]}};c.version++;return route.fulfill({json:c});
   }
   if(body.type==="LIFECYCLE_ACTION"&&body.action.type==="BO_MATCH_SUBMIT"){
    assert.equal(c.stage,2);assert.equal(body.expectedVersion,c.version);
    c.operational.boMatch={receipt:{allocationMinor:1000,residualMinor:0,currency:"GBP"},verification:{status:"VERIFIED_SIMULATED_MATCH",verified:true,canPostAP:false}};c.version++;return route.fulfill({json:c});
   }
   if(body.type==="LIFECYCLE_ACTION"&&body.action.type==="BO_SETTLEMENT_PREPARE"){
    assert.equal(c.stage,2);assert.equal(body.expectedVersion,c.version);
    c.operational.boSettlementPlan={status:"READY_FOR_SIMULATED_AP",residualMinor:0,currency:"GBP"};c.stage=3;c.queue="AP Posting";c.version++;return route.fulfill({json:c});
   }
   if(body.type==="LIFECYCLE_ACTION"&&body.action.type==="BO_SETTLEMENT_SUBMIT"){
    assert.equal(c.stage,3);assert.equal(body.expectedVersion,c.version);
    c.operational.boSettlement={receipt:{kind:"SIMULATED_AP",amountMinor:1000,currency:"GBP"},verification:{status:"VERIFIED_SIMULATED_AP",verified:true}};c.posted=true;c.queue="Reconciliation";c.version++;return route.fulfill({json:c});
   }
   if(body.type==="LIFECYCLE_ACTION"&&body.action.type==="BO_CLOSE_SIMULATED"){
    assert.equal(c.stage,3);assert.equal(body.expectedVersion,c.version);
    c.operational.boSettlement.closure={status:"CLOSED_SIMULATED"};c.stage=4;c.queue="Closed";c.version++;return route.fulfill({json:c});
   }
   if(body.type==="LIFECYCLE_BO_ADMIT"){
    assert.equal(body.kind,"CREDIT");assert.equal(body.sourceId,"CREDIT-CI");
    const d=cases.find(x=>x.id==="VD-BO-DIRECT")||make("VD-BO-DIRECT");d.stage=1;d.queue="Back Office";d.currency="GBP";d.operational.directEntry={kind:"CREDIT",sourceId:"CREDIT-CI"};d.operational.boAdmission={status:"WAIT_CLAIM",credit:{credit:{credit_reference:"CREDIT-CI"},balance:{unallocated_minor:40000}}};d.operational.execution=null;d.handoffReason="WAIT_CLAIM";if(!cases.includes(d))cases.push(d);return route.fulfill({json:d});
   }
   if(body.type==="LIFECYCLE_ACTION"&&body.action.type==="SUBMIT"){
    c.operational.status="VERIFICATION_FAILED";c.operational.verification={actionId:"TEST",verificationStatus:"FAIL",canHandoff:false};c.operational.code="FO_VERIFICATION_FAILED";c.version++;return route.fulfill({json:c});
   }
   return route.fulfill({status:400,json:{error:"UNEXPECTED_TEST_REQUEST"}});
  });
  await page.locator('[data-act="connect"]').first().click();await page.locator("#backendToken").fill("mock-browser-only");await page.locator("#connectConfirm").click();await page.waitForFunction(()=>document.getElementById("environmentMode").textContent.includes("Connected"));
  const open=id=>page.evaluate(id=>window.LifecycleDemo.openCase(id),id);
  await open("VD-FO-HELD");
  assert.match(await page.locator("#app").innerText(),/TAT LATE/);
  assert.match(await page.locator("#app").innerText(),/Clarification PREPARED_NOT_SENT/);
  assert.match(await page.locator("#app").innerText(),/Example Customer/);
  assert.match(await page.locator("#app").innerText(),/VPN1/);
  assert.equal(await page.locator('[data-act="submit"]').count(),0);
  await page.locator('[data-tab="agents"]').click();assert.match(await page.locator("#app").innerText(),/Isolated subtask replay/);
  await page.locator('[data-act="opreplay"]').click();await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("Replay · Completed"));
  assert.equal(requests.filter(x=>x.type==="LIFECYCLE_FO_REPLAY").length,1);
  assert.equal(cases[1].stage,0);
  await open("VD-FO-READY");await page.locator('[data-act="submit"]').click();
  await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("VERIFICATION_FAILED"));
  assert.equal(cases[0].stage,0);assert.equal(await page.locator('[data-act="submit"]').count(),0);
  assert.equal(requests.filter(x=>x.type==="LIFECYCLE_ACTION").length,1);
  await open("VD-FO-REVIEW");await page.locator('[data-act="opconfirm"]').click();
  await page.locator("#opConfirmReason").fill("Compared exact cited source value");await page.locator("#confirmModal").click();
  await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("HUMAN_CONFIRMED"));
  assert.equal(await page.locator('[data-act="opconfirm"]').count(),0);assert.equal(await page.locator('[data-act="submit"]').count(),0);
  await open("VD-FO-NONRETRY");assert.equal(await page.locator('[data-act="opretry"]').count(),0);
  await open("VD-FO-PENDING");await page.locator('[data-act="opretry"]').click();
  await page.locator("#opRetryReason").fill("Reviewed fictional pending load");await page.locator("#confirmModal").click();
  await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("AWAITING_VERIFICATION"));
  assert.equal(await page.locator('[data-act="opretry"]').count(),0);assert.equal(await page.locator('[data-act="submit"]').count(),0);
  assert.equal(await page.locator('[data-act="opactivity"]').count(),0);
  await open("VD-FO-ACTIVITY");await page.locator('[data-act="opactivity"]').click();
  await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("EVIDENCE_READY_FOR_BO"));
  assert.match(await page.locator("#app").innerText(),/INV-CI-1/);assert.match(await page.locator("#app").innerText(),/Net eligible 1 units/);
  assert.equal(await page.locator('[data-act="opactivity"]').count(),0);assert.equal(await page.locator('[data-act="submit"]').count(),0);
  assert.equal(requests.filter(x=>x.action?.type==="SIMULATE_COMMERCIAL_ACTIVITY").length,1);
  assert.equal(await page.locator('[data-act="opclaimsubmit"]').count(),0);
  await page.locator('[data-act="opclaimvalidate"]').click();await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("READY_FOR_BO_SUBMIT"));
  assert.match(await page.locator("#app").innerText(),/Validated claim: GBP 10.00/);
  await page.locator('[data-act="opclaimsubmit"]').click();await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("VERIFIED_CLAIM"));
  assert.match(await page.locator("#app").innerText(),/DN-CI/);assert.equal(await page.locator('[data-act="opclaimsubmit"]').count(),0);
  assert.equal(requests.filter(x=>x.action?.type==="BO_VALIDATE_CLAIM").length,1);
  assert.equal(bridge.stage,2);assert.match(await page.locator("#app").innerText(),/Collection/);
  await page.locator('[data-act="opmatchprepare"]').click();await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("READY_FOR_MATCH_REVIEW"));
  assert.match(await page.locator("#app").innerText(),/Supported match GBP 10.00/);
  await page.locator('[data-act="opmatchsubmit"]').click();await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("VERIFIED_SIMULATED_MATCH"));
  assert.equal(await page.locator('[data-act="opmatchsubmit"]').count(),0);assert.equal(requests.filter(x=>x.action?.type==="BO_MATCH_SUBMIT").length,1);
  assert.equal(await page.locator('[data-act="opclose"]').count(),0);
  await page.locator('[data-act="opsettleprepare"]').click();await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("READY_FOR_SIMULATED_AP"));
  assert.equal(bridge.stage,3);assert.match(await page.locator("#app").innerText(),/AP Posting/);
  await page.locator('[data-act="opsettlesubmit"]').click();await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("VERIFIED_SIMULATED_AP"));
  assert.match(await page.locator("#app").innerText(),/Reconciliation/);
  await page.locator('[data-act="opclose"]').click();await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("CLOSED_SIMULATED"));assert.equal(bridge.stage,4);
  await page.locator('[data-act="back"]').first().click();await page.locator('[data-act="boadmit"]').click();
  await page.locator("#boKind").selectOption("CREDIT");await page.locator("#boSourceId").fill("CREDIT-CI");await page.locator("#confirmModal").click();
  await page.waitForFunction(()=>document.querySelector("#app").textContent.includes("WAIT_CLAIM"));
  assert.match(await page.locator("#app").innerText(),/Unallocated GBP 400.00/);
  assert.equal(await page.locator('[data-act="opactivity"]').count(),0);assert.equal(await page.locator('[data-act="opclaimsubmit"]').count(),0);



  assert.equal(requests.filter(x=>x.type==="LIFECYCLE_FO_CONFIRM").length,1);
  assert.equal(requests.filter(x=>x.action?.type==="OPERATIONAL_RETRY_LOAD").length,1);assert.deepEqual(errors,[]);
  console.log("PASS focused FO browser: conditional evidence, TAT, held clarification, isolated replay, verification failure, exact field confirmation, eligible pending-load recovery BO claim admission/submit, Collection matching, simulated AP/closure and independent credit-first hold (mock API)");
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
