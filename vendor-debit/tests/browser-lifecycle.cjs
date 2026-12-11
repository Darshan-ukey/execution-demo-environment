'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
let activeBrowser;
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.VD_BROWSER_EXECUTABLE?{executablePath:process.env.VD_BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']}:{} )});
 activeBrowser=browser;
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const url=process.env.VD_LIFECYCLE_URL||'file://'+path.resolve('vendor-debit/demo/lifecycle-standalone.html');await page.goto(url);
 const all=await page.evaluate(()=>window.LifecycleDemo.getCases());assert.equal(all.length,30);assert.match(await page.locator('#app').innerText(),/Program funding · 100 authorized units/);
 // Chat acceptance: prepared work, exception-only human review and one FO submit.
 await page.evaluate(()=>window.LifecycleDemo.openCase('VD-011'));
 assert.equal(await page.getByRole('button',{name:'Validate applicable fields',exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Submit & load program',exact:true}).isEnabled(),true);
 assert.equal(await page.getByRole('button',{name:'Locate source for Company code',exact:true}).count(),0);
 await page.evaluate(()=>window.LifecycleDemo.openCase('VD-021'));
 assert.equal(await page.getByRole('button',{name:'Reconcile loaded lines',exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Submit & load program',exact:true}).isEnabled(),false);
 assert.equal(await page.getByRole('button',{name:'Verify against email',exact:true}).count(),1);
 await page.getByRole('button',{name:'Verify against email',exact:true}).click();
 assert.match(await page.locator('dialog blockquote').innerText(),/reseller: R-AST-01/);
 await page.getByRole('button',{name:'Confirm',exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Submit & load program',exact:true}).isEnabled(),true);
 await page.evaluate(()=>window.LifecycleDemo.openCase('VD-051'));
 assert.equal(await page.getByRole('button',{name:'Request missing information',exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Receive source reply · simulated',exact:true}).count(),1);
 await page.evaluate(()=>window.LifecycleDemo.openCase('VD-101'));
 assert.equal(await page.getByRole('button',{name:'Submit & load program',exact:true}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Confirm context & route to Back Office',exact:true}).isEnabled(),true);await page.getByRole('button',{name:'Approval document',exact:true}).click();assert.match(await page.locator('.source-panel').innerText(),/Illustrative return approval/i);

 for(const initial of all){await page.evaluate(id=>window.LifecycleDemo.openCase(id),initial.id);let steps=0;while(steps++<8){const c=await page.evaluate(id=>window.LifecycleDemo.getCases().find(c=>c.id===id),initial.id);if(c.stage===4)break;
  const click=async name=>page.getByRole('button',{name,exact:true}).click();
  if(c.stage===0&&c.issue==='clarification'&&!c.clarified){if(!c.clarificationPending)await click('Request missing information');await click('Receive source reply · simulated');}
  if(c.stage===0&&c.issue==='completeness'&&!c.repaired)await click('Reconcile loaded lines');
  if(c.stage===2){if(c.issue==='rtv'&&!c.delivery)await click('Receive delivery proof · simulated');else if(c.issue!=='rtv'&&!c.creditReceived)await click('Receive vendor credit · simulated');if(c.issue==='short'&&!c.adjusted){await click('Review FO correction and adjustment');await click('Confirm');}}
  if(c.stage===3&&!c.posted){await click('Open AP Posting');await click('Receive AP acknowledgement · simulated');await click('Return to Reconciliation');}
  if(c.stage===0&&c.frontOffice?.fieldReviews?.reseller?.status==='REVIEW'){await click('Verify against email');await click('Confirm');}if(c.stage>1)await click('Validate applicable fields');if(c.stage===1){assert.equal(await page.getByRole('button',{name:'Validate applicable fields',exact:true}).count(),0);assert.equal(await page.getByRole('button',{name:'Approve & issue debit',exact:true}).isEnabled(),true);}await click([c.issue==='rtv'?'Confirm context & route to Back Office':'Submit & load program','Approve & issue debit','Match & route to AP','Confirm clearing & close'][c.stage]);
 }
 assert.equal(await page.evaluate(id=>window.LifecycleDemo.getCases().find(c=>c.id===id).stage,initial.id),4,initial.id);
 }
 await page.reload();assert.equal(await page.evaluate(()=>window.LifecycleDemo.getCases().filter(c=>c.stage===4).length),30);
 await page.locator('#persona').selectOption('supervisor');
 const dir='vendor-debit/tests/browser-evidence';fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:dir+'/lifecycle-supervisor.png',fullPage:true});
 const mobile=await browser.newPage({viewport:{width:390,height:844}});mobile.on('pageerror',e=>errors.push(String(e)));await mobile.goto(url);await mobile.getByRole('button',{name:'VD-011',exact:true}).click();
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,'No horizontal page overflow at 390px');await mobile.screenshot({path:dir+'/lifecycle-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);await browser.close();console.log('PASS: 30 Chromium full lifecycles, saved reload, supervisor, mobile layout; zero page errors.');
})().catch(async e=>{if(activeBrowser)await activeBrowser.close();console.error(e);process.exitCode=1;});
