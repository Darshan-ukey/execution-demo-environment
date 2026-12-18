'use strict';
// A busy or slow AI service must not strand a case: Gemini's busy answers are tried again, a failed step gets one
// automatic retry and then rules, the reason says which failure it was, and a person can always finish the step by hand.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const api=require('../../api/agents'),steps=require('../core/lifecycle-steps'),model=require('../core/lifecycle-model');
const env={LIFECYCLE_AI_PROVIDER:'gemini',GEMINI_API_KEY:'secret-key-value',GEMINI_MODEL:'gemini-3.8-flash'};
const answer=body=>({ok:true,status:200,headers:{get:()=>null},json:async()=>body});
const good=answer({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({summary:'Checks pass',findings:['Dates valid'],nextActions:['Load to SAP']})}]}}]});
const busy=status=>({ok:false,status,headers:{get:()=>null},json:async()=>({error:{code:status}})});
function quiet(fn){const warn=console.warn,lines=[];console.warn=x=>lines.push(String(x));return fn().finally(()=>{console.warn=warn;}).then(r=>({r,lines}));}

test('Gemini busy (503) is tried again and the step gets its answer',async()=>{
 const seen=[];const fetchImpl=async(url,opts)=>{seen.push(JSON.parse(opts.body));return seen.length===1?busy(503):good;};
 const {r}=await quiet(()=>api.invoke('policy_analysis','synthetic handoff',{env,fetchImpl}));
 assert.equal(r.mode,'AI_PROPOSAL');assert.equal(r.attempts,2);
 assert.equal(seen[0].generationConfig.responseSchema.type,'OBJECT','the answer shape is given to Gemini as its response schema');
});

test('Gemini busy every time gives up inside the time budget and says HTTP 503 after the tries',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;return busy(503);};
 const {r,lines}=await quiet(()=>api.invoke('policy_analysis','synthetic handoff',{env,fetchImpl}));
 assert.equal(r.reason,'PROVIDER_HTTP_ERROR');assert.equal(calls,3);assert.equal(r.diagnostic.httpStatus,503);assert.equal(r.diagnostic.attempts,3);
 const t={error:'AGENT_PROVIDER_HTTP_ERROR',diagnostic:r.diagnostic};
 assert.match(steps.whyText(t),/busy or had a problem on its side \(HTTP 503 after 3 tries\)/);assert.equal(steps.transient(t),true);
 const log=JSON.parse(lines.at(-1));assert.equal(log.event,'agent_call_failed');assert.equal(log.httpStatus,503);
 assert.equal(lines.join('').includes('secret-key-value'),false,'the key is never logged');assert.equal(lines.join('').includes('synthetic handoff'),false,'the prompt is never logged');
});

test('a bad key (400) is not retried and is not treated as busy',async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;return busy(400);};
 const {r}=await quiet(()=>api.invoke('policy_analysis','x',{env,fetchImpl}));
 assert.equal(r.diagnostic.httpStatus,400);assert.equal(steps.transient({error:'AGENT_PROVIDER_HTTP_ERROR',diagnostic:r.diagnostic}),false);
 assert.ok(calls<=3,'only the thinking and schema fallbacks, no busy retries');
});

test('the failure says which it was: no answer in time, cut off, or not readable',async()=>{
 const abort=async(url,opts)=>new Promise((_,no)=>{const e=new Error('aborted');e.name='AbortError';no(e);});
 const a=(await quiet(()=>api.invoke('policy_analysis','x',{env,fetchImpl:abort}))).r;
 assert.equal(a.diagnostic.failure,'TIMEOUT');assert.match(steps.whyText({error:'AGENT_PROVIDER_OR_SCHEMA_ERROR',diagnostic:a.diagnostic}),/did not answer within 20 seconds/);
 const cut=async()=>answer({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:'{"summary":"half'}]}}]});
 const b=(await quiet(()=>api.invoke('policy_analysis','x',{env,fetchImpl:cut}))).r;
 assert.equal(b.diagnostic.failure,'MAX_TOKENS');assert.match(steps.whyText({error:'AGENT_PROVIDER_OR_SCHEMA_ERROR',diagnostic:b.diagnostic}),/ran out of room/);
 const prose=async()=>answer({candidates:[{finishReason:'STOP',content:{parts:[{text:'Here is my review: all fine.'}]}}]});
 const c=(await quiet(()=>api.invoke('policy_analysis','x',{env,fetchImpl:prose}))).r;
 assert.equal(c.diagnostic.failure,'UNREADABLE_ANSWER');assert.match(steps.whyText({error:'AGENT_PROVIDER_OR_SCHEMA_ERROR',diagnostic:c.diagnostic}),/not in the format the app needs/);
 const offline=async()=>{throw new TypeError('fetch failed');};
 const d=(await quiet(()=>api.invoke('policy_analysis','x',{env,fetchImpl:offline}))).r;
 assert.equal(d.diagnostic.failure,'NETWORK');
});

