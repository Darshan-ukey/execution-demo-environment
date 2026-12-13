'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const {makeCases}=require('../core/lifecycle-model');
const {record}=require('../core/lifecycle-value');
(async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../demo/lifecycle-standalone.html'));
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(html);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true});const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(base);await page.waitForFunction(()=>!!window.LifecycleDemo);
  const click=async action=>page.locator('[data-act="'+action+'"]').first().click();
  const get=async id=>page.evaluate(id=>window.LifecycleDemo.getCases().find(c=>c.id===id),id);
  const open=async id=>{await page.evaluate(id=>window.LifecycleDemo.openCase(id),id);assert.ok(await page.locator('.decision-bar').count());};
  // Reset is a supervisor control.
  const reset=async()=>{if(await page.locator('[data-act="back"]').count())await click('back');const menu=page.locator('[data-panel="menu"]').first();if(!(await page.locator('#persona').isVisible()))await menu.click();await page.locator('#persona').selectOption('supervisor');await page.locator('#resetButton').click();await page.locator('#confirmModal').click();await page.locator('#persona').selectOption('processor');};
  const stage=async(id,n)=>{assert.equal((await get(id)).stage,n,id+' stage');};
  const finish=async id=>{await click('submit');await stage(id,3);await click('openap');await click('post');await click('openrecon');await click('submit');await stage(id,4);};
  assert.match(await page.locator('#environmentMode').innerText(),/Demo data/);
  await open('VD-011');await click('submit');await stage('VD-011',1);await click('submit');await stage('VD-011',2);await click('credit');await finish('VD-011');
  await page.reload();await stage('VD-011',4);await reset();await stage('VD-011',0);console.log('PASS G5 happy path and G7 reload/reset');
  await open('VD-051');assert.equal(await page.locator('[data-act="submit"]').isDisabled(),true);await click('reply');assert.equal((await get('VD-051')).clarificationPending,false);await click('submit');await stage('VD-051',1);await click('submit');await click('credit');await finish('VD-051');console.log('PASS G5 source reply on same case');
  await reset();await open('VD-081');const initial=await get('VD-081');if(initial.stage===0)await click('submit');if((await get('VD-081')).stage===1)await click('submit');await stage('VD-081',2);if(!(await get('VD-081')).creditReceived)await click('credit');await click('investigate');await click('adjust');await page.locator('#confirmModal').click();await finish('VD-081');console.log('PASS G5 financial exception');
  await reset();await page.locator('#persona').selectOption('supervisor');await page.locator('[data-nav="supervisor"]').click();assert.doesNotMatch(await page.locator('#app').innerText(),/Transformation value/); // measured value shows only for recorded, connected runs
  const c=makeCases()[0];record(c,{key:'start',action:'CREATE',origin:'SYSTEM',stageBefore:0,status:'Agent ready',fromCreation:true});c.stage=4;record(c,{key:'done',action:'SUBMIT',origin:'HUMAN',stageBefore:3,status:'Closed'});
  await page.route('**/api/case-ledger?*',route=>route.request().headers()['x-demo-operator-token']?route.fulfill({json:route.request().url().includes('lifecycle-status')?{autonomyEnabled:true,schedulerCredentialConfigured:false}:{cases:[c]}}):route.fulfill({status:401,json:{error:'DEMO_ACCESS_REQUIRED'}})); // no Gmail sign-in, so the access code is asked for
  await click('connect');await page.locator('#backendToken').fill('mock-browser-only');await page.locator('#connectConfirm').click();await page.waitForFunction(()=>document.getElementById('environmentMode').textContent.includes('Connected'));
  assert.match(await page.locator('#app').innerText(),/1\/1 instrumented cases/);await page.locator('#manualDecisionBaseline').fill('5');assert.match(await page.locator('#valueComparison').innerText(),/5 assumed decisions vs 1 recorded/);
  await page.locator('#resetButton').click();assert.match(await page.locator('#modal').innerText(),/archive/i);await page.locator('#cancelModal').click();assert.equal((await get(c.id)).stage,4);assert.deepEqual(errors,[]);console.log('PASS G6 dashboard and G7 connected reset guard (mock API, not hosted)');
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
