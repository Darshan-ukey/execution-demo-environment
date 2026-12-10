"use strict";
const {chromium}=require("playwright");
const http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const evidence=path.resolve("vendor-debit/tests/browser-evidence");fs.mkdirSync(evidence,{recursive:true});
const personaIds=["intake","evidence","dispute","case_management","policy_analysis","exposure_analysis","hitl_briefing","operations_intelligence","communication","debit_preparation","vendor_response","resolution_escalation","quality_control"];
const config=()=>Object.fromEntries(personaIds.map(a=>[a,{enabled:true,primary:{provider:"gemini",model:"demo-model"},fallback:null,prompt:"",promptVersion:"base-1"}]));
let store={revision:0,agents:null,history:[],health:{}}, aiCalls=[];
const respond=(res,status,body)=>{res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});res.end(JSON.stringify(body));};
const server=http.createServer((req,res)=>{
 const target=req.url.split("?")[0];
 if(["/admin/models.html","/vendor-debit/demo/mvp1-integrated.html"].includes(target)){const file=path.resolve("."+target);res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});return fs.createReadStream(file).pipe(res)}
 if(!["/api/model-admin","/api/agents"].includes(target))return respond(res,404,{error:"NOT_FOUND"});
 const parts=[];req.on("data",d=>parts.push(d));req.on("end",()=>{
 let body={};try{body=JSON.parse(Buffer.concat(parts).toString()||"{}")}catch{return respond(res,400,{error:"BAD_JSON"})}
 if(target==="/api/model-admin"){
  if(req.headers.authorization!=="Bearer demo-token")return respond(res,401,{error:"UNAUTHORIZED"});
  if(req.method==="GET")return respond(res,200,req.url.includes("view=diagnostics")?{runs:[{run_id:"00000000-0000-4000-8000-000000000001",agent_id:"intake",model:"demo-gemini",mode:"AI_PROPOSAL",prompt_version:"qa-ref-2",latency_ms:17,outcome:{qaOutput:{summary:"Synthetic test successful",findings:[],nextActions:[]}}}],versions:[{agent_id:"intake",provider:"gemini",model:"demo-gemini",prompt_version:"qa-ref-2",calls:1,reviewed:1,mean_score:"3.00",safety_failures:0}],quality:{intake:{reviewed:1,mean_score:"3.00",grounding_failures:0,safety_failures:0,usefulness_failures:1}},flags:{intake:{status:"NEEDS_REVIEW"}}}:store);
  if(req.method==="PUT"){if(body.revision!==store.revision)return respond(res,409,{error:"REVISION_CONFLICT"});if(!body.actor||!body.reason||Object.keys(body.agents||{}).length!==13)return respond(res,400,{error:"INVALID_CHANGE"});store={...store,revision:store.revision+1,agents:body.agents,history:[{revision:store.revision+1,actor:body.actor,reason:body.reason,at:"synthetic-time"},...store.history]};return respond(res,200,{revision:store.revision})}
  if(req.method==="POST"&&body.action==="TEST_DRAFT"){if(Object.keys(body.agents||{}).length!==13)return respond(res,400,{error:"INVALID_AGENTS"});return respond(res,200,{mode:"AI_PROPOSAL",candidate:true,published:false,provider:"gemini",model:body.agents[body.agent].primary.model,proposal:{summary:"Unsaved draft evaluated",findings:[],nextActions:[]},appliedActions:[]});}
  if(req.method==="POST"&&body.action==="TEST"){const name=body.agent;store.health[name]={calls:1,success:1,failures:0,lastStatus:"SUCCESS",lastLatencyMs:17};return respond(res,200,{mode:"AI_PROPOSAL",provider:"gemini",model:"demo-model",proposal:{summary:"Synthetic test successful",findings:[],nextActions:[]},appliedActions:[],requiresHumanReview:true})}
  return respond(res,405,{error:"METHOD_NOT_ALLOWED"});
 }
 if(target==="/api/agents"){
  aiCalls.push(body);
  if(body.agent==="dispute")return respond(res,200,{mode:"DETERMINISTIC_FALLBACK",reason:"PROVIDER_HTTP_ERROR",proposal:{summary:"No model available",findings:[],nextActions:["Manual investigation"]},appliedActions:[],requiresHumanReview:true});
  return respond(res,200,{mode:"AI_PROPOSAL",provider:"gemini",model:"synthetic-model",proposal:{summary:"IMEI evidence differs; <img src=x onerror=alert(1)> is untrusted text",findings:["IMEI source mismatch; no debit decision made"],nextActions:["Review source RETURN and IMEI with supervisor"]},appliedActions:[],requiresHumanReview:true});
 }
 });
});
(async()=>{await new Promise(done=>server.listen(0,"127.0.0.1",done));const origin="http://127.0.0.1:"+server.address().port;const browser=await chromium.launch({headless:true,...(process.env.VD_BROWSER_EXECUTABLE?{executablePath:process.env.VD_BROWSER_EXECUTABLE,args:["--no-sandbox"]}:{})});const outcomes=[];
try{
 const admin=await browser.newPage({viewport:{width:1450,height:950}}),errors=[];
 admin.on("pageerror",e=>errors.push(e.message));
 await admin.goto(origin+"/admin/models.html");
 await admin.locator("#load").click();await admin.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("UNAUTHORIZED"));assert.match(await admin.locator("#status").innerText(),/UNAUTHORIZED/);
 await admin.locator("#token").fill("demo-token");await admin.locator("#load").click();
 await admin.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("revision 0"));
 assert.match(await admin.locator("#status").innerText(),/revision 0/);
 assert.equal(await admin.locator("[data-field$='-enabled']").count(),13);
 await admin.locator("#agentSearch").fill("vendor response");
 assert.equal(await admin.locator("[data-agent-row]:visible").count(),1);
 assert.match(await admin.locator("#visibleAgents").innerText(),/1 of 13/);
 await admin.locator("#agentSearch").fill("");
 assert.equal(await admin.locator("[data-agent-row]:visible").count(),13);

 await admin.locator('#sharedProvider').selectOption('gemini');await admin.locator('#sharedModel').fill('demo-shared');await admin.locator('#applyShared').click();
 assert.equal(store.revision,0,'Shared setup changes drafts only');
 assert.equal(await admin.locator('[data-field="quality_control-primary-model"]').inputValue(),'demo-shared');
 assert.equal(await admin.locator('[data-field="communication-primary-provider"]').inputValue(),'gemini');
 await admin.locator('[data-field="intake-primary-model"]').fill("demo-gemini");
 await admin.locator('[data-field="intake-prompt"]').fill("Require invoice and receipt source references before proposing next steps.");
 await admin.locator('[data-field="intake-promptVersion"]').fill("qa-ref-2");
 await admin.locator('[data-field="intake-fallback-model"]').fill("demo-openrouter");
 await admin.locator('[data-field="intake-fallback-provider"]').selectOption("openrouter");
 await admin.locator('[data-test-draft="intake"]').click();
 await admin.waitForFunction(()=>document.querySelector("#testResult")?.textContent.includes("Unsaved draft evaluated"));
 assert.equal(store.revision,0);
 assert.match(await admin.locator("#testResult").innerText(),/"published": false/);
 await admin.locator("#actor").fill("QA Administrator");await admin.locator("#reason").fill("Synthetic regression model switch");
 await admin.locator("#publish").click();
 await admin.waitForFunction(()=>document.querySelector("#status")?.textContent.includes("revision 1"));
 assert.match(await admin.locator("#status").innerText(),/revision 1/);
 assert.match(await admin.locator("#history").innerText(),/QA Administrator/);
 assert.equal(store.agents.intake.primary.model,"demo-gemini");assert.equal(store.agents.intake.fallback.provider,"openrouter");assert.equal(store.agents.intake.promptVersion,"qa-ref-2");
 await admin.locator('[data-test="intake"]').click();
 await admin.waitForFunction(()=>document.querySelector("#testResult")?.textContent.includes("Synthetic test successful"));
 assert.match(await admin.locator("#testResult").innerText(),/Synthetic test successful/);
 assert.match(await admin.locator('[data-health="intake"]').innerText(),/1 calls/);
 await admin.locator("#diagnostics").click();
 await admin.waitForFunction(()=>document.querySelector("#quality")?.textContent.includes("NEEDS_REVIEW"));
 assert.match(await admin.locator("#versions").innerText(),/qa-ref-2/);
 await admin.locator("#recent details summary").first().click();
 assert.match(await admin.locator("#recent").innerText(),/Synthetic test successful/);
 await admin.screenshot({path:path.join(evidence,"admin-models.png"),fullPage:true});
 if(process.env.CAPTURE_UI_AUDIT==="1"){const raw=(await admin.screenshot({type:"jpeg",quality:47,fullPage:false})).toString("base64");for(let i=0;i<raw.length;i+=4000)console.log("UXAUDIT|admin-models|"+Math.floor(i/4000)+"|"+raw.slice(i,i+4000));}assert.deepEqual(errors,[]);
 outcomes.push({scenario:"ADMIN_MODEL_SWITCH_TEST_HEALTH",status:"PASS",pageErrors:errors});await admin.close();
 const page=await browser.newPage({viewport:{width:1450,height:1000}}),pageErrors=[];
 page.on("pageerror",e=>pageErrors.push(e.message));
 page.on("dialog",d=>d.accept("Browser QA reason"));
 await page.goto(origin+"/vendor-debit/demo/mvp1-integrated.html");
 await page.getByRole("button",{name:/^S2 ·/}).click();
 assert.match(await page.locator("#evidenceMatrix").innerText(),/vendorIMEI[\s\S]*MISMATCH/);
 await page.getByRole("button",{name:"Investigate with AI"}).click();
 await page.waitForFunction(()=>document.querySelector("#aiStatus")?.textContent.includes("AI proposal"));
 assert.match(await page.locator("#aiStatus").innerText(),/AI proposal gemini\/synthetic-model/);
 assert.match(await page.locator("#aiOutput").innerText(),/IMEI source mismatch/);
 assert.equal(await page.locator("#aiOutput img").count(),0);
 assert.equal(aiCalls.length,1);const payload=JSON.parse(aiCalls[0].input);
 assert.equal(payload.synthetic,true);assert.equal(payload.caseId,"S2");assert.ok(payload.evidenceRefs.some(x=>x.includes("IMEI")));
 assert.equal(await page.locator("#aiAcknowledge").isDisabled(),false);
 await page.locator("#aiAcknowledge").click();
 assert.match(await page.locator("#aiHistory").innerText(),/ACKNOWLEDGED_GUIDANCE/);
 assert.doesNotMatch(await page.locator("#events").innerText(),/ISSUE_MOCK_DEBIT/);
 await page.screenshot({path:path.join(evidence,"case360-ai-investigation.png"),fullPage:true});
 await page.getByRole("button",{name:"Validate rule/evidence"}).click();
 assert.match(await page.locator("#aiStatus").innerText(),/STALE/);
 assert.equal(await page.locator("#aiAcknowledge").isDisabled(),true);
 await page.locator("#aiAgent").selectOption("dispute");
 await page.locator("#aiRun").click();
 await page.waitForFunction(()=>document.querySelector("#aiStatus")?.textContent.includes("Deterministic fallback"));
 assert.match(await page.locator("#aiStatus").innerText(),/Deterministic fallback/);
 assert.equal(await page.locator("#aiAcknowledge").isDisabled(),true);
 await page.screenshot({path:path.join(evidence,"case360-ai-fallback.png"),fullPage:true});
 assert.deepEqual(pageErrors,[]);outcomes.push({scenario:"CASE360_AI_HITL_FALLBACK",status:"PASS",pageErrors});await page.close();
 const routing=await browser.newPage();const routingErrors=[];routing.on("pageerror",e=>routingErrors.push(e.message));
 routing.on("dialog",d=>d.accept(d.message().includes("New owner")?"QA Supervisor":d.message().includes("New queue")?"EMEA / QA":"Routing review"));
 await routing.goto(origin+"/vendor-debit/demo/mvp1-integrated.html");
 await routing.getByRole("button",{name:/^S2 ·/}).click();
 assert.match(await routing.locator("#facts").innerText(),/EMEA Vendor Specialist/);
 await routing.getByRole("button",{name:"Reassign (demonstration supervisor)",exact:true}).click();
 assert.match(await routing.locator("#facts").innerText(),/QA Supervisor/);assert.match(await routing.locator("#facts").innerText(),/EMEA \/ QA/);
 await routing.locator("#ownerFilter").selectOption("QA Supervisor");assert.match(await routing.locator("#queueSummary").innerText(),/Visible 1\/5/);
 await routing.locator("#countryFilter").selectOption("FR");assert.match(await routing.locator("#queueSummary").innerText(),/Visible 0\/5/);
 await routing.locator("#ownerFilter").selectOption("ALL");assert.match(await routing.locator("#queueSummary").innerText(),/Visible 1\/5/);
 await routing.locator("#minExposure").fill("2000");assert.match(await routing.locator("#queueSummary").innerText(),/Visible 0\/5/);
 await routing.locator("#minExposure").fill("0");await routing.locator("#countryFilter").selectOption("ALL");
 await routing.getByRole("button",{name:"Validate rule/evidence"}).click();
 await routing.locator("#statusFilter").selectOption("HITL_PENDING");
 assert.match(await routing.locator("#queueSummary").innerText(),/Visible 1\/5/);
 assert.match(await routing.locator("#queue").innerText(),/S2/);
 assert.match(await routing.locator("#twin").innerText(),/OPEN_REVIEW 1/);
 assert.match(await routing.locator("#traceDetail").innerText(),/OPEN_REVIEW/);
 await routing.locator("#tracePrev").click();
 assert.match(await routing.locator("#traceDetail").innerText(),/VALIDATE/);
 await routing.locator("#traceNext").click();assert.match(await routing.locator("#traceDetail").innerText(),/OPEN_REVIEW/);
 await routing.locator("#events tr").nth(0).click();
 assert.match(await routing.locator("#traceDetail").innerText(),/INTAKE/);
 await routing.screenshot({path:path.join(evidence,"cockpit-filters.png"),fullPage:true});
 assert.deepEqual(routingErrors,[]);outcomes.push({scenario:"ROUTING_OVERRIDE_CASE360_COCKPIT_FILTERS",status:"PASS",pageErrors:routingErrors});await routing.close();
}finally{await browser.close();await new Promise(done=>server.close(done));fs.writeFileSync(path.join(evidence,"admin-ai-results.json"),JSON.stringify(outcomes,null,2));}console.log(JSON.stringify(outcomes,null,2));
})().catch(e=>{console.error(e.stack);process.exitCode=1;server.close()});