test('a person can take over with a short reason',()=>{
 const c=model.makeCases().find(x=>x.scenario==='LC-S01');model.takeOver(c,'Aisha Shah','ai failure');assert.equal(c.control,'HUMAN');
 assert.throws(()=>model.takeOver(model.makeCases().find(x=>x.scenario==='LC-S01'),'Aisha Shah','ai'),/Explain the takeover/);
});

async function setup(env){
 const {PGlite}=require(process.env.VD_PGLITE_MODULE),db=new PGlite();const pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};
 for(const name of fs.readdirSync(path.join(__dirname,'../db')).filter(n=>/^\d{3}_.*\.sql$/.test(n)).sort())await db.exec(fs.readFileSync(path.join(__dirname,'../db',name),'utf8'));
 const {PostgresCaseLedger}=require('../core/postgres-case-ledger'),{LifecycleStore}=require('../core/lifecycle-store');
 const ledger=new PostgresCaseLedger(pool,{workspaceId:'resilience'});return {db,ledger,service:new LifecycleStore(ledger,{env})};
}
const BASE={VD_LIFECYCLE_ENABLED:'true',VD_LIFECYCLE_AUTONOMY:'true',AI_ENABLED:'true',VD_LIFECYCLE_AUTO_POLICY:'DEMO-AUTO-001',VD_LIFECYCLE_INTAKE_MODE:'PM_GTM_MAIL',VD_LIFECYCLE_PM_GTM_DOMAINS:'wns.com',VD_LIFECYCLE_PDF_OPTIONAL:'true',GMAIL_ALLOWED_MAILBOX:'inbox@example.test'};
async function demoCase(ledger,service,env){
 const inbox=require('../core/lifecycle-demo-inbox');
 const out=await inbox.receive(ledger,{from:'pm@wns.com',subject:'Load PRG-AST-1',body:model.programEmail(model.makeCases().find(x=>x.id==='VD-011')),run:'step'},env,{references:()=>[]});
 return service.get(out.caseId);
}
const results={ok:{mode:'AI_PROPOSAL',provider:'gemini',model:'g',proposal:{summary:'fine',findings:['x'],nextActions:['y']}},busy:{mode:'DETERMINISTIC_FALLBACK',reason:'PROVIDER_HTTP_ERROR',diagnostic:{httpStatus:503,provider:'gemini',model:'g',attempts:3}},slow:{mode:'DETERMINISTIC_FALLBACK',reason:'PROVIDER_OR_SCHEMA_ERROR',diagnostic:{failure:'TIMEOUT',provider:'gemini',model:'g',timeoutMs:45000,finishReason:null}},badkey:{mode:'DETERMINISTIC_FALLBACK',reason:'PROVIDER_HTTP_ERROR',diagnostic:{httpStatus:400,provider:'gemini'}}};
function orchestrator(plan){const {LifecycleOrchestrator}=require('../core/lifecycle-orchestrator');let n=0;const invoke=async()=>results[plan[Math.min(n++,plan.length-1)]];return class extends LifecycleOrchestrator{constructor(s){super(s,{invoke});}};}
async function until(service,id,env,O,stepId){const {tick}=require('../core/lifecycle-autopilot-runner');let r;for(let i=0;i<30;i++){r=await tick(service,id,{env,Orchestrator:O});if(r.next.kind==='HANDOVER'){await service.act({caseId:id,expectedVersion:r.case.version,key:'start-'+r.next.id,action:{type:'AUTOPILOT_HANDOVER'}},'QA');continue;}if((r.did?.kind==='AGENT_RUN'&&r.did.stepId===stepId)||r.next.kind==='STOP')break;}return r;}
const lastTask=c=>c.agentWorkflow.tasks.at(-1);

test('step 6 Commercial validation never stops the case: Gemini busy, it passes on the rule checks and says so',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {db,ledger,service}=await setup(BASE),{tick}=require('../core/lifecycle-autopilot-runner'),O=orchestrator(['busy']);
 try{
  const c=await demoCase(ledger,service,BASE);let r=await until(service,c.id,BASE,O,'quality');
  const t=lastTask(r.case);assert.equal(t.stepId,'program-validation');assert.equal(t.status,'COMPLETED');assert.equal(t.attempt,1,'no wait for a second try');
  assert.equal(t.execution.mode,'RULES_FALLBACK');assert.match(t.output.summary,/^AI explanation unavailable, passed on rule checks: \d+ of \d+ pass\./);
  assert.equal(t.input.ruleChecks.length>0,true,'the agent is given the rule results to explain');
  r=await tick(service,c.id,{env:BASE,Orchestrator:O});assert.equal(r.did.id,'quality');assert.equal(r.next.id,'verify');
 }finally{await db.close();}
});

