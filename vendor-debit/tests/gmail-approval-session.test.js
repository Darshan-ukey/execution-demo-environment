"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const gmail=require("../core/gmail-oauth"),{createHandler}=require("../../api/gmail-oauth");
const env={GOOGLE_OAUTH_CLIENT_ID:"synthetic-id",GOOGLE_OAUTH_CLIENT_SECRET:"synthetic",GMAIL_TOKEN_ENCRYPTION_KEY:"a".repeat(64),GMAIL_OAUTH_REDIRECT_URI:"https://agenticexeclab.vercel.app/api/gmail-oauth/callback",GMAIL_ALLOWED_MAILBOX:"owner@example.com",DEMO_OPERATOR_TOKEN:"synthetic-operator",GMAIL_OUTBOUND_ENABLED:"true"};
const cookie="vd_gmail_session="+encodeURIComponent(gmail.seal(JSON.stringify({mailbox:"owner@example.com",workspace:"demo",until:Date.now()+300000}),Buffer.from("a".repeat(64),"hex")));
function response(){return {code:200,headers:{},setHeader(k,v){this.headers[k]=v;return this},status(c){this.code=c;return this},json(x){this.body=x;return this},send(x){this.body=x;return this},end(){return this}};}
test("consented Gmail owner may inspect outbox, not a different owner",async()=>{
 const h=createHandler({env,service:{...gmail,listOutbox:async mailbox=>({mailbox,drafts:[]})}}),res=response();
 await h({method:"GET",query:{action:"outbox"},headers:{cookie}},res);
 assert.equal(res.code,200);assert.equal(res.body.mailbox,"owner@example.com");
});
test("browser sent request derives approver from consent, not client claims",async()=>{
 let invoked=null;
 const h=createHandler({env,service:{...gmail,sendApproved:async args=>{invoked=args;return {status:"SENT"}}}}),res=response();
 await h({method:"POST",query:{action:"send"},headers:{cookie,origin:"https://agenticexeclab.vercel.app"},body:{approvalId:"request-123",approvalRationale:"Approved as routine evidence request",approver:"ATTACKER"}},res);
 assert.equal(res.code,200);assert.equal(invoked.approver,"owner@example.com");assert.equal(invoked.expectedMailbox,"owner@example.com");
});
test("cookie requests from another origin fail before send",async()=>{
 const h=createHandler({env,service:{...gmail,sendApproved:async()=>{throw Error("MUST_NOT_CALL")}}}),res=response();
 await h({method:"POST",query:{action:"send"},headers:{cookie,origin:"https://malicious.example"},body:{}},res);
 assert.equal(res.code,403);
});
