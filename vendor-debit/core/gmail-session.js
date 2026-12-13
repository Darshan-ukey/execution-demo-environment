"use strict";
/** Browser session issued only after Google sign-in as the one allowed mailbox. */
const gmail=require("./gmail-oauth");
const NAME="vd_gmail_session",HOURS=1;
function make(mailbox,env){
 return gmail.seal(JSON.stringify({mailbox:mailbox.toLowerCase(),until:Date.now()+HOURS*3600000,workspace:env.VD_WORKSPACE_ID||"demo"}),gmail.config(env).key);
}
function setCookie(mailbox,env){return NAME+"="+encodeURIComponent(make(mailbox,env))+"; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age="+HOURS*3600;}
function mailbox(req,env){
 // An older, narrower cookie may be sent first, so accept any one that is still valid.
 for(const item of String(req.headers?.cookie||"").split(";").map(x=>x.trim()).filter(x=>x.startsWith(NAME+"="))){
  try{
   const obj=JSON.parse(gmail.unseal(decodeURIComponent(item.slice(NAME.length+1)),gmail.config(env).key));
   if(obj.workspace===(env.VD_WORKSPACE_ID||"demo")&&obj.until>=Date.now()&&obj.mailbox===env.GMAIL_ALLOWED_MAILBOX?.toLowerCase())return obj.mailbox;
  }catch{}
 }
 return null;
}
function sameOrigin(req,env){
 try{return String(req.headers?.origin||"")===new URL(env.GMAIL_OAUTH_REDIRECT_URI).origin;}
 catch{return false;} // Fail closed when OAuth origin has not yet been configured.
}
module.exports={setCookie,mailbox,sameOrigin};