test('step 6 with a bad key still passes on the rule checks, then SAP, read-back and Back Office follow',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {db,ledger,service}=await setup(BASE),{tick}=require('../core/lifecycle-autopilot-runner'),O=orchestrator(['badkey','ok']);
 try{
  const c=await demoCase(ledger,service,BASE);let r=await until(service,c.id,BASE,O,'quality');
  assert.equal(lastTask(r.case).execution.mode,'RULES_FALLBACK');
  const order=[];for(let i=0;i<5;i++){r=await tick(service,c.id,{env:BASE,Orchestrator:O});order.push(r.did?.id);if(r.case.stage===1)break;}
  assert.deepEqual(order,['quality','verify','sap','readback']);assert.equal(r.case.stage,1);
  assert.equal(r.case.frontOffice.readBack.ok,true);assert.ok(r.case.history.some(h=>/^Read back from SAP/.test(h.title)));
 }finally{await db.close();}
});

test('another AI step busy twice: one automatic retry, then rules, and the case goes on',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {db,ledger,service}=await setup(BASE),{tick}=require('../core/lifecycle-autopilot-runner'),O=orchestrator(['ok','busy','busy']);
 try{
  const c=await demoCase(ledger,service,BASE);let r=await until(service,c.id,BASE,O,'claimqa');
  assert.equal(r.next.kind,'AGENT');assert.equal(r.next.retry,true,'the first busy answer is retried, not shown as a stop');
  r=await tick(service,c.id,{env:BASE,Orchestrator:O});assert.equal(r.did.retry,true);
  const t=lastTask(r.case);assert.equal(t.status,'COMPLETED');assert.equal(t.execution.mode,'RULES_FALLBACK');assert.equal(t.attempt,2);assert.match(t.output.summary,/checked by rules: \d+ of \d+ checks pass/);
  r=await tick(service,c.id,{env:BASE,Orchestrator:O});assert.equal(r.did.id,'claimqa');assert.equal(r.next.id,'approve');
 }finally{await db.close();}
});

test('another AI step slow once: the retry gets the AI answer',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {db,ledger,service}=await setup(BASE),{tick}=require('../core/lifecycle-autopilot-runner'),O=orchestrator(['ok','slow','ok']);
 try{
  const c=await demoCase(ledger,service,BASE);let r=await until(service,c.id,BASE,O,'claimqa');
  assert.equal(r.next.retry,true);r=await tick(service,c.id,{env:BASE,Orchestrator:O});
  const t=lastTask(r.case);assert.equal(t.status,'COMPLETED');assert.equal(t.execution.mode,'AI_PROPOSAL');
 }finally{await db.close();}
});

test('a bad key on another AI step stops for a person; Do it by hand records the step at once and the case goes on',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {db,ledger,service}=await setup(BASE),{recordManual}=require('../core/lifecycle-autopilot-runner'),O=orchestrator(['ok','badkey']);
 try{
  let c=await demoCase(ledger,service,BASE);let r=await until(service,c.id,BASE,O,'claimqa');
  assert.equal(r.next.kind,'STOP');assert.equal(r.next.failed,true);assert.equal(r.next.retry,undefined);
  c=await service.act({caseId:c.id,expectedVersion:r.case.version,key:'m1',action:{type:'MANUAL_STEP',reason:'Checked the claim lines against the sales by hand.'}},'Aisha Shah');
  c=await recordManual(service,c.id,{env:BASE});
  assert.ok(c.autopilot.trail.some(t=>t.move==='claimqa'),'the step shows done straight after the person finishes it');
  assert.equal(require('../core/lifecycle-autopilot').nextMove(c).id,'approve');
 }finally{await db.close();}
});

test('after a takeover a person finishes the failed step and submits it',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {db,ledger,service}=await setup(BASE),O=orchestrator(['ok','badkey']);
 try{
  let c=await demoCase(ledger,service,BASE);const r=await until(service,c.id,BASE,O,'claimqa');c=r.case;assert.equal(c.stage,1);
  for(const type of ['TAKE_OVER','MANUAL_STEP','VALIDATE','SUBMIT'])c=await service.act({caseId:c.id,expectedVersion:c.version,key:'h-'+type,action:{type,reason:type==='TAKE_OVER'?'ai failure':'Checked the claim lines against the sales by hand.'}},'Aisha Shah');
  assert.equal(c.stage,2);assert.equal(c.control,'HUMAN');
 }finally{await db.close();}
});

test('a person who takes over at Front Office verifies and creates the SAP agreement; the read-back is recorded',{skip:!process.env.VD_PGLITE_MODULE},async()=>{
 const {db,ledger,service}=await setup(BASE),O=orchestrator(['ok']);
 try{
  let c=await demoCase(ledger,service,BASE);c=(await until(service,c.id,BASE,O,'quality')).case;
  for(const type of ['TAKE_OVER','VALIDATE','SUBMIT'])c=await service.act({caseId:c.id,expectedVersion:c.version,key:'fo-'+type,action:{type,reason:'ai failure'}},'Aisha Shah');
  assert.equal(c.stage,1);assert.equal(c.frontOffice.readBack.ok,true);
  const titles=c.history.map(h=>h.title);assert.ok(titles.indexOf('Read back from SAP · simulated')<titles.indexOf('Execution acknowledgement'));
 }finally{await db.close();}
});
