"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {createHandler}=require("../../api/gmail-oauth");
function response(){return {code:0,data:null,headers:{},setHeader(k,v){this.headers[k]=v;return this;},status(v){this.code=v;return this;},json(v){this.data=v;return this;}};}
test("outbound approval endpoint requires operator token even with a Gmail session",async()=>{
 const r=response();
 await createHandler({env:{DEMO_OPERATOR_TOKEN:"synthetic-token",GMAIL_OAUTH_REDIRECT_URI:"https://demo.invalid/api/gmail-oauth/callback"}})({method:"POST",query:{action:"approve"},headers:{origin:"https://demo.invalid"},body:{approvalId:"approval1000"}},r);
 assert.equal(r.code,401);
});
test("outbound approval dispatches only for explicit authorized operator action",async()=>{
 let called=0;
 const service={approveReply:async()=>{called++;return {status:"APPROVED",sent:false}}};
 const r=response();
 await createHandler({env:{DEMO_OPERATOR_TOKEN:"synthetic-token",GMAIL_OAUTH_REDIRECT_URI:"https://demo.invalid/api/gmail-oauth/callback"},service})({method:"POST",query:{action:"approve"},headers:{"x-demo-operator-token":"synthetic-token"},body:{approvalId:"approval1000",reviewer:"supervisor",rationale:"Evidence reviewed"}},r);
 assert.equal(r.code,200);assert.equal(r.data.sent,false);assert.equal(called,1);
});
