'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
let activeBrowser;
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.VD_BROWSER_EXECUTABLE?{executablePath:process.env.VD_BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']}:{} )});
 activeBrowser=browser;
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const url=process.env.VD_LIFECYCLE_URL||'file://'+path.resolve('vendor-debit/demo/lifecycle-standalone.html');await page.goto(url);
 const all=await page.evaluate(()=>window.LifecycleDemo.getCases());assert.equal(all.length,30);
 const open=id=>page.evaluate(id=>window.LifecycleDemo.openCase(id),id);
 const get=id=>page.evaluate(id=>window.LifecycleDemo.getCases().find(c=>c.id===id),id);
 const act=name=>page.locator('.decision-bar [data-act="'+name+'"]').first();
 const can=async name=>await act(name).count()>0&&await act(name).isEnabled();
 assert.match(await page.locator('#app').innerText(),/Needs me/);
 // Prepared work, exception-only human review and one Front Office submit.
 await open('VD-011');assert.equal(await can('submit'),true);
 await open('VD-021');assert.equal(await can('submit'),false);
 await page.locator('[data-review-fo-field]').first().click();
 assert.match(await page.locator('dialog blockquote').innerText(),/R-AST-01/);
 await page.locator('#confirmModal').click();assert.equal(await can('submit'),true);
 await open('VD-051');assert.equal(await can('reply'),true);
 // Every prepared case must reach closure through the screen buttons alone.
 const ORDER=['reply','clarify','repair','dedupe','delivery','credit','investigate','adjust','openap','post','openrecon','submit'];
 for(const initial of all){
  await open(initial.id);
  for(let steps=0;steps<16;steps++){
   const c=await get(initial.id);if(c.stage===4)break;
   const review=page.locator('[data-review-fo-field]');if(c.stage===0&&await review.count()&&!await can('submit')){await review.first().click();await page.locator('#confirmModal').click();continue;}
   let done=false;
   for(const name of ORDER)if(await can(name)){await act(name).click();if(await page.locator('dialog[open]').count())await page.locator('#confirmModal').click();done=true;break;}
   assert.ok(done,initial.id+' has no available action at stage '+c.stage);
  }
  assert.equal((await get(initial.id)).stage,4,initial.id);
 }
 await page.reload();assert.equal(await page.evaluate(()=>window.LifecycleDemo.getCases().filter(c=>c.stage===4).length),30);
 await page.locator('#persona').selectOption('supervisor');
 const dir='vendor-debit/tests/browser-evidence';fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:dir+'/lifecycle-supervisor.png',fullPage:true});
 const mobile=await browser.newPage({viewport:{width:390,height:844}});mobile.on('pageerror',e=>errors.push(String(e)));await mobile.goto(url);await mobile.evaluate(()=>window.LifecycleDemo.openCase('VD-011'));
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true,'No horizontal page overflow at 390px');await mobile.screenshot({path:dir+'/lifecycle-mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);await browser.close();console.log('PASS: 30 Chromium full lifecycles, saved reload, supervisor, mobile layout; zero page errors.');
})().catch(async e=>{if(activeBrowser)await activeBrowser.close();console.error(e);process.exitCode=1;});
