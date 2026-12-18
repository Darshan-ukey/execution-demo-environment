'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const model=require('../core/lifecycle-model'),x=require('../core/lifecycle-extraction');
const fakeModel=fields=>async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({fields})}]}}]})});
const on={AI_ENABLED:'true',LIFECYCLE_AI_PROVIDER:'gemini',GEMINI_API_KEY:'test-key'};
test('rules reader reads every master programme email cleanly',()=>{
 for(const c of model.makeCases()){if(!c.program)continue;const body=model.programEmail(c);let r;
  try{r=x.rulesExtract({body,reference:c});}catch(e){assert.fail(c.id+' '+e.message);}
  const bad=Object.entries(r.fields).filter(([k,f])=>['FAIL','MISSING','REVIEW'].includes(f.status)&&!['basis','percent'].includes(k)).map(([k,f])=>k+':'+f.status);
  if(!c.issue||!['clarification','missing'].includes(c.issue))assert.deepEqual(bad,[],c.id+' '+c.scenario);
  for(const f of Object.values(r.fields))if(f.source)assert.equal(body.slice(f.source.start,f.source.end),f.source.quote);}
});
test('a model answer that fails the checks falls back to rules and says why',async()=>{
 const c=model.makeCases().find(c=>c.id==='VD-021'),body=model.programEmail(c);
 const r=await x.extractWithFallback({body,reference:c},{env:on,fetchImpl:fakeModel({program:{value:'PRG-AST-2',quote:'Program PRG-AST-2 (not in body)',confidence:.99}})});
 assert.equal(r.execution.mode,'RULES_FALLBACK');assert.equal(r.execution.fallbackReason,'INVALID_EXTRACTION_CITATION');assert.equal(r.complete,true);
 const off=await x.extractWithFallback({body,reference:c},{env:{AI_ENABLED:'false'}});assert.equal(off.execution.fallbackReason,'LIFECYCLE_AI_DISABLED');
 const none=await x.extractWithFallback({body,reference:c},{env:{AI_ENABLED:'true',LIFECYCLE_AI_PROVIDER:'gemini'}});assert.equal(none.execution.fallbackReason,'LIFECYCLE_PROVIDER_NOT_CONFIGURED');
});
test('a valid model answer is kept, and the fallback can be switched off',async()=>{
 const c=model.makeCases().find(c=>c.id==='VD-021'),body=model.programEmail(c);
 const r=await x.extractWithFallback({body,reference:c},{env:on,fetchImpl:fakeModel({program:{value:'PRG-AST-2',quote:'program: PRG-AST-2',confidence:.99}})});
 assert.equal(r.execution.mode,'LIVE_MODEL');
 await assert.rejects(x.extractWithFallback({body,reference:c},{env:{AI_ENABLED:'false',VD_LIFECYCLE_RULES_FALLBACK:'false'}}),/LIFECYCLE_AI_DISABLED/);
 await assert.rejects(x.extractWithFallback({body:'  ',reference:c},{env:on}),/INVALID_SOURCE_BODY/);
});
test('a demo inbox programme email gets past the quality check when the AI reader fails',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {PGlite}=require(process.env.VD_PGLITE_MODULE),db=new PGlite();const pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};
 try{for(const name of ['001_unified_case_ledger.sql','002_gmail_oauth.sql','003_gmail_attachment_intake.sql','004_gmail_approval.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'../db',name),'utf8'));
 const {PostgresCaseLedger}=require('../core/postgres-case-ledger'),{LifecycleStore}=require('../core/lifecycle-store'),{processMessage}=require('../core/lifecycle-gmail'),inbox=require('../core/lifecycle-demo-inbox');
 const env={VD_LIFECYCLE_ENABLED:'true',VD_LIFECYCLE_INTAKE_MODE:'PM_GTM_MAIL',VD_LIFECYCLE_PM_GTM_DOMAINS:'wns.com',VD_LIFECYCLE_PDF_OPTIONAL:'true',GMAIL_ALLOWED_MAILBOX:'inbox@example.test',...on};
 const ledger=new PostgresCaseLedger(pool,{workspaceId:'fallback'});
 const extractor=(i,o)=>x.extractWithFallback(i,{...o,fetchImpl:fakeModel({program:{value:'PRG-AST-2',quote:'not in the email',confidence:.99}})});
 const service=new LifecycleStore(ledger,{env,extractor}),f=model.makeCases().find(c=>c.id==='VD-021');
 const r=await inbox.receive(ledger,{from:'pm-gtm.demo@wns.com',subject:'Load PRG-AST-2 [credit]',body:model.programEmail(f)},env,{processMessage:(l,m,e)=>processMessage(l,m,e,{service})});
 assert.equal(r.lifecycle.status,'FIELDS_VALIDATED');const c=await service.get(r.caseId);
 assert.deepEqual(model.blockers(c),[]);assert.equal(c.extraction.execution.mode,'RULES_FALLBACK');assert.notEqual(c.sourceEmail.sender,'Pending source verification');
 assert.ok(JSON.stringify(c.history).includes('Email read by rules')&&/citation/.test(JSON.stringify(c.history)));
 }finally{await db.close();}
});
