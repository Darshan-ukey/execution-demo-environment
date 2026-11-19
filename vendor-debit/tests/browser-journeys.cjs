"use strict";
const {chromium}=require("playwright");
const path=require("node:path"),assert=require("node:assert/strict"),fs=require("node:fs");
const dir=path.resolve("vendor-debit/tests/browser-evidence");fs.mkdirSync(dir,{recursive:true});
const outcomes=[];
(async()=>{const browser=await chromium.launch({headless:true});try{
for(const scenario of ["S1","S2","S3","S4","S5"]){const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",async dialog=>{const msg=dialog.message();await dialog.accept(msg.includes("Field:")?"identifiers":msg.includes("New value")?"MATCH":msg.includes("rationale")?"Browser QA approved correction":"Browser QA reason")});await page.goto("file://"+path.resolve("vendor-debit/demo/mvp1-integrated.html"));await page.getByRole("button",{name:new RegExp("^"+scenario+" ·")}).click();
const click=async name=>page.getByRole("button",{name,exact:true}).click();
if(scenario==="S1"){await click("Validate rule/evidence");await click("Issue MOCK debit");await click("Submit MOCK");await click("Vendor accepts");await click("AP handover");assert.match(await page.locator("#apStatus").innerText(),/HANDED_OVER/);assert.equal(await page.locator("#export").isDisabled(),false)}
if(scenario==="S2"){await click("Validate rule/evidence");assert.match(await page.locator("#decision").innerText(),/MISMATCH/);await click("Approve HITL");await click("Issue MOCK debit");await click("Submit MOCK");await click("Vendor rejects");await click("Request correction");await click("Correct evidence / agreement");await click("Revalidate corrected evidence");await click("Approve HITL");await click("Resubmit MOCK");assert.match(await page.locator("#events").innerText(),/RESUBMIT_MOCK/)}
if(scenario==="S3"){await click("Validate rule/evidence");await click("Issue MOCK debit");await click("Submit MOCK");await click("Partial accepts 40%");await click("AP handover");assert.match(await page.locator("#balance").innerText(),/900\.00/)}
if(scenario==="S4"){await click("Validate rule/evidence");assert.match(await page.locator("#rule").innerText(),/VENDOR_CONFIRMATION/);assert.match(await page.locator("#rule").innerText(),/missing|Rule/i);assert.match(await page.locator("#blocker").innerText(),/MISSING_EVIDENCE/)}
if(scenario==="S5"){await click("Validate rule/evidence");assert.match(await page.locator("#blocker").innerText(),/MISSING_AGREEMENT/);assert.match(await page.locator("#rule").innerText(),/MISSING_AGREEMENT/)}
assert.deepEqual(errors,[]);await page.screenshot({path:path.join(dir,scenario+".png"),fullPage:true});outcomes.push({scenario,status:"PASS",pageErrors:errors});await page.close();}
}finally{await browser.close();fs.writeFileSync(path.join(dir,"results.json"),JSON.stringify(outcomes,null,2));}console.log(JSON.stringify(outcomes,null,2))})().catch(e=>{console.error(e.stack);process.exitCode=1});
