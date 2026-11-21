"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const knowledge=require("../../api/knowledge"),gmail=require("../../api/gmail-oauth");
const env={GMAIL_OAUTH_REDIRECT_URI:"https://example.test/api/gmail-oauth",VD_ACCESS_MODE:"role_tokens",VD_ROLE_OPERATOR_TOKEN:"OPERATOR_TOKEN_LONG_TEST_234",VD_ROLE_MANAGER_TOKEN:"MANAGER_TOKEN_LONG_TEST_234",VD_ROLE_ADMIN_TOKEN:"ADMIN_TOKEN_LONG_TEST_234"};
const service={status:async()=>({mailboxes:[{mailbox:"demo@example.com"}]}),prepareReply:async()=>({caseId:"S1-DOC",status:"PENDING_APPROVAL"}),approveReply:async()=>({status:"APPROVED"})};
function response(){return {code:200,headers:{},setHeader(k,v){this.headers[k]=v;return this;},status(n){this.code=n;return this;},json(v){this.body=v;return this;},end(v){this.body=v;return this;}};}
function request(token,method="GET",query={}){return {method,query,headers:token?{"x-demo-operator-token":token,origin:"https://example.test"}:{origin:"https://example.test"},body:{caseId:"S1-DOC",recipient:"vendor@example.com"}};}
test("protected V4 reference allows read-only role and rejects anonymous requests",()=>{
 const h=knowledge.createHandler({env});
 let r=response();h(request(null,"GET",{view:"v4"}),r);assert.equal(r.code,401);
 r=response();h(request(env.VD_ROLE_MANAGER_TOKEN,"GET",{view:"v4"}),r);assert.equal(r.code,200);assert.equal(r.body.tasks.length,55);
 r=response();h(request(env.VD_ROLE_OPERATOR_TOKEN,"POST",{view:"v4"}),r);assert.equal(r.code,405);
});
test("case-native Gmail draft creation is denied to Manager but allowed for Operator",async()=>{
 const h=gmail.createHandler({env,service});
 let r=response();await h(request(env.VD_ROLE_MANAGER_TOKEN,"POST",{action:"prepare"}),r);
 assert.equal(r.code,403);assert.equal(r.body.error,"OPERATOR_REQUIRED");
 r=response();await h(request(env.VD_ROLE_OPERATOR_TOKEN,"POST",{action:"prepare"}),r);
 assert.equal(r.code,200);assert.equal(r.body.status,"PENDING_APPROVAL");
 r=response();await h(request(env.VD_ROLE_MANAGER_TOKEN,"GET",{action:"status"}),r);
 assert.equal(r.code,200);
 r=response();await h(request(env.VD_ROLE_OPERATOR_TOKEN,"POST",{action:"send"}),r);
 assert.equal(r.code,403);assert.equal(r.body.error,"GMAIL_BROWSER_CONSENT_REQUIRED");
});
