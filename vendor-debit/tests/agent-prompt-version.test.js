"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const admin=require("../../api/model-admin"),gateway=require("../../api/agents");
test("published model/prompt revision is applied and run is attributed",async()=>{
 const originalRead=admin.readPg,originalRecord=admin.recordRun;let sent,recorded;
 admin.readPg=async()=>({revision:7,agents:{intake:{enabled:true,primary:{provider:"openrouter",model:"openai/gpt-4o-mini"},fallback:null,prompt:"Require source document references for every discrepancy.",promptVersion:"qa-7"}}});
 admin.recordRun=async x=>{recorded=x;return "00000000-0000-0000-0000-000000000007"};
 try{
 const result=await gateway.invoke("intake","Synthetic PO 100 received 95",{env:{DATABASE_URL:"postgres://synthetic.invalid/db",OPENROUTER_API_KEY:"synthetic"},fetchImpl:async(url,options)=>{sent=JSON.parse(options.body);return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({summary:"Evidence mismatch",findings:["Receipt short by five"],nextActions:["Ask operator to verify"]})}}]})};}});
 assert.equal(result.mode,"AI_PROPOSAL");assert.equal(result.runId,"00000000-0000-0000-0000-000000000007");
 assert.match(sent.messages[0].content,/Require source document references/);
 assert.match(sent.messages[0].content,/Never authorize debit creation/);
 assert.equal(recorded.promptVersion,"qa-7");assert.equal(recorded.configRevision,7);assert.deepEqual(result.appliedActions,[]);
 }finally{admin.readPg=originalRead;admin.recordRun=originalRecord;}
});
