'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHandler}=require('../../api/case-ledger');
async function invoke({authorization,method='GET',env={}}={}){
 let accessed=0,status,body;
 const handler=createHandler({env:{DATABASE_URL:'test-only',DEMO_OPERATOR_TOKEN:'operator',CRON_SECRET:'scheduler',...env},storeFactory:()=>{accessed++;throw Error('unexpected database access');}});
 await handler({method,query:{view:'autonomy-sweep'},headers:{authorization}}, {setHeader(){},status(n){status=n;return this;},json(v){body=v;return this;}});
 return {status,body,accessed};
}
test('scheduler rejects missing and incorrect credentials without database access',async()=>{for(const authorization of [undefined,'Bearer operator','Bearer wrong']){const r=await invoke({authorization});assert.equal(r.status,401);assert.equal(r.accessed,0);}});
test('scheduler disabled mode does not access database',async()=>{const r=await invoke({authorization:'Bearer scheduler'});assert.equal(r.status,200);assert.equal(r.body.status,'DISABLED');assert.equal(r.accessed,0);});
test('scheduler secret cannot authorize a POST',async()=>{const r=await invoke({authorization:'Bearer scheduler',method:'POST'});assert.equal(r.status,401);assert.equal(r.accessed,0);});
test('scheduler fails closed without configured secret',async()=>{const r=await invoke({authorization:'Bearer scheduler',env:{CRON_SECRET:''}});assert.equal(r.status,401);assert.equal(r.accessed,0);});
