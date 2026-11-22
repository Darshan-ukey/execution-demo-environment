"use strict";
const {chromium}=require("playwright"),http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const email=require("../../api/case-communications"),agent=require("../../api/agent-tasks");
const {MemoryCaseLedger}=require("../core/unified-case-ledger");
const memory=new MemoryCaseLedger();
const postgresPreview={
 ingestMessage:(...args)=>memory.ingestMessage(...args),
 executeTask:(...args)=>memory.executeTask(...args),
 async listCases(args){const r=await memory.listCases({offset:Number(args.cursor)||0,limit:args.limit});return {cases:r.cases.map(c=>({case_id:c.caseId,vendor:c.vendor,status:c.status,message_count:c.messageCount})),nextCursor:r.nextOffset===null?null:String(r.nextOffset)};},
 async getCase(caseId,args){const r=await memory.getCase(caseId,{offset:Number(args.cursor)||0,limit:args.limit});if(!r)return null;return {messages:r.messages.map(m=>({...m,message_id:m.id})),events:r.events,nextCursor:r.nextOffset};}
};
const sharedAPI=require("../../api/case-ledger").createHandler({env:{DATABASE_URL:"postgresql://fixture-only",DEMO_OPERATOR_TOKEN:"browser-test-token"},storeFactory:()=>postgresPreview});
const routes=new Map(["communications.html","communications.js","agent-workforce.html","agent-workforce.js"].map(x=>["/vendor-debit/demo/"+x,path.resolve("vendor-debit/demo/"+x)]));
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,"http://localhost").pathname;
 if(routes.has(p)){res.setHeader("Content-Type",p.endsWith(".js")?"application/javascript":"text/html");return fs.createReadStream(routes.get(p)).pipe(res);}
 if(p!=="/api/case-communications"&&p!=="/api/agent-tasks"&&p!=="/api/case-ledger"){res.writeHead(404);return res.end("Not found");}
 const chunks=[];req.on("data",x=>chunks.push(x));req.on("end",async()=>{let body;try{body=JSON.parse(Buffer.concat(chunks).toString()||"{}")}catch{res.writeHead(400);return res.end("bad json")}
 const r={setHeader:(k,v)=>res.setHeader(k,v),status(n){res.statusCode=n;return this},json(v){res.setHeader("Content-Type","application/json");res.end(JSON.stringify(v));return this}};
 try{await(p==="/api/case-communications"?email:p==="/api/case-ledger"?sharedAPI:agent)({...req,method:req.method,headers:req.headers,url:req.url,body,query:Object.fromEntries(new URL(req.url,"http://localhost").searchParams.entries())},r)}catch(e){res.writeHead(500);res.end(JSON.stringify({error:e.message}))}});
});
(async()=>{await new Promise(ok=>server.listen(0,"127.0.0.1",ok));const browser=await chromium.launch({headless:true}),origin="http://127.0.0.1:"+server.address().port;
 try{for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const page=await browser.newPage({viewport}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(origin+"/vendor-debit/demo/communications.html");await page.locator("#loadDemo").click();await page.waitForFunction(()=>document.querySelector("#received")?.textContent==="5");assert.equal(await page.locator("#groups").textContent(),"2");assert.equal(await page.locator("#unique").textContent(),"5");const preview=await page.evaluate(()=>JSON.parse(localStorage.getItem("vd-demo-communication-v1")||"null"));assert.equal(preview.cases.length,2);assert.equal(preview.decisions.length,5);assert.equal(await page.locator('a[href*="?demoCase="]').count(),2);assert.equal(errors.length,0);
 const over=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.equal(over,0,"communications overflow");
 // Shared intake: the demo's fifth email is not a cap; process a sixth without resending the previous five.
 page.once("dialog",dialog=>dialog.accept("browser-test-token"));
 await page.locator("#connectLedger").click();
 await page.waitForFunction(()=>document.querySelector("#modeLabel")?.textContent.includes("SHARED POSTGRES LEDGER"));
 await page.locator("#loadDemo").click();
 await page.waitForFunction(()=>document.querySelector("#received")?.textContent==="5");
 await page.locator('[name="messageId"]').fill("extra-message-"+viewport.width);
 await page.locator('[name="vendor"]').fill("Vendor Gamma");
 await page.locator('[name="subject"]').fill("Additional case mail");
 await page.locator('[name="invoice"]').fill("EXTRA-INVOICE-"+viewport.width);
 await page.locator('[name="body"]').fill("Additional message after the five-email sample.");
 await page.locator("#inboxForm button[type=submit]").click();
 await page.waitForFunction(()=>document.querySelector("#received")?.textContent==="6");
 assert.equal(errors.length,0,"shared ledger page errors");
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0,"shared ledger overflow");
 await page.goto(origin+"/vendor-debit/demo/agent-workforce.html");for(let i=0;i<7;i++)await page.locator("#next").click();await page.waitForFunction(()=>document.querySelector("#count")?.textContent==="7");assert.equal(await page.locator("#total").textContent(),"2");assert.equal(errors.length,0);const o=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.equal(o,0,"agent screen overflow");await page.close();
 }
 console.log("Communications and handoff browser tests PASS: desktop + mobile, 5 emails, 7 task events");
 }finally{await browser.close();await new Promise(ok=>server.close(ok))}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
