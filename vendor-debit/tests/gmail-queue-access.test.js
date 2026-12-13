const test=require("node:test"),assert=require("node:assert");
const session=require("../core/gmail-session"),{createHandler}=require("../../api/case-ledger");
const env={DATABASE_URL:"postgres://unused",DEMO_OPERATOR_TOKEN:"sample-test-only",GOOGLE_OAUTH_CLIENT_ID:"id",GOOGLE_OAUTH_CLIENT_SECRET:"value",GMAIL_TOKEN_ENCRYPTION_KEY:"a".repeat(64),GMAIL_OAUTH_REDIRECT_URI:"https://demo.invalid/api/gmail-oauth/callback",GMAIL_ALLOWED_MAILBOX:"owner@example.com"};
const cookie=session.setCookie("owner@example.com",env).split(";")[0],origin="https://demo.invalid";
async function call(req,e=env){
 const res={code:0,setHeader(){},status(c){this.code=c;return this;},json(b){this.body=b;return this;}};
 // Past the access check the fake store has no database, so anything but 401 means access was granted.
 await createHandler({env:e,storeFactory:()=>{throw Error("STORE_REACHED");}})({headers:{},query:{},body:{},...req},res);
 return res.code;
}
const read=(headers,view="lifecycle")=>({method:"GET",query:{view},headers});
const write=(headers,type="LIFECYCLE_ACTION")=>({method:"POST",body:{type},headers});
test("Gmail sign-in opens the work queue",async()=>{
 assert.notStrictEqual(await call(read({cookie})),401);
 assert.notStrictEqual(await call(write({cookie,origin})),401);
});
test("Gmail sign-in opens nothing else and rejects other sites",async()=>{
 assert.strictEqual(await call(read({cookie},"dashboard")),401);
 assert.strictEqual(await call(write({cookie,origin},"INGEST")),401);
 assert.strictEqual(await call(write({cookie,origin},"AUTHORIZE_POSTING")),401);
 assert.strictEqual(await call(write({cookie,origin:"https://elsewhere.invalid"})),401);
 assert.strictEqual(await call(write({cookie})),401);
});
test("no sign-in, another mailbox or a wrong code is refused; the right code still works",async()=>{
 assert.strictEqual(await call(read({})),401);
 assert.strictEqual(await call(read({cookie:session.setCookie("other@example.com",env).split(";")[0]})),401);
 assert.strictEqual(await call(read({cookie,"x-demo-operator-token":"wrong"})),401);
 assert.notStrictEqual(await call(read({"x-demo-operator-token":"sample-test-only"})),401);
});
