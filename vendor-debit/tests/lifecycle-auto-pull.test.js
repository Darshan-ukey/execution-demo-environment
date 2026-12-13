const test=require("node:test"),assert=require("node:assert");
const {create}=require("../demo/lifecycle/auto-pull");
function harness(syncReply){
 const calls=[],shown=[];let refreshed=0,tick;
 const reply=(status,body)=>({ok:status<400,status,json:async()=>body});
 const pull=create({connected:()=>true,headers:()=>({}),refresh:async()=>{refreshed++;},show:t=>shown.push(t),
  fetch:async(url,opt)=>{calls.push(opt.method+" "+url);return url.endsWith("status")?reply(200,{mailbox:"owner@example.com"}):reply(...syncReply);}});
 return {pull,calls,shown,refreshed:()=>refreshed};
}
test("a pull reads the mailbox once and then refreshes the queue",async()=>{
 const h=harness([200,{results:[]}]);await h.pull.pull();await h.pull.pull();
 assert.deepStrictEqual(h.calls,["GET /api/gmail-oauth/status","POST /api/gmail-oauth/sync","POST /api/gmail-oauth/sync"]);
 assert.strictEqual(h.refreshed(),2);assert.match(h.shown[0],/Mail checked/);
});
test("an expired sign-in is said plainly and a held email is counted",async()=>{
 const out=harness([401,{error:"DEMO_ACCESS_REQUIRED"}]);await out.pull.pull();assert.match(out.shown[0],/sign in with Gmail again/);
 const held=harness([200,{results:[{lifecycle:{status:"PROCESSING_HELD"}}]}]);await held.pull.pull();assert.match(held.shown[0],/1 not added/);
});
