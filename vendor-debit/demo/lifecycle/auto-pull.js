/* Pulls the mailbox on a timer while the work queue is open and connected. */
(function(root){
'use strict';
const EVERY=60*1000;
/** ctx: fetch, headers() , connected(), refresh(), show(text), run() → 'step' or 'auto' for new cases */
function create(ctx){
 let timer=null,busy=false,mailbox='';
 const clock=()=>new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
 async function call(path,body){
  const res=await ctx.fetch('/api/gmail-oauth/'+path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json',...ctx.headers()},...(body?{body:JSON.stringify(body)}:{})});
  const data=await res.json().catch(()=>({}));if(!res.ok)throw Object.assign(Error(data.error||'MAIL_PULL_FAILED'),{status:res.status});return data;
 }
 async function pull(){
  if(busy||!ctx.connected())return;busy=true;
  try{
   if(!mailbox){const s=await call('status');mailbox=s.mailbox||s.mailboxes?.[0]?.mailbox||'';if(!mailbox)throw Object.assign(Error('GMAIL_NOT_CONNECTED'),{status:401});}
   const data=await call('sync',{mailbox,max:20,...(ctx.run?{run:ctx.run()}:{})});
   const held=(data.results||[]).filter(x=>x.status==='INGEST_FAILED'||x.lifecycle?.status==='PROCESSING_HELD').length;
   await ctx.refresh();
   ctx.show('Mail checked '+clock()+(held?' · '+held+' not added, see Pull emails':' · every minute'));
  }catch(e){ctx.show(e.status===401?'Mail pull stopped: sign in with Gmail again':'Mail pull failed at '+clock()+' · will retry');}
  finally{busy=false;}
 }
 return {pull,start(){if(timer)return;pull();timer=root.setInterval(pull,EVERY);},stop(){if(timer)root.clearInterval(timer);timer=null;mailbox='';ctx.show('');}};
}
const API={create,EVERY};
if(typeof module!=='undefined'&&module.exports)module.exports=API;root.LifecycleAutoPull=API;
})(typeof window!=='undefined'?window:globalThis);
