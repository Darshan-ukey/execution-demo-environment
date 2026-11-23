"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const {Pool}=require("pg");
const {PostgresCaseLedger}=require("../core/postgres-case-ledger");

// Genuine PostgreSQL test, not a mocked transport. Only the disposable CI
// PostgreSQL service is authorized; never substitute DATABASE_URL.
if(!process.env.VD_CI_DATABASE_URL){
 test.skip("Gmail-to-case PostgreSQL acceptance needs disposable VD_CI_DATABASE_URL",()=>{});
}else{
 test("Gmail persistence, 5-mail correlation, human task closure, history and financial controls",async()=>{
  const pool=new Pool({connectionString:process.env.VD_CI_DATABASE_URL,max:2,connectionTimeoutMillis:5000});
  const workspace="uat_"+crypto.randomBytes(6).toString("hex");
  try{
   const folder=path.resolve(__dirname,"../db");
   const files=fs.readdirSync(folder).filter(n=>/^\d{3}_[\w-]+\.sql$/.test(n)&&!/rollback|undo|down|seed|test/i.test(n)).sort();
   assert.ok(files.length>0,"Migrations required");
   for(const file of files)await pool.query(fs.readFileSync(path.join(folder,file),"utf8"));
   const store=new PostgresCaseLedger(pool,{workspaceId:workspace});
   const subject="Vendor debit shortage PO 2026-QA";
   const msg=(id,vendor,po,thread)=>({source:"GMAIL",messageId:id,vendor,subject,body:"Quantity shortage: ordered 100; received 95. No verified trade documents supplied.",refs:{purchaseOrder:po},threadId:thread,sentAt:"2026-11-23T05:30:00.000Z"});
   const messages=[
    msg("uat-1","UAT Vendor A","PO-A","uat-thread-a"),
    msg("uat-2","UAT Vendor A","PO-A","uat-thread-a"),
    msg("uat-3","UAT Vendor A","PO-B","uat-thread-b"),
    msg("uat-4","UAT Vendor A","PO-B","uat-thread-b"),
    msg("uat-5","UAT Vendor C","PO-C","uat-thread-c")
   ];
   const result=[];
   for(const m of messages)result.push(await store.ingestMessage(m));
   assert.deepEqual(result.map(x=>x.decision),["NEW_CASE","RELATED_MESSAGE","NEW_CASE","RELATED_MESSAGE","NEW_CASE"]);
   assert.equal(new Set(result.map(x=>x.caseId)).size,3);
   assert.equal(result[0].caseStatus,"INTAKE_HOLD");
   assert.equal(result[1].caseId,result[0].caseId);
   assert.equal(result[3].caseId,result[2].caseId);
   const duplicate=await store.ingestMessage(messages[0]);
   assert.equal(duplicate.decision,"DUPLICATE_DELIVERY");
   assert.equal(duplicate.caseId,result[0].caseId);
   const changedDelivery=await store.ingestMessage({...messages[0],body:"Changed source text for the same Gmail provider ID"});
   assert.equal(changedDelivery.decision,"CONTENT_CONFLICT_REVIEW");
   assert.equal(changedDelivery.caseId,result[0].caseId);
   assert.equal(changedDelivery.unchanged,true);


   const caseId=result[0].caseId;
   const before=await store.getCase(caseId);
   assert.equal(before.messages.length,2);
   assert.equal(before.tasks.filter(x=>x.state==="WAIT_HUMAN").length,1);
   assert.equal(before.tasks.filter(x=>x.state==="COMPLETED").length,1);
   await assert.rejects(store.closeGmailCase(caseId,{actor:"uat@example.test",rationale:"Close without a terminal review"}),/CLOSURE_REQUIRES_TERMINAL_HUMAN_REVIEW/);
   const pending=await store.reviewGmailCase(caseId,{actor:"uat@example.test",decision:"REQUEST_EVIDENCE",rationale:"Source receipt and purchase order have not been verified"});
   assert.equal(pending.terminal,false);
   assert.equal((await store.getCase(caseId)).tasks.some(x=>x.state==="WAIT_HUMAN"),true);
   const guarded=await assert.rejects(store.recordGmailAgentProposal(caseId,{
    actor:"uat@example.test",agent:"evidence",outcome:{mode:"AI_PROPOSAL",appliedActions:["POST_DEBIT"],requiresHumanReview:false}}),/AGENT_ACTION_NOT_ALLOWED/);
   const fallback=await store.recordGmailAgentProposal(caseId,{
    actor:"uat@example.test",agent:"evidence",
    outcome:{mode:"DETERMINISTIC_FALLBACK",reason:"PROVIDER_NOT_CONFIGURED",requiresHumanReview:true,appliedActions:[],
     proposal:{summary:"Review trade evidence manually",findings:[],nextActions:["Request supplier documents"]}},
    sourceMessageIds:["uat-1","uat-2"]});
   assert.equal(fallback.financialEffect,false);
   assert.equal(fallback.mode,"DETERMINISTIC_FALLBACK");
   const review=await store.reviewGmailCase(caseId,{actor:"uat@example.test",decision:"TEST_SCENARIO_COMPLETE",
    rationale:"Human reviewed this demonstration scenario without authorizing a debit or settlement"});
   assert.equal(review.terminal,true);
   assert.equal(review.resolvedTaskIds.length,1);
   assert.equal((await store.getCase(caseId)).tasks.some(x=>x.state==="WAIT_HUMAN"),false);
   const closed=await store.closeGmailCase(caseId,{actor:"uat@example.test",
    rationale:"Demonstration review complete; no financial action or AP settlement occurred"});
   assert.equal(closed.status,"CLOSED");
   const after=await store.getCase(caseId);
   assert.equal(after.status,"CLOSED");
   assert.equal(after.messages.length,2,"Message provenance retained");
   assert.equal(after.tasks.filter(t=>t.state==="COMPLETED").length,2);
   assert.equal((await store.closeGmailCase(caseId,{actor:"uat@example.test",rationale:"Previously reviewed demo case remains closed"})).idempotent,true);
   const twin=await store.caseTwin(caseId);
   const types=twin.events.map(e=>e.type);
   for(const required of ["CASE_CREATED","EMAIL_INDEXED","INTAKE_EVIDENCE_REQUIRED","AGENT_CASE_PROPOSAL","HUMAN_CASE_REVIEWED","HUMAN_TASK_RESOLVED","CASE_CLOSED"])
    assert.ok(types.includes(required),"Missing event "+required);
   assert.equal(types.some(type=>type.startsWith("MOCK_POSTING")),false);
   const stillDuplicate=await store.ingestMessage(messages[0]);
   assert.equal(stillDuplicate.decision,"DUPLICATE_DELIVERY");
   const followup=await store.ingestMessage(msg("uat-6","UAT Vendor A","PO-A","uat-thread-a"));
   assert.equal(followup.decision,"HUMAN_REVIEW","A closed case may not reopen silently");
   assert.notEqual(followup.caseId,caseId);
   const counts=await pool.query("SELECT count(*) AS all, count(*) FILTER(WHERE status='CLOSED') AS history FROM vd_cases WHERE workspace_id=$1",[workspace]);
   assert.equal(Number(counts.rows[0].history),1);

   assert.equal(Number(counts.rows[0].all),4);

   // Exercise the actual OAuth-refresh -> Gmail list/detail -> classifier ->
   // PostgreSQL correlation path with a fake transport and disposable database.
   // No real Gmail messages, tokens, or external network calls are used.
   const gmail=require("../core/gmail-oauth");
   const mailbox="uat-mailbox@example.test",mailWorkspace=workspace+"_sync";
   const env={DATABASE_URL:process.env.VD_CI_DATABASE_URL,VD_WORKSPACE_ID:mailWorkspace,
    GMAIL_ALLOWED_MAILBOX:mailbox,GOOGLE_OAUTH_CLIENT_ID:"CI_ONLY_CLIENT",
    GOOGLE_OAUTH_CLIENT_SECRET:"CI_ONLY_SECRET",
    GMAIL_TOKEN_ENCRYPTION_KEY:"ab".repeat(32),
    GMAIL_OAUTH_REDIRECT_URI:"https://ci.invalid/api/gmail-oauth/callback"};
   const refresh=gmail.seal("CI_ONLY_REFRESH",Buffer.from(env.GMAIL_TOKEN_ENCRYPTION_KEY,"hex"));
   await pool.query("INSERT INTO vd_gmail_connections(workspace_id,mailbox,encrypted_refresh_token,scopes) VALUES($1,$2,$3,$4)",
    [mailWorkspace,mailbox,refresh,["gmail.readonly"]]);
   const envelopes={
    "uat-mail-1":{vendor:"UAT Email Vendor",subject:"Shortage debit PO-2026-445",thread:"uat-mail-thread",body:"Vendor: UAT Email Vendor\nPurchase order: PO-2026-445\nShortage quantity of five units."},
    "uat-mail-2":{vendor:"UAT Email Vendor",subject:"Re: Shortage debit PO-2026-445",thread:"uat-mail-thread",body:"Vendor: UAT Email Vendor\nPurchase order: PO-2026-445\nPlease review the shortage evidence."},
    "uat-mail-3":{vendor:"Other Sender",subject:"Weekend cooking notes",thread:"unrelated-thread",body:"Hello, see you soon."}
   };
   let listCalls=0;
   const fetcher=async(url)=>{
    const u=new URL(url);
    if(u.hostname==="oauth2.googleapis.com")return {ok:true,json:async()=>({access_token:"CI_ONLY_ACCESS_TOKEN"})};
    if(u.pathname.endsWith("/messages")){
     listCalls++;
     const ids=listCalls===1?["uat-mail-1"]:["uat-mail-1","uat-mail-2","uat-mail-3"];
     return {ok:true,json:async()=>({messages:ids.map(id=>({id}))})};
    }
    const id=u.pathname.split("/").at(-1),entry=envelopes[id];
    if(!entry)throw Error("UNEXPECTED_GMAIL_TEST_REQUEST");
    return {ok:true,json:async()=>({id,threadId:entry.thread,internalDate:String(Date.parse(stamp)),
     payload:{mimeType:"text/plain",headers:[{name:"From",value:entry.vendor+" <qa.vendor@example.test>"},
      {name:"Subject",value:entry.subject}],body:{data:Buffer.from(entry.body).toString("base64url")}}})};
   };
   const stamp="2026-11-23T05:30:00.000Z";
   try{
    const first=await gmail.sync(mailbox,{max:5},env,fetcher);
    assert.equal(first.results[0].decision,"NEW_CASE");
    assert.equal(first.results[0].persistence,"POSTGRES");
    assert.equal(first.sent,0);
    const second=await gmail.sync(mailbox,{max:5},env,fetcher);
    assert.equal(second.results.find(x=>x.messageId==="uat-mail-1").decision,"DUPLICATE_DELIVERY");
    assert.equal(second.results.find(x=>x.messageId==="uat-mail-2").decision,"RELATED_MESSAGE");
    assert.equal(second.results.find(x=>x.messageId==="uat-mail-3").status,"UNRELATED_MESSAGE");
    const check=await pool.query("SELECT count(*)::int AS messages,count(DISTINCT case_id)::int AS cases FROM vd_messages WHERE workspace_id=$1 AND source='GMAIL'",[mailWorkspace]);
    assert.equal(check.rows[0].messages,2);
    assert.equal(check.rows[0].cases,1);
   }finally{await gmail.db(env).end();}
  }finally{await pool.end();}
 });
}