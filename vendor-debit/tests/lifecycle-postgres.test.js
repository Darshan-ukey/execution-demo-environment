'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const enabled=!!(process.env.VD_CI_DATABASE_URL||process.env.VD_PGLITE_MODULE);
test('lifecycle PostgreSQL persistence, restart, replay, optimistic locking and source authority',{skip:!enabled},async()=>{
 let pool,close;
 if(process.env.VD_PGLITE_MODULE){const {PGlite}=require(process.env.VD_PGLITE_MODULE);const db=new PGlite();pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};close=()=>db.close();}
 else{const {Pool}=require('pg');const admin=new Pool({connectionString:process.env.VD_CI_DATABASE_URL});const schema='qa_lifecycle_'+process.pid;await admin.query('CREATE SCHEMA '+schema);pool=new Pool({connectionString:process.env.VD_CI_DATABASE_URL,options:'-c search_path='+schema});close=async()=>{await pool.end();await admin.query('DROP SCHEMA '+schema+' CASCADE');await admin.end();};}
 try{
  const ddl=fs.readFileSync(path.join(__dirname,'../db/001_unified_case_ledger.sql'),'utf8');
  // PGlite query is single-statement; use its connection's exec for migration only.
  if(process.env.VD_PGLITE_MODULE){const {PGlite}=require(process.env.VD_PGLITE_MODULE);void PGlite;for(const statement of ddl.replace(/^--.*$/gm,'').split(';').filter(s=>s.trim()))await pool.query(statement);}
  else await pool.query(ddl);
  await pool.query(fs.readFileSync(path.join(__dirname,'../db/003_gmail_attachment_intake.sql'),'utf8').match(/CREATE TABLE IF NOT EXISTS vd_gmail_attachments\([\s\S]*?\n\);/)[0]);
  const {PostgresCaseLedger}=require('../core/postgres-case-ledger');const {LifecycleStore}=require('../core/lifecycle-store');
  const ledger=new PostgresCaseLedger(pool,{workspaceId:'qa_lifecycle'}),service=new LifecycleStore(ledger);const c=await service.create({fixtureId:'VD-011'},'QA actor');assert.equal(c.version,0);
  let result=await service.act({caseId:c.id,expectedVersion:0,key:'validate-001',action:{type:'VALIDATE'}},'QA actor');assert.equal(result.version,1);
  result=await service.act({caseId:c.id,expectedVersion:0,key:'validate-001',action:{type:'VALIDATE'}},'QA actor');assert.equal(result.idempotent,true);assert.equal(result.version,1);
  await assert.rejects(service.act({caseId:c.id,expectedVersion:1,key:'validate-001',action:{type:'NOTE',reason:'Different operation reusing key'}},'QA actor'),/CONFLICTING/);
  await assert.rejects(service.act({caseId:c.id,expectedVersion:0,key:'stale-001',action:{type:'SUBMIT'}},'QA actor'),/STALE/);
  const restarted=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:'qa_lifecycle'}));assert.equal((await restarted.get(c.id)).reviewed,true);assert.equal((await restarted.list()).cases.length,1);
  const next=await restarted.act({caseId:c.id,expectedVersion:1,key:'submit-001',action:{type:'SUBMIT'}},'QA actor');assert.equal(next.stage,1);assert.equal(next.version,2);assert.ok(next.snapshots[0]);
  const other=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:'other_workspace'}));assert.equal((await other.list()).cases.length,0);assert.equal(await other.get(c.id),null);
  const failedVersion=next.version;await assert.rejects(restarted.act({caseId:c.id,expectedVersion:failedVersion,key:'bad-001',action:{type:'AP_ACK'}},'QA actor'),/NOT_APPLICABLE/);assert.equal((await restarted.get(c.id)).version,failedVersion);
  const event=await pool.query("SELECT actor,payload FROM vd_events WHERE workspace_id=$1 AND event_key=$2",['qa_lifecycle',c.id+':LC:submit-001']);assert.equal(event.rows[0].actor,'QA actor');assert.equal(event.rows[0].payload.stage,1);
  const realSourceCase=await service.create({fixtureId:'VD-021'},'QA actor');let invoked=false;
  const untrusted=new LifecycleStore(ledger,{extractor:async()=>{invoked=true;}});
  await assert.rejects(untrusted.extractSource({caseId:realSourceCase.id,messageId:'not-found'},'QA actor'),/SOURCE_NOT_FOUND/);assert.equal(invoked,false);
  const facts=require('../core/lifecycle-model').foFacts(realSourceCase);
  const body=Object.entries(facts).map(([k,v])=>k+': '+v).join('\n');
  await pool.query("INSERT INTO vd_messages(workspace_id,source,message_id,case_id,content_hash,vendor_key,subject,body,summary) VALUES($1,'GMAIL',$2,$3,$4,$5,'Program request',$6,'Source request')",['qa_lifecycle','mail-001',realSourceCase.id,'a'.repeat(64),realSourceCase.vendor.toLowerCase(),body]);
  await ledger._tx(db=>ledger._event(db,realSourceCase.id,'EMAIL_INDEXED','INTAKE','SOURCE-MAIL-001',{messageId:'mail-001',senderAddress:'pm@aster.example.test'}));
  await assert.rejects(untrusted.extractSource({caseId:realSourceCase.id,messageId:'mail-001'},'QA actor'),/SOURCE_NOT_AUTHORIZED/);assert.equal(invoked,false);
  const {validateExtraction}=require('../core/lifecycle-extraction');let calls=0;
  const trusted=new LifecycleStore(ledger,{env:{VD_LIFECYCLE_CONTACTS_JSON:JSON.stringify([{email:'pm@aster.example.test',vendorCode:'AST',country:'SG',role:'PROGRAM_MANAGER'}])},extractor:async({body,reference})=>{calls++;const fields=Object.fromEntries(Object.entries(facts).map(([k,v])=>[k,{value:v,quote:k+': '+v,confidence:.99}]));return {...validateExtraction({fields},body,reference),execution:{mode:'INJECTED_TEST_MODEL',provider:'fixture',model:'fixture'}};}});
  const extracted=await trusted.extractSource({caseId:realSourceCase.id,messageId:'mail-001'},'QA actor');assert.equal(extracted.extraction.fields.program.status,'VALID');assert.equal(extracted.sourceEmail.sender,'pm@aster.example.test');assert.equal(extracted.version,1);const repeated=await trusted.extractSource({caseId:realSourceCase.id,messageId:'mail-001'},'QA actor');assert.equal(repeated.idempotent,true);assert.equal(calls,1);

  await pool.query("INSERT INTO vd_cases(workspace_id,case_id,vendor,vendor_key,first_subject) VALUES($1,'VD-INBOX-101','Aster Technologies','aster technologies','Original email')",['qa_lifecycle']);
  await pool.query("INSERT INTO vd_task_snapshots(workspace_id,case_id,state,version) VALUES($1,'VD-INBOX-101',$2::jsonb,0)",['qa_lifecycle',JSON.stringify({tasks:[{id:'old-review',state:'WAIT_HUMAN'}],execution:{stage:'INTAKE_HOLD',runtime:null}})]);
  await pool.query("INSERT INTO vd_messages(workspace_id,source,message_id,case_id,content_hash,vendor_key,subject,body,summary) VALUES($1,'GMAIL','original-inbox-101','VD-INBOX-101',$2,'aster technologies','Program request',$3,'Original source')",['qa_lifecycle','b'.repeat(64),body]);
  const before=await pool.query('SELECT count(*)::int AS n FROM vd_cases');const attached=await service.create({fixtureId:'VD-021',caseId:'VD-INBOX-101'},'Lifecycle adapter');assert.equal(attached.id,'VD-INBOX-101');assert.equal(attached.requiresExtraction,true);const after=await pool.query('SELECT count(*)::int AS n FROM vd_cases');assert.equal(before.rows[0].n,after.rows[0].n);const projection=await pool.query("SELECT state FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id='VD-INBOX-101'",['qa_lifecycle']);assert.ok(projection.rows[0].state.priorLifecycleIntake.execution);assert.equal(projection.rows[0].state.execution,undefined);
  await assert.rejects(service.act({caseId:'VD-INBOX-101',expectedVersion:0,key:'bypass-001',action:{type:'VALIDATE'}},'QA actor'),/EXTRACTION_REQUIRED/);
  await assert.rejects(ledger.advanceCaseProcessing('VD-INBOX-101',{type:'NO_CLAIM_REQUIRED',key:'legacy-bypass-001',expectedVersion:0,actor:'QA legacy reviewer',role:'processor',rationale:'Attempt to close from an older workstep'}),/LIFECYCLE_ROUTE_REQUIRED/);

  // Email intake with no prepared fixture, then a reply that fills the gap.
  const mail=require('../core/lifecycle-mail'),env={VD_LIFECYCLE_INTAKE_MODE:'PM_GTM_MAIL',VD_LIFECYCLE_PM_GTM_SENDER:'pm-gtm@example.test'};
  const inbox=new LifecycleStore(ledger,{env});
  const deliver=async(kind,id)=>{const m=mail.sample(kind);await pool.query("INSERT INTO vd_messages(workspace_id,source,message_id,case_id,content_hash,vendor_key,subject,body,summary) VALUES($1,'GMAIL',$2,'VD-MAIL-1',$3,'aster technologies',$4,$5,'Program')",['qa_lifecycle',id,require('node:crypto').createHash('sha256').update(id).digest('hex'),m.subject,m.body]);await ledger._tx(db=>ledger._event(db,'VD-MAIL-1','EMAIL_INDEXED','INTAKE','SOURCE-'+id,{messageId:id,senderAddress:m.from}));for(const a of m.attachments)await pool.query("INSERT INTO vd_gmail_attachments(workspace_id,case_id,source_message_id,attachment_id,filename,mime_type,size_bytes,inspection_status) VALUES($1,'VD-MAIL-1',$2,$3,$4,'application/pdf',100,'HASHED')",['qa_lifecycle',id,'att-'+id,a.filename]);};
  await pool.query("INSERT INTO vd_cases(workspace_id,case_id,vendor,vendor_key,first_subject) VALUES($1,'VD-MAIL-1','Aster Technologies','aster technologies','Program')",['qa_lifecycle']);
  const {processMessage}=require('../core/lifecycle-gmail'),run={VD_LIFECYCLE_ENABLED:'true'};
  await deliver('missing','m1');let out=await processMessage(ledger,{caseId:'VD-MAIL-1',messageId:'m1',...mail.sample('missing')},run,{service:inbox});assert.equal(out.status,'SOURCE_REVIEW_REQUIRED');
  await deliver('reply','m2');await pool.query("INSERT INTO vd_gmail_attachments(workspace_id,case_id,source_message_id,attachment_id,filename,mime_type,size_bytes,inspection_status) VALUES($1,'VD-MAIL-1','m2','att-m2','approval.pdf','application/pdf',100,'HASHED')",['qa_lifecycle']);out=await processMessage(ledger,{caseId:'VD-MAIL-1',messageId:'m2',...mail.sample('reply')},run,{service:inbox});assert.equal(out.status,'FIELDS_VALIDATED');
  let email=await inbox.get('VD-MAIL-1');assert.equal(email.failure,null);assert.equal(email.reseller,'R-AST-02');assert.equal((await inbox.intakeEmail({caseId:'VD-MAIL-1',messageId:'m2'},'QA')).idempotent,true);
  email=await inbox.act({caseId:email.id,expectedVersion:email.version,key:'mail-submit',action:{type:'SUBMIT'}},'QA actor');assert.equal(email.stage,1);
  await assert.rejects(new LifecycleStore(ledger,{env:{VD_LIFECYCLE_INTAKE_MODE:'PM_GTM_MAIL',VD_LIFECYCLE_PM_GTM_SENDER:'someone@else.test'}}).intakeEmail({caseId:'VD-MAIL-1',messageId:'m2'},'QA'),/NOT_AUTHORIZED/);
  // A closed case keeps its record when more mail arrives on the same thread.
  await pool.query("UPDATE vd_cases SET status='OPEN' WHERE workspace_id=$1 AND case_id='VD-MAIL-1'",['qa_lifecycle']);
  await pool.query("INSERT INTO vd_cases(workspace_id,case_id,vendor,vendor_key,first_subject) VALUES($1,'VD-MAIL-2','Aster Technologies','aster technologies','Program')",['qa_lifecycle']);
  const send2=async(kind,id)=>{const m=mail.sample(kind);await pool.query("INSERT INTO vd_messages(workspace_id,source,message_id,case_id,content_hash,vendor_key,subject,body,summary) VALUES($1,'GMAIL',$2,'VD-MAIL-2',$3,'aster technologies',$4,$5,'Program')",['qa_lifecycle',id,require('node:crypto').createHash('sha256').update(id).digest('hex'),m.subject,m.body]);await ledger._tx(db=>ledger._event(db,'VD-MAIL-2','EMAIL_INDEXED','INTAKE','SOURCE-'+id,{messageId:id,senderAddress:m.from}));return inbox.intakeEmail({caseId:'VD-MAIL-2',messageId:id},'QA');};
  let held=await send2('nopdf','n1');assert.equal(held.failure.stepId,'completeness');assert.equal(held.pendingClarification.status,'PREPARED_NOT_SENT');assert.equal(held.clarificationPending,false);
  held=await inbox.act({caseId:held.id,expectedVersion:held.version,key:'close-early',action:{type:'CLOSE_EARLY',reason:'Rejected',note:'test'}},'QA actor');assert.equal(held.stage,4);
  const late=await send2('change','n2');assert.equal(late.stage,4);assert.equal(late.approved,held.approved);assert.ok(late.postCloseNotice);assert.ok(late.history.length>held.history.length);assert.equal(late.closedEarly.reason,'Rejected');
  const seen=await inbox.act({caseId:late.id,expectedVersion:late.version,key:'ack-late',action:{type:'ACK_NOTICE'}},'QA actor');assert.equal(seen.postCloseNotice,undefined);assert.equal(seen.stage,4);
  // Reset archives every case; the same scenario and the same mail thread can start again.
  const before_=(await service.list()).cases.length,wiped=await service.reset('QA supervisor');assert.equal(wiped.archived,before_);assert.equal((await service.list()).cases.length,0);
  assert.equal((await service.archives()).runs[0].cases.length,before_);
  const again=await service.create({fixtureId:'VD-011'},'QA actor');assert.match(again.id,/^VD-011-R\d+$/);assert.equal(again.stage,0);assert.equal((await service.create({fixtureId:'VD-011'},'QA actor')).id,again.id);
  const mailed=await inbox.intakeEmail({caseId:'VD-MAIL-1',messageId:'m2'},'QA');assert.equal(mailed.stage,0);assert.equal(mailed.frontOffice.approvalEvidence.kind,'PDF_ATTACHMENT');
  assert.equal((await service.archives()).runs[0].cases.length,before_);
  const sent=[],gmail={prepareReply:async x=>sent.push(x),approveReply:async()=>{},sendApproved:async()=>({status:'SENT',gmailMessageId:'g-1'})};
  await pool.query(fs.readFileSync(path.join(__dirname,'../db/002_gmail_oauth.sql'),'utf8').match(/CREATE TABLE IF NOT EXISTS vd_gmail_outbox\s*\([\s\S]*?\n\);/)[0]);
  const outbound={...env,VD_LIFECYCLE_AUTO_EMAIL:'true',GMAIL_OUTBOUND_ENABLED:'true',GMAIL_ALLOWED_MAILBOX:'demo@example.test'};
  const live=new (class extends LifecycleStore{sendClarification(id,actor){return super.sendClarification(id,actor,{gmail});}})(ledger,{env:outbound});
  const m3=mail.sample('nopdf');await pool.query("INSERT INTO vd_cases(workspace_id,case_id,vendor,vendor_key,first_subject) VALUES($1,'VD-MAIL-3','Aster Technologies','aster technologies','Program')",['qa_lifecycle']);
  await pool.query("INSERT INTO vd_messages(workspace_id,source,message_id,case_id,content_hash,vendor_key,subject,body,summary) VALUES($1,'GMAIL','q1','VD-MAIL-3',$2,'aster technologies',$3,$4,'Program')",['qa_lifecycle','q'.repeat(64),m3.subject,m3.body.replace('PRG-AST-504','PRG-AST-904')]);await ledger._tx(db=>ledger._event(db,'VD-MAIL-3','EMAIL_INDEXED','INTAKE','SOURCE-q1',{messageId:'q1',senderAddress:m3.from}));
  const waited=await processMessage(ledger,{caseId:'VD-MAIL-3',messageId:'q1',...m3},{...outbound,VD_LIFECYCLE_ENABLED:'true'},{service:live});
  assert.equal(waited.status,'WAITING_INFORMATION');assert.equal(waited.clarification,'SENT');assert.equal(sent.length,1);assert.equal(sent[0].recipient,'pm-gtm@example.test');assert.match(sent[0].body,/approval PDF/);
 }finally{await close();}
});
