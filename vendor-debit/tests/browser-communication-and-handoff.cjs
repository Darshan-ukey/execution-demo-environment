"use strict";
const {chromium}=require("playwright"),http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const email=require("../../api/case-communications"),agent=require("../../api/agent-tasks");
const routes=new Map(["communications.html","communications.js","agent-workforce.html","agent-workforce.js"].map(x=>["/vendor-debit/demo/"+x,path.resolve("vendor-debit/demo/"+x)]));
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,"http://localhost").pathname;
 if(routes.has(p)){res.setHeader("Content-Type",p.endsWith(".js")?"application/javascript":"text/html");return fs.createReadStream(routes.get(p)).pipe(res);}
 if(p!=="/api/case-communications"&&p!=="/api/agent-tasks"){res.writeHead(404);return res.end("not found");}
 const chunks=[];req.on("data",x=>chunks.push(x));req.on("end",async()=>{let body;try{body=JSON.parse(Buffer.concat(chunks).toString()||"{}")}catch{res.writeHead(400);return res.end("bad json")}
 const r={setHeader:(k,v)=>res.setHeader(k,v),status(n){res.statusCode=n;return this},json(v){res.setHeader("Content-Type","application/json");res.end(JSON.stringify(v));return this}};
 try{await(p==="/api/case-communications"?email:agent)({...req,body},r)}catch(e){res.writeHead(500);res.end(JSON.stringify({error:e.message}))}});
});
(async()=>{await new Promise(ok=>server.listen(0,"127.0.0.1",ok));const browser=await chromium.launch({headless:true}),origin="http://127.0.0.1:"+server.address().port;
 try{for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
 const page=await browser.newPage({viewport}),errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(origin+"/vendor-debit/demo/communications.html");await page.locator("#loadDemo").click();await page.waitForFunction(()=>document.querySelector("#received")?.textContent==="5");assert.equal(await page.locator("#groups").textContent(),"2");assert.equal(await page.locator("#unique").textContent(),"5");assert.equal(errors.length,0);
 const over=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.equal(over,0,"communications overflow");
 await page.goto(origin+"/vendor-debit/demo/agent-workforce.html");for(let i=0;i<7;i++)await page.locator("#next").click();await page.waitForFunction(()=>document.querySelector("#count")?.textContent==="7");assert.equal(await page.locator("#total").textContent(),"2");assert.equal(errors.length,0);const o=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.equal(o,0,"agent screen overflow");await page.close();
 }
 console.log("Communications and handoff browser tests PASS: desktop + mobile, 5 emails, 7 task events");
 }finally{await browser.close();await new Promise(ok=>server.close(ok))}})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
