"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const g=require("../core/gmail-oauth"),{createHandler}=require("../../api/gmail-oauth");
const env={GOOGLE_OAUTH_CLIENT_ID:"synthetic-id",GOOGLE_OAUTH_CLIENT_SECRET:"synthetic-value",GMAIL_TOKEN_ENCRYPTION_KEY:"a".repeat(64),GMAIL_OAUTH_REDIRECT_URI:"https://agenticexeclab.vercel.app/api/gmail-oauth/callback",GMAIL_ALLOWED_MAILBOX:"demo@example.com",DEMO_OPERATOR_TOKEN:"sample-test-only"};
function res(){return {code:200,headers:{},setHeader(k,v){this.headers[k]=v;return this},status(n){this.code=n;return this},json(x){this.value=x;return this},send(x){this.value=x;return this},end(){return this}};}
test("self-serve Gmail connect requires explicit mailbox allowlist",async()=>{
 const response=res(),handler=createHandler({env:{...env,GMAIL_ALLOWED_MAILBOX:""}});
 await handler({method:"GET",query:{action:"connect"},headers:{}},response);
 assert.equal(response.code,503);
 assert.equal(response.value.error,"GMAIL_ALLOWED_MAILBOX_NOT_CONFIGURED");
});
test("self-serve connect redirects only to Google authorization",async()=>{
 const response=res(),handler=createHandler({env,service:{...g,start:async()=> "https://accounts.google.com/o/oauth2/v2/auth?state=fake"}});
 await handler({method:"GET",query:{action:"connect"},headers:{}},response);
 assert.equal(response.code,303);assert.match(response.headers.Location,/^https:\/\/accounts\.google\.com\//);
});
test("anonymous sync and outbound are denied",async()=>{
 const handler=createHandler({env});
 for(const action of ["sync","prepare","send"]){const response=res();await handler({method:"POST",query:{action},headers:{},body:{mailbox:"demo@example.com"}},response);assert.equal(response.code,401);}
});
