'use strict';
// Agents that fail must say why in plain words, record the run in Agent performance, and step-by-step mode runs one step per press.
const test=require('node:test'),assert=require('node:assert/strict');
const {providerSetting}=require('../core/ai-provider-setting');
const api=require('../../api/agents'),admin=require('../../api/model-admin');
const steps=require('../core/lifecycle-steps'),pilot=require('../core/lifecycle-autopilot'),ui=require('../demo/lifecycle/autopilot-ui');
const m=require('../core/lifecycle-model'),{LifecycleOrchestrator,failureCode}=require('../core/lifecycle-orchestrator');
const ok=body=>({ok:true,status:200,json:async()=>body});
const geminiAnswer=calls=>async(url,opts)=>{calls.push(String(url));return ok({candidates:[{content:{parts:[{text:JSON.stringify({summary:'Programme checks pass',findings:['Dates valid'],nextActions:['Load to SAP']})}]}}]});};

test('the provider setting is read the way people type it',()=>{
 for(const v of ['gemini','"gemini"',"'Gemini'",'GEMINI ','google','Google AI','LIFECYCLE_AI_PROVIDER=gemini'])assert.deepEqual(providerSetting({LIFECYCLE_AI_PROVIDER:v}),{provider:'gemini',model:'gemini-2.5-flash'},v);
 assert.deepEqual(providerSetting({LIFECYCLE_AI_PROVIDER:'gemini-2.0-flash'}),{provider:'gemini',model:'gemini-2.0-flash'});
 assert.deepEqual(providerSetting({LIFECYCLE_AI_PROVIDER:'"gemini"',GEMINI_MODEL:'gemini-2.5-pro'}),{provider:'gemini',model:'gemini-2.5-pro'});
 assert.equal(providerSetting({LIFECYCLE_AI_PROVIDER:'Open Router'}).provider,'openrouter');
 for(const v of [undefined,'','""','  '])assert.equal(providerSetting({LIFECYCLE_AI_PROVIDER:v}),null);
 for(const v of ['anthropic','true','AIzaSyExample'])assert.deepEqual(providerSetting({LIFECYCLE_AI_PROVIDER:v}),{invalid:true});
});

test('a quoted or capitalised setting still reaches Gemini for agents and for the email reader',async()=>{
 const calls=[];const r=await api.invoke('policy_analysis','synthetic handoff',{env:{LIFECYCLE_AI_PROVIDER:'"Gemini"',GEMINI_API_KEY:'k',OPENROUTER_API_KEY:'or'},fetchImpl:geminiAnswer(calls)});
 assert.equal(r.mode,'AI_PROPOSAL');assert.equal(r.provider,'gemini');assert.match(calls[0],/generativelanguage.*gemini-2\.5-flash/);
 const {callModel}=require('../core/lifecycle-extraction'),seen=[];
 await callModel({prompt:'p',body:'b'},{env:{AI_ENABLED:'true',LIFECYCLE_AI_PROVIDER:'google',GEMINI_API_KEY:'k'},fetchImpl:async u=>{seen.push(String(u));return ok({candidates:[{content:{parts:[{text:'{"fields":{}}'}]}}]});}});
 assert.match(seen[0],/generativelanguage/);
 await assert.rejects(callModel({prompt:'p',body:'b'},{env:{AI_ENABLED:'true',LIFECYCLE_AI_PROVIDER:'anthropic',GEMINI_API_KEY:'k'},fetchImpl:async()=>{throw Error('no call expected');}}),/INVALID_PROVIDER/);
});

