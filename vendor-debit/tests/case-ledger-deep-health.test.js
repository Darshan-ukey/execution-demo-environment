"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {createHandler}=require("../../api/case-ledger");
function request(handler,query){
 const out={code:0,body:null,setHeader(){return this;},status(v){this.code=v;return this;},json(v){this.body=v;return this;}};
 return Promise.resolve(handler({method:"GET",url:"/api/case-ledger?health=1&verify=1",query,headers:{}},out)).then(()=>out);
}
const env={DATABASE_URL:"postgres://synthetic.invalid/test",DEMO_OPERATOR_TOKEN:"synthetic-test-token"};
test("deep health performs a real read-only schema query",async()=>{
 let sql="";const handler=createHandler({env,storeFactory:()=>({pool:{query:async q=>{sql=q;return {rows:[]};}}})});
 const out=await request(handler,{health:"1",verify:"1"});
 assert.equal(out.code,200);assert.equal(out.body.verified,"LIVE_SCHEMA_QUERY");
 assert.match(sql,/SELECT 1 AS ok/);assert.match(sql,/vd_cases/);assert.match(sql,/vd_events/);
});
test("deep health returns 503 when postgres is unavailable",async()=>{
 const handler=createHandler({env,storeFactory:()=>({pool:{query:async()=>{throw Error("DOWN");}}})});
 const out=await request(handler,{health:"1",verify:"1"});
 assert.equal(out.code,503);assert.equal(out.body.available,false);assert.equal(out.body.error,"DATABASE_HEALTH_FAILED");
});
