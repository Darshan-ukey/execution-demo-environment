'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const inbox=require('../core/lifecycle-demo-inbox');
test('demo inbox checks what was typed before anything is stored',()=>{
 assert.throws(()=>inbox.input({from:'not an address',subject:'Load PRG-AST-1',body:'x'}),/DEMO_INBOX_SENDER_INVALID/);
 assert.throws(()=>inbox.input({from:'pm@wns.com',subject:'',body:'x'}),/DEMO_INBOX_SUBJECT_REQUIRED/);
 assert.throws(()=>inbox.input({from:'pm@wns.com',subject:'s',body:'  '}),/DEMO_INBOX_BODY_REQUIRED/);
 assert.throws(()=>inbox.input({from:'pm@wns.com',subject:'s',body:'b',replyTo:'DROP TABLE'}),/DEMO_INBOX_REPLY_CASE_INVALID/);
 assert.equal(inbox.input({from:' PM@WNS.com ',subject:'s',body:'b'}).from,'pm@wns.com');
 assert.equal(inbox.isDemoMessage('DEMO-INBOX-1-a'),true);assert.equal(inbox.isDemoMessage('18c2f'),false);
});
test('demo inbox email runs the same server intake as Gmail and never emails its sender',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {PGlite}=require(process.env.VD_PGLITE_MODULE),db=new PGlite();const pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};
 try{for(const name of ['001_unified_case_ledger.sql','002_gmail_oauth.sql','003_gmail_attachment_intake.sql','004_gmail_approval.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'../db',name),'utf8'));
 const model=require('../core/lifecycle-model'),mail=require('../core/lifecycle-mail'),{PostgresCaseLedger}=require('../core/postgres-case-ledger'),{LifecycleStore}=require('../core/lifecycle-store'),{processMessage}=require('../core/lifecycle-gmail'),{FIELD_SCHEMA,validateExtraction}=require('../core/lifecycle-extraction');
 // Outbound switches are on: the demo inbox must still send nothing.
 const env={VD_LIFECYCLE_ENABLED:'true',VD_LIFECYCLE_INTAKE_MODE:'PM_GTM_MAIL',VD_LIFECYCLE_PM_GTM_DOMAINS:'wns.com,capgemini.com',VD_LIFECYCLE_PDF_OPTIONAL:'true',VD_LIFECYCLE_AUTO_EMAIL:'true',GMAIL_OUTBOUND_ENABLED:'true',GMAIL_ALLOWED_MAILBOX:'inbox@example.test'};
 const ledger=new PostgresCaseLedger(pool,{workspaceId:'demo_inbox'});
 const extractor=async({body,reference})=>{const fields={};for(const line of body.split('\n')){const m=line.match(/^(\w+): (.+)$/);if(!m||!FIELD_SCHEMA[m[1]])continue;const [quote,k,v]=m,def=FIELD_SCHEMA[k];fields[k]={value:['string','date'].includes(def.type)?v:Number(v),quote,confidence:.99};}return {...validateExtraction({fields},body,reference),execution:{mode:'INJECTED_TEST_MODEL',provider:'test',model:'test'}};};
 const service=new LifecycleStore(ledger,{env,extractor});let sends=0;
 const pm=(l,m,e)=>{assert.equal(e.VD_LIFECYCLE_AUTO_EMAIL,'false');return processMessage(l,m,e,{service});};
 const send=(raw)=>inbox.receive(ledger,raw,env,{processMessage:pm});
 const fixture=id=>model.makeCases().find(c=>c.id===id);
 // A programme from the master, as written: checks pass.
 let r=await send({from:'pm.demo@wns.com',subject:'Load PRG-AST-1',body:model.programEmail(fixture('VD-011'))});
 assert.equal(r.source,'DEMO_INBOX');assert.match(r.messageId,/^DEMO-INBOX-/);assert.equal(r.lifecycle.status,'FIELDS_VALIDATED');
 const stored=await pool.query("SELECT source FROM vd_messages WHERE message_id=$1",[r.messageId]);assert.equal(stored.rows[0].source,'DEMO_INBOX');
 // The same programme with an edited rate no longer matches the master: held for a person, nothing sent.
 r=await send({from:'pm.demo@wns.com',subject:'Load PRG-AST-1',body:model.programEmail(fixture('VD-011')).replace('rate: 10','rate: 12')});
 let c=await service.get(r.caseId);assert.equal(r.lifecycle.status,'WAITING_INFORMATION');assert.equal(c.extraction.reviewRequired,true);assert.equal(c.pendingClarification.status,'PREPARED_NOT_SENT');
 await assert.rejects(service.sendClarification(c.id,'Reviewer',{gmail:{sendApproved:async()=>{sends++;}}}),/LIFECYCLE_DEMO_INBOX_NO_OUTBOUND/);
 // A clarification scenario, answered with a reply on the same case.
 r=await send({from:'pm.demo@wns.com',subject:'Load PRG-AST-5',body:model.programEmail(fixture('VD-051'))});assert.equal(r.lifecycle.status,'WAITING_INFORMATION');
 const reply=await send({from:'pm.demo@wns.com',subject:'Re: Load PRG-AST-5',body:'basis: 100',replyTo:r.caseId});
 assert.equal(reply.caseId,r.caseId);assert.equal(reply.lifecycle.status,'FIELDS_VALIDATED');
 // A new programme is checked against the price list; an unknown SKU stops at the completeness step.
 r=await send({from:'pm@capgemini.com',subject:mail.sample('clean').subject,body:mail.sample('clean').body});assert.equal(r.lifecycle.status,'FIELDS_VALIDATED');
 r=await send({from:'pm@capgemini.com',subject:mail.sample('unknown').subject,body:mail.sample('unknown').body});c=await service.get(r.caseId);
 assert.equal(r.lifecycle.status,'SOURCE_REVIEW_REQUIRED');assert.equal(c.failure.stepId,'completeness');
 // Not a programme email: nothing is stored.
 await assert.rejects(send({from:'pm@wns.com',subject:'hello',body:'just saying hi'}),/DEMO_INBOX_NOT_A_PROGRAM_EMAIL/);
 await assert.rejects(send({from:'pm@wns.com',subject:'Re: x',body:'basis: 1',replyTo:'VD-011'}),/DEMO_INBOX_REPLY_CASE_NOT_FOUND/);
 assert.equal(sends,0);
 }finally{await db.close();}
});
test('case ledger API routes demo inbox email to the intake and answers clearly',async()=>{
 const {createHandler}=require('../../api/case-ledger');
 const response=()=>({code:0,payload:null,setHeader(){},status(n){this.code=n;return this;},json(v){this.payload=v;return this;}});
 const h=createHandler({env:{DATABASE_URL:'postgres://test-only',DEMO_OPERATOR_TOKEN:'test-secret',VD_LIFECYCLE_ENABLED:'false'},storeFactory:()=>({pool:{query:async()=>({rows:[]})},workspace:'demo'})});
 let res=response();await h({method:'POST',headers:{'x-demo-operator-token':'test-secret'},body:{type:'LIFECYCLE_DEMO_EMAIL',from:'pm@wns.com',subject:'Load PRG-AST-1',body:'program: PRG-AST-1'}},res);
 assert.equal(res.code,422);assert.equal(res.payload.error,'DEMO_INBOX_LIFECYCLE_DISABLED');
 res=response();await h({method:'POST',headers:{},body:{type:'LIFECYCLE_DEMO_EMAIL'}},res);assert.equal(res.code,401);
});