test('failures before any model call come back with their reason and are recorded in Agent performance',async()=>{
 const saved={recordRun:admin.recordRun,readPg:admin.readPg},runs=[];
 admin.recordRun=async r=>{runs.push(r);return 'run-'+runs.length;};admin.readPg=async()=>({revision:7,agents:{}});
 try{
  const env={DATABASE_URL:'postgres://test',GEMINI_API_KEY:'k'},noCall=async()=>{throw Error('no model call expected');};
  const a=await api.invoke('policy_analysis','x',{env:{...env,LIFECYCLE_AI_PROVIDER:'anthropic'},fetchImpl:noCall});
  assert.equal(a.reason,'UNSUPPORTED_PROVIDER_SETTING');assert.equal(a.runId,'run-1');assert.equal(a.diagnostic.stage,'BEFORE_MODEL_CALL');
  const b=await api.invoke('policy_analysis','x',{env:{...env,AGENT_POLICY_ANALYSIS_PROVIDER:'claude'},fetchImpl:noCall});
  assert.equal(b.reason,'UNSUPPORTED_PROVIDER');
  const c=await api.invoke('policy_analysis','x',{env:{...env,OPENROUTER_API_KEY:'or',OPENROUTER_MODEL:'not/allowed',OPENROUTER_ENFORCE_MODEL_ALLOWLIST:'true'},fetchImpl:noCall});
  assert.equal(c.reason,'MODEL_NOT_ALLOWLISTED');
  const d=await api.invoke('policy_analysis','x',{env:{DATABASE_URL:'postgres://test',LIFECYCLE_AI_PROVIDER:'gemini'},fetchImpl:noCall});
  assert.equal(d.reason,'PROVIDER_NOT_CONFIGURED');assert.equal(d.diagnostic.missing,'GEMINI_API_KEY');
  assert.deepEqual(runs.map(r=>r.reason),['UNSUPPORTED_PROVIDER_SETTING','UNSUPPORTED_PROVIDER','MODEL_NOT_ALLOWLISTED','PROVIDER_NOT_CONFIGURED']);
  assert.ok(runs.every(r=>r.agent==='policy_analysis'&&r.mode==='DETERMINISTIC_FALLBACK'&&r.configRevision===7&&r.diagnostic?.stage==='BEFORE_MODEL_CALL'));
  assert.equal(JSON.stringify(runs).includes('"k"'),false,'no key value is recorded');
 }finally{Object.assign(admin,saved);}
});

test('a failed agent keeps its real reason and the step explains it in plain words',async()=>{
 assert.equal(failureCode(Error('UNSUPPORTED_PROVIDER')),'AGENT_UNSUPPORTED_PROVIDER');
 assert.equal(failureCode(Error('AGENT_PROVIDER_HTTP_ERROR')),'AGENT_PROVIDER_HTTP_ERROR');
 assert.equal(failureCode(Error('Cannot read properties of undefined')),'AGENT_EXECUTION_FAILED');
 // A small in-memory ledger is enough to drive one orchestrator step.
 const c0=m.makeCases().find(x=>x.scenario==='LC-S01');let state={lifecycle:JSON.parse(JSON.stringify(c0))};
 const ledger={_tx:async fn=>fn({query:async(sql,params)=>{if(/^SELECT/.test(sql))return {rows:[{state}]};state=JSON.parse(params[2]);return {rows:[]};}}),_event:async()=>{}};
 // Step 6 passes on its rule checks when the AI fails; with that switched off the failure reaches a person.
 const service={workspace:'w',ledger,env:{AI_ENABLED:'true',VD_AGENT_RULES_FALLBACK:'false'},get:async()=>JSON.parse(JSON.stringify(state.lifecycle))};
 const invoke=async()=>({mode:'DETERMINISTIC_FALLBACK',reason:'PROVIDER_HTTP_ERROR',runId:'run-9',diagnostic:{httpStatus:400,providerCode:400,provider:'gemini',model:'gemini-2.5-flash'}});
 const after=await new LifecycleOrchestrator(service,{invoke}).next({caseId:c0.id,expectedVersion:c0.version},'QA');
 const t=after.agentWorkflow.tasks.at(-1);
 assert.equal(t.status,'FAILED');assert.equal(t.error,'AGENT_PROVIDER_HTTP_ERROR');assert.equal(t.execution.runId,'run-9');assert.equal(t.diagnostic.httpStatus,400);
 const f=steps.failureOf(after);
 assert.match(f.reason,/The AI service returned an error/);assert.match(f.fix,/HTTP 400/);assert.match(f.fix,/GEMINI_API_KEY/);
 assert.ok(f.asked.length>20&&f.byHand.includes('Do it by hand'));assert.equal(f.ran,'Gemini · gemini-2.5-flash');
 const move=pilot.nextMove({...after,autopilot:{on:true,policy:pilot.POLICY,trail:[],failed:{},notices:[]}});
 assert.equal(move.kind,'STOP');assert.equal(move.fix,f.fix);assert.equal(move.asked,f.asked);
 const x=steps.explain({status:'FAILED',stepId:'program-validation',error:'AGENT_UNSUPPORTED_PROVIDER_SETTING'});
 assert.match(x.why,/LIFECYCLE_AI_PROVIDER/);assert.match(x.fix,/gemini or openrouter/);
});

