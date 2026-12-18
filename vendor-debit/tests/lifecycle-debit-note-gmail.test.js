'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const P=require('../core/lifecycle-autopilot'),m=require('../core/lifecycle-model');

async function setup(env){
 const {PGlite}=require(process.env.VD_PGLITE_MODULE),fs=require('node:fs'),path=require('node:path');
 const {PostgresCaseLedger}=require('../core/postgres-case-ledger'),{LifecycleStore}=require('../core/lifecycle-store');
 const db=new PGlite(),pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};
 for(const name of ['001_unified_case_ledger.sql','002_gmail_oauth.sql','003_gmail_attachment_intake.sql','004_gmail_approval.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'..','db',name),'utf8'));
 return new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:'dn-test'}),{env:{VD_LIFECYCLE_ENABLED:'true',VD_LIFECYCLE_AUTONOMY:'true',...env}});
}
/** Runs a library case by hand through Back Office, as Do it by hand does, until the debit note step has run. */
async function throughBackOffice(service,scenario){
 let c=await service.create({fixtureId:m.makeCases().find(x=>x.scenario===scenario).id},'QA'),k=0;
 const act=async a=>{c=await service.act({caseId:c.id,expectedVersion:c.version,key:'k'+(k++),action:a},'QA');};
 await act({type:'AUTOPILOT_START',stepMode:true});
 for(let i=0;i<40&&c.stage<2;i++){const t=JSON.parse(JSON.stringify(c));t.control='AI';const mv=P.nextMove(t);if(mv.kind==='HANDOVER')await act({type:'AUTOPILOT_HANDOVER'});else await act({type:'AUTOPILOT_BY_HAND',stepId:mv.stepId,reason:'checked by hand ok',values:{}});}
 return {c,act};
}

test('Gmail off: Back Office still finishes and the debit note send is recorded as simulated',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const service=await setup({});const {c}=await throughBackOffice(service,'LC-S01');
 assert.equal(c.stage,2);assert.equal(c.debitNoteDelivery.channel,'SIMULATED');assert.match(c.debitNoteDelivery.note,/not switched on/);
 assert.ok(c.history.some(h=>/^Debit note emailed to vendor · simulated/.test(h.title)&&/not switched on/.test(h.detail)));
});

test('Gmail on: the debit note goes once to the demo mailbox, with recipient, subject and message id on the case',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const service=await setup({GMAIL_OUTBOUND_ENABLED:'true',GMAIL_ALLOWED_MAILBOX:'demo.box@example.test'});const calls=[];
 service.gmail={prepareReply:async x=>{calls.push(['prepare',x.recipient,x.approvalId]);return {};},approveReply:async()=>({}),sendApproved:async x=>{calls.push(['send',x.approvalId]);return {status:'SENT',gmailMessageId:'gm-123'};}};
 const {c}=await throughBackOffice(service,'LC-S01');
 assert.equal(c.debitNoteDelivery.channel,'GMAIL');assert.equal(c.debitNoteDelivery.recipient,'demo.box@example.test');assert.equal(c.debitNoteDelivery.gmailMessageId,'gm-123');
 assert.equal(calls.filter(x=>x[0]==='send').length,1);
 assert.ok(c.history.some(h=>/· Gmail$/.test(h.title)&&/gm-123/.test(h.detail)&&/demo\.box@example\.test/.test(h.detail)));
 const again=await service.sendDebitNote(c.id,'QA');assert.equal(again.debitNoteDelivery.gmailMessageId,'gm-123');
 assert.equal(calls.filter(x=>x[0]==='send').length,1,'never sent twice');
});

test('Gmail send fails: falls back to the simulated send and does not retry',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const service=await setup({GMAIL_OUTBOUND_ENABLED:'true',GMAIL_ALLOWED_MAILBOX:'demo.box@example.test'});let sends=0;
 service.gmail={prepareReply:async()=>({}),approveReply:async()=>({}),sendApproved:async()=>{sends++;throw Error('SEND_OUTCOME_UNCERTAIN_NO_AUTO_RETRY');}};
 const {c}=await throughBackOffice(service,'LC-S01');
 assert.equal(c.stage,2);assert.equal(c.debitNoteDelivery.channel,'SIMULATED');assert.match(c.debitNoteDelivery.note,/did not go through/);
 await service.sendDebitNote(c.id,'QA');assert.equal(sends,1);
});
