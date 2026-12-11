"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const g=require("../core/gmail-oauth"),{createHandler}=require("../../api/gmail-oauth");
test("OAuth requests exactly Gmail read/send, no broad mailbox scope",()=>{
 assert.deepEqual(g.SCOPES,["https://www.googleapis.com/auth/gmail.readonly","https://www.googleapis.com/auth/gmail.send"]);
});
test("refresh tokens use authenticated encryption",()=>{
 const key=crypto.randomBytes(32),a=g.seal("synthetic-refresh-token",key),b=g.seal("synthetic-refresh-token",key);
 assert.notEqual(a,b);assert.equal(g.unseal(a,key),"synthetic-refresh-token");
 assert.throws(()=>g.unseal(a,crypto.randomBytes(32)));
});
test("callback rejects malformed CSRF state",async()=>{
 await assert.rejects(g.callback({state:"bad",code:"fake"},{GOOGLE_OAUTH_CLIENT_ID:"id",GOOGLE_OAUTH_CLIENT_SECRET:"secret",GMAIL_TOKEN_ENCRYPTION_KEY:"a".repeat(64),GMAIL_OAUTH_REDIRECT_URI:"https://example.com/api/gmail-oauth/callback",GMAIL_ALLOWED_MAILBOX:"demo@example.com"}),/INVALID_OAUTH_CALLBACK/);
});
test("Gmail start and sync require operator authentication",async()=>{
 const handler=createHandler({env:{DEMO_OPERATOR_TOKEN:"synthetic"}});
 for(const action of ["start","sync"]){
  const res={status(v){this.code=v;return this;},json(v){this.body=v;return this;},setHeader(){}};
  await handler({method:"POST",query:{action},headers:{}},res);
  assert.equal(res.code,401);
 }
});


test("explicit server connection workspace reuses OAuth without changing case workspace",()=>{const env={VD_WORKSPACE_ID:"isolated_cases",GMAIL_CONNECTION_WORKSPACE_ID:"existing_connection"};assert.equal(g.connectionWorkspace(env),"existing_connection");assert.equal(env.VD_WORKSPACE_ID,"isolated_cases");assert.equal(g.connectionWorkspace({VD_WORKSPACE_ID:"isolated_cases"}),"isolated_cases");assert.throws(()=>g.connectionWorkspace({GMAIL_CONNECTION_WORKSPACE_ID:"../other"}),/INVALID/);});

test("mailbox read verification is authenticated and exposes no access token",async()=>{let verified=false;const handler=createHandler({env:{DEMO_OPERATOR_TOKEN:"synthetic"},service:{status:async()=>({connected:true,mailboxes:[]}),checkConnection:async()=>{verified=true;return {readVerified:true,outboundVerified:false};}}});const res={status(v){this.code=v;return this;},json(v){this.body=v;return this;},setHeader(){}};await handler({method:"GET",query:{action:"status",verify:"true"},headers:{"x-demo-operator-token":"synthetic"}},res);assert.equal(res.code,200);assert.equal(res.body.readVerified,true);assert.equal(res.body.outboundVerified,false);assert.equal(verified,true);assert.ok(!JSON.stringify(res.body).includes("access_token"));});

test("expired Gmail grant is a bounded reconnect outcome, not a successful connection",async()=>{const handler=createHandler({env:{DEMO_OPERATOR_TOKEN:"synthetic"},service:{status:async()=>({connected:true,mailboxes:[]}),checkConnection:async()=>{throw Error("GMAIL_REAUTH_REQUIRED");}}});const res={status(v){this.code=v;return this;},json(v){this.body=v;return this;},setHeader(){}};await handler({method:"GET",query:{action:"status",verify:"true"},headers:{"x-demo-operator-token":"synthetic"}},res);assert.equal(res.code,503);assert.equal(res.body.error,"GMAIL_REAUTH_REQUIRED");assert.equal(res.body.readVerified,false);assert.equal(res.body.reconnectRequired,true);});
