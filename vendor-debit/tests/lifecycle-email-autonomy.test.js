'use strict';
// With autonomy on, a demo email is read and the next specialist agent starts by itself.
// With no AI key the agent fails, the intake result stands, and the failed step is handed to a person with the reason.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
test('email intake starts the next agent and records a plain failure for the person',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {PGlite}=require(process.env.VD_PGLITE_MODULE),db=new PGlite();const pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};
 try{
  for(const name of fs.readdirSync(path.join(__dirname,'../db')).filter(n=>/^\d{3}_.*\.sql$/.test(n)).sort())await db.exec(fs.readFileSync(path.join(__dirname,'../db',name),'utf8'));
  const {PostgresCaseLedger}=require('../core/postgres-case-ledger'),{LifecycleStore}=require('../core/lifecycle-store'),{processMessage}=require('../core/lifecycle-gmail'),steps=require('../core/lifecycle-steps');
  const env={VD_LIFECYCLE_ENABLED:'true',VD_LIFECYCLE_INTAKE_MODE:'PM_GTM_MAIL',VD_LIFECYCLE_PM_GTM_DOMAINS:'wns.com',VD_LIFECYCLE_PDF_OPTIONAL:'true',GMAIL_ALLOWED_MAILBOX:'inbox@example.test',AI_ENABLED:'true',VD_LIFECYCLE_AUTONOMY:'true',VD_AGENT_RULES_FALLBACK:'false'};
  const ledger=new PostgresCaseLedger(pool,{workspaceId:'autonomy'}),service=new LifecycleStore(ledger,{env});
  const body='Hello Vendor Debit team,\n\nPlease load the programme below.\n\nProgram: PRG-AST-301\nVendor: Aster Technologies\nVendor code: AST\nApproval: APP-AST-301\nReseller: R-AST-01\nValid from: 2026-12-01\nValid to: 2026-12-31\n\nSKU | Qty | Discount\nAST-TAB-10 | 100 | USD 10 off per unit\nAST-PH-128 | 40 | 5% off cost\n\nThanks,\nPM / GTM\n';
  const indexed=await ledger.ingestMessage({source:'GMAIL',messageId:'auto-1',threadId:'auto-thread',vendor:'Aster Technologies',subject:'Load PRG-AST-301',body,senderAddress:'pm@wns.com',attachments:[]});
  const out=await processMessage(ledger,{...indexed,body,subject:'Load PRG-AST-301'},env,{service});
  const c=await service.get(out.caseId);assert.ok(c,'case opened');assert.equal(c.stage,0);
  const task=c.agentWorkflow?.tasks?.at(-1);assert.ok(task,'an agent task ran after intake');
  assert.equal(task.status,'FAILED');assert.match(task.error,/PROVIDER_NOT_CONFIGURED/);
  const f=steps.failureOf(c);assert.ok(f);assert.match(f.reason,/No AI key is set/);assert.ok(f.agent);
 }finally{await db.close();}
});
