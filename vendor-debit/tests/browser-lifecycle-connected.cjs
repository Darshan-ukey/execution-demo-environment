'use strict';
/** Local browser/API/embedded-Postgres integration; never uses deployed Neon or a real mailbox. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
(async()=>{
 if(!process.env.VD_PGLITE_MODULE)throw Error('VD_PGLITE_MODULE_REQUIRED_FOR_ISOLATED_BROWSER_TEST');
 const {PGlite}=require(process.env.VD_PGLITE_MODULE),db=new PGlite();
 await db.exec(fs.readFileSync('vendor-debit/db/001_unified_case_ledger.sql','utf8'));
 const pool={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}})};
 const {PostgresCaseLedger}=require('../core/postgres-case-ledger');
 const env={DATABASE_URL:'isolated-pglite',DEMO_OPERATOR_TOKEN:'local-test-operator',VD_FINANCE_REVIEWER_TOKEN:'local-test-finance',VD_FINANCE_REVIEWER_LABEL:'Isolated finance reviewer',VD_WORKSPACE_ID:'browser_lifecycle'};
 const handler=require('../../api/case-ledger').createHandler({env,storeFactory:()=>new PostgresCaseLedger(pool,{workspaceId:env.VD_WORKSPACE_ID})});
 const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(u.pathname==='/api/case-ledger'){req.query=Object.fromEntries(u.searchParams);let data='';for await(const part of req)data+=part;req.body=data?JSON.parse(data):{};res.status=n=>{res.statusCode=n;return res;};res.json=obj=>{if(obj.error)console.error('API response',obj.error);res.setHeader('Content-Type','application/json');res.end(JSON.stringify(obj));};await handler(req,res);return;}const root=path.resolve('.'),file=path.resolve('.'+u.pathname);if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}res.setHeader('Content-Type',file.endsWith('.html')?'text/html':'text/plain');res.end(fs.readFileSync(file));}catch(e){res.writeHead(500);res.end('LOCAL_TEST_FAILURE');}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.VD_BROWSER_EXECUTABLE?{executablePath:process.env.VD_BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']}:{} )});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto('http://127.0.0.1:'+server.address().port+'/vendor-debit/demo/lifecycle-standalone.html');
  await page.getByRole('button',{name:'Connect backend',exact:true}).click();await page.locator('#backendToken').fill(env.DEMO_OPERATOR_TOKEN);await page.locator('#financeToken').fill(env.VD_FINANCE_REVIEWER_TOKEN);await page.getByRole('button',{name:'Connect',exact:true}).click();
  await page.getByRole('button',{name:'Initialize demo cases',exact:true}).click();await page.waitForFunction(()=>window.LifecycleDemo.getCases().length===30&&window.LifecycleDemo.getCases()[0].persistence==='POSTGRES');
  await page.getByRole('button',{name:'VD-011',exact:true}).click();
  const wait=async(stage,version)=>page.waitForFunction(({stage,version})=>{const c=window.LifecycleDemo.getCases().find(x=>x.id==='VD-011');return c.stage===stage&&c.version>=version;},{stage,version});
  let version=0;
  for(let stage=0;stage<4;stage++){
   if(stage===2){await page.getByRole('button',{name:'Receive vendor credit · simulated',exact:true}).click();await wait(stage,++version);}
   if(stage===3){await page.getByRole('button',{name:'Open AP Posting',exact:true}).click();await page.getByRole('button',{name:'Receive AP acknowledgement · simulated',exact:true}).click();await page.getByRole('button',{name:'Return to Reconciliation',exact:true}).click();await wait(stage,++version);}
   await page.getByRole('button',{name:['Submit & load program','Approve & issue debit','Match & route to AP','Confirm clearing & close'][stage],exact:true}).click();try{await wait(stage+1,++version);}catch(e){console.error('Failed stage',stage,'UI',await page.locator('#toast').innerText());throw e;}
  }
  const saved=await db.query("SELECT state->'lifecycle' AS c FROM vd_task_snapshots WHERE workspace_id=$1 AND case_id=$2",[env.VD_WORKSPACE_ID,'VD-011']);assert.equal(saved.rows[0].c.stage,4);assert.equal(saved.rows[0].c.cleared,true);
  // Credentials are not persisted; reconnect after reload reads the same durable state.
  assert.equal(await page.evaluate(()=>localStorage.getItem('backendToken')),null);await page.reload();await page.getByRole('button',{name:'Connect backend',exact:true}).click();await page.locator('#backendToken').fill(env.DEMO_OPERATOR_TOKEN);await page.getByRole('button',{name:'Connect',exact:true}).click();await page.waitForFunction(()=>window.LifecycleDemo.getCases().find(c=>c.id==='VD-011')?.stage===4);assert.deepEqual(errors,[]);
  console.log('PASS: Chromium -> authenticated API -> isolated PostgreSQL, 30 seeds, finance-controlled lifecycle, reload/reconnect persistence; zero page errors.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));await db.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