test('step by step: the client does not run steps by itself, and each press shows what was checked and produced',()=>{
 const c=m.makeCases().find(x=>x.scenario==='LC-S01');
 pilot.start(c,{actor:'QA',stepMode:true});assert.equal(c.autopilot.stepMode,true);assert.ok(c.history.some(e=>e.title==='Step by step on'));
 pilot.configure(c,{stepMode:false},'QA');assert.equal(c.autopilot.stepMode,false);assert.ok(c.history.some(e=>e.title==='Step by step off'));
 pilot.configure(c,{stepMode:true},'QA');
 const esc=s=>String(s??'').replace(/[&<>"']/g,''),h={esc,steps,model:m,lastStep:()=>null};
 const html=ui.panel(c,h);
 if(['ACT','AGENT','FAIL'].includes(pilot.nextMove(c).kind))assert.match(html,/data-act="apnext"/);
 assert.match(html,/<option value="step" selected>Step by step/);
 const before=JSON.parse(JSON.stringify(c)),after=JSON.parse(JSON.stringify(c));
 after.agentWorkflow={tasks:[{taskId:'t1',stepId:'program-validation',agentId:'policy_analysis',status:'COMPLETED',output:{summary:'Programme is valid',findings:['Dates are inside the quarter'],nextActions:['Load to SAP']},execution:{provider:'gemini',model:'gemini-2.5-flash'}}]};
 const r=ui.describe(before,after,{kind:'AGENT_RUN',id:'quality',stepId:'quality'},steps);
 assert.equal(r.ok,true);assert.equal(r.by,'Commercial validation agent');assert.equal(r.ran,'Gemini · gemini-2.5-flash');assert.equal(r.summary,'Programme is valid');
 const shown=ui.lastRun(r,h);assert.match(shown,/What just happened/);assert.match(shown,/Dates are inside the quarter/);assert.match(shown,/Load to SAP/);
 const failed=JSON.parse(JSON.stringify(after));failed.agentWorkflow.tasks[0]={...failed.agentWorkflow.tasks[0],status:'FAILED',error:'AGENT_UNSUPPORTED_PROVIDER_SETTING',output:undefined};
 const rf=ui.describe(before,failed,null,steps);assert.equal(rf.ok,false);assert.match(rf.summary,/LIFECYCLE_AI_PROVIDER/);assert.match(ui.lastRun(rf,h),/How to fix it/);
});

test('a demo inbox email received step by step runs no agent ahead of the person',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const fs=require('node:fs'),path=require('node:path');
 const {PGlite}=require(process.env.VD_PGLITE_MODULE),db=new PGlite();const pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};
 try{for(const name of ['001_unified_case_ledger.sql','002_gmail_oauth.sql','003_gmail_attachment_intake.sql','004_gmail_approval.sql'])await db.exec(fs.readFileSync(path.join(__dirname,'../db',name),'utf8'));
 const {PostgresCaseLedger}=require('../core/postgres-case-ledger'),{LifecycleStore}=require('../core/lifecycle-store'),{processMessage}=require('../core/lifecycle-gmail'),inbox=require('../core/lifecycle-demo-inbox'),x=require('../core/lifecycle-extraction');
 const env={VD_LIFECYCLE_ENABLED:'true',VD_LIFECYCLE_INTAKE_MODE:'PM_GTM_MAIL',VD_LIFECYCLE_PM_GTM_DOMAINS:'wns.com',VD_LIFECYCLE_PDF_OPTIONAL:'true',GMAIL_ALLOWED_MAILBOX:'inbox@example.test',VD_LIFECYCLE_AUTONOMY:'true',AI_ENABLED:'true',LIFECYCLE_AI_PROVIDER:'gemini',GEMINI_API_KEY:'test-key'};
 const ledger=new PostgresCaseLedger(pool,{workspaceId:'stepmode'});
 const extractor=(i,o)=>x.extractWithFallback(i,{...o,fetchImpl:async()=>({ok:false,status:400,json:async()=>({})})});
 const service=new LifecycleStore(ledger,{env,extractor}),f=m.makeCases().find(c=>c.id==='VD-021');
 const r=await inbox.receive(ledger,{from:'pm-gtm.demo@wns.com',subject:'Load PRG-AST-2 [credit]',body:m.programEmail(f),run:'step'},env,{processMessage:(l,msg,e)=>processMessage(l,msg,e,{service})});
 const c=await service.get(r.caseId);
 assert.equal(c.autopilot?.on,true);assert.equal(c.autopilot.stepMode,true);assert.equal((c.agentWorkflow?.tasks||[]).length,0);
 assert.ok(c.history.some(e=>e.title==='Step by step on'));
 }finally{await db.close();}
});
