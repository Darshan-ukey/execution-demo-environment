'use strict';
// A PM/GTM email starts the autopilot on the server, and each beat moves the stored case one step until AP closes it.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
async function setup(env){
 const {PGlite}=require(process.env.VD_PGLITE_MODULE),db=new PGlite();const pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};
 for(const name of fs.readdirSync(path.join(__dirname,'../db')).filter(n=>/^\d{3}_.*\.sql$/.test(n)).sort())await db.exec(fs.readFileSync(path.join(__dirname,'../db',name),'utf8'));
 const {PostgresCaseLedger}=require('../core/postgres-case-ledger'),{LifecycleStore}=require('../core/lifecycle-store');
 const ledger=new PostgresCaseLedger(pool,{workspaceId:'autopilot'}),service=new LifecycleStore(ledger,{env});
 return {db,ledger,service};
}
const BASE={VD_LIFECYCLE_ENABLED:'true',VD_LIFECYCLE_INTAKE_MODE:'PM_GTM_MAIL',VD_LIFECYCLE_PM_GTM_DOMAINS:'wns.com',VD_LIFECYCLE_PDF_OPTIONAL:'true',GMAIL_ALLOWED_MAILBOX:'inbox@example.test',VD_LIFECYCLE_AUTONOMY:'true'};
const body='Hello Vendor Debit team,\n\nPlease load the programme below.\n\nProgram: PRG-AST-301\nVendor: Aster Technologies\nVendor code: AST\nApproval: APP-AST-301\nReseller: R-AST-01\nValid from: 2026-12-01\nValid to: 2026-12-31\n\nSKU | Qty | Discount\nAST-TAB-10 | 100 | USD 10 off per unit\nAST-PH-128 | 40 | 5% off cost\n\nThanks,\nPM / GTM\n';
async function email(ledger,service,env,subject,id='ap-1'){
 const {processMessage}=require('../core/lifecycle-gmail');
 const indexed=await ledger.ingestMessage({source:'GMAIL',messageId:id,threadId:id+'-thread',vendor:'Aster Technologies',subject,body,senderAddress:'pm@wns.com',attachments:[]});
 return processMessage(ledger,{...indexed,body,subject},env,{service});
}
test('an email runs to AP close on autopilot with agents simulated when AI is off',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const env={...BASE,AI_ENABLED:'false'},{db,ledger,service}=await setup(env),{tick}=require('../core/lifecycle-autopilot-runner');
 try{
  const out=await email(ledger,service,env,'Load PRG-AST-301 [dispute]');let c=await service.get(out.caseId);
  assert.equal(c.autopilot?.on,true,'autopilot started from the email');assert.equal(c.autopilot.vendorScenario,'DISPUTE');
  let r,n=0;do{r=await tick(service,c.id,{env});n++;if(r.next.kind==='HANDOVER'){await service.act({caseId:c.id,expectedVersion:r.case.version,key:'start-'+n,action:{type:'AUTOPILOT_HANDOVER'}},'QA');r={...r,next:{kind:'ACT'}};}}while(['ACT','AGENT','FAIL'].includes(r.next.kind)&&n<60);
  c=await service.get(c.id);assert.equal(r.next.kind,'DONE',r.next.reason);assert.equal(c.stage,4);
  assert.ok(c.autopilot.trail.some(t=>t.by==='Disputes agent'));assert.ok(c.history.some(h=>/^Eligible sales pulled from SAP/.test(h.title)));
  assert.ok(c.agentWorkflow.tasks.every(t=>t.execution?.mode==='SIMULATED_AGENT'));
  const ev=await db.query("SELECT count(*)::int AS n FROM vd_events WHERE case_id=$1 AND type='LIFECYCLE_AUTOPILOT'",[c.id]);assert.ok(ev.rows[0].n>10);
  // A repeat of the same beat is refused rather than done twice.
  await assert.rejects(()=>service.act({caseId:c.id,expectedVersion:c.version,key:'x',action:{type:'AUTOPILOT',step:'close'}},'QA'),/LIFECYCLE_CASE_CLOSED/);
 }finally{await db.close();}
});
test('with AI on and no key the agent step fails, a person does it by hand, and the autopilot carries on',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const env={...BASE,AI_ENABLED:'true',VD_AGENT_RULES_FALLBACK:'false'},{db,ledger,service}=await setup(env),{tick}=require('../core/lifecycle-autopilot-runner'),ap=require('../core/lifecycle-autopilot');
 try{
  const out=await email(ledger,service,env,'Load PRG-AST-301','ap-2');let c=await service.get(out.caseId);
  // Completeness and funding are steps of their own now; the agent step comes after them.
  let r,n=0;do{r=await tick(service,c.id,{env});n++;if(r.next.kind==='HANDOVER'){await service.act({caseId:c.id,expectedVersion:r.case.version,key:'start-'+n,action:{type:'AUTOPILOT_HANDOVER'}},'QA');r={...r,next:{kind:'ACT'}};}}while(['ACT','AGENT'].includes(r.next.kind)&&n<10);c=r.case;
  assert.equal(r.next.kind,'STOP');assert.equal(r.next.failed,true);assert.match(r.next.reason,/No AI key is set/);
  c=await service.act({caseId:c.id,expectedVersion:c.version,key:'manual-1',action:{type:'MANUAL_STEP',reason:'Checked programme against the email'}},'Asha');
  // The checks and the funding still go on the record, each as its own step, before the step done by hand.
  const did=[];do{r=await tick(service,c.id,{env});did.push(r.did.id);}while(r.did.id!=='quality'&&did.length<5);
  assert.deepEqual(did,['completeness','calculate','quality']);assert.equal(r.case.autopilot.trail.at(-1).by,'Asha');
  assert.equal(ap.view(r.case,0).find(s=>s.id==='quality').status,'done');
 }finally{await db.close();}
});
