"use strict";
/** 200 concurrent VIRTUAL clients against local synthetic HTTP case API (NOT production capacity certification). */
const http=require("node:http"),{performance}=require("node:perf_hooks");
const api=require("../../api/workbench");
function percentile(values,p){const a=[...values].sort((x,y)=>x-y);return +a[Math.min(a.length-1,Math.ceil(a.length*p)-1)].toFixed(1);}
async function main(){
 const server=http.createServer((req,res)=>{
  const chunks=[];req.on("data",b=>chunks.push(b));req.on("end",()=>{
   let body={};try{if(chunks.length)body=JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{res.statusCode=400;res.end("Invalid request");return;}
   const response={setHeader:(k,v)=>res.setHeader(k,v),status(n){res.statusCode=n;return this;},json(obj){res.setHeader("Content-Type","application/json");res.end(JSON.stringify(obj));return this;}};
   Promise.resolve(api({...req,body},response)).catch(e=>{res.statusCode=500;res.end(JSON.stringify({error:"LOCAL_TEST_FAILURE"}));});
  });
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const url="http://127.0.0.1:"+server.address().port+"/api/workbench",times=[],errors=[],clients=200;
 try{
  await Promise.all(Array.from({length:clients},async (_,i)=>{
   const method=i%2?"GET":"POST",started=performance.now(),payload=method==="POST"?{key:i%4===0?"S1":"S2",actions:[]}:undefined;
   try{
    const r=await fetch(url,{method,headers:{"Content-Type":"application/json","x-test-user":"virtual-"+i},body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(15000)});
    const data=await r.json();if(r.status!==200||method==="POST"&&(!data.id||!data.status)||method==="GET"&&(!Array.isArray(data.cases)||data.cases.length<5))throw Error(method+" bad response "+r.status);
    times.push(performance.now()-started);
   }catch(e){errors.push({client:i,error:String(e.message).slice(0,120)});}
  }));
 }finally{await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
 const result={status:errors.length?"FAIL":"PASS",environment:"LOCAL_SYNTHETIC_HTTP_ONLY",clients,concurrent_requests:clients,successes:times.length,failures:errors.length,p50_ms:percentile(times,0.5),p95_ms:percentile(times,0.95),p99_ms:percentile(times,0.99),errors:errors.slice(0,8),note:"Does not certify Vercel/Neon 200-user capacity, SSO or real model provider throughput"};
 console.log(JSON.stringify(result,null,2));if(errors.length||times.length!==clients)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1});
