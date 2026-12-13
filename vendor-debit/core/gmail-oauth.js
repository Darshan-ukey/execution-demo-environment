"use strict";
const crypto=require("node:crypto");
const {Pool}=require("pg");
const SCOPES=["https://www.googleapis.com/auth/gmail.readonly","https://www.googleapis.com/auth/gmail.send"];
let pool;
function db(env){if(!env.DATABASE_URL)throw Error("DATABASE_NOT_CONFIGURED");if(!pool)pool=new Pool({connectionString:env.DATABASE_URL,max:2,connectionTimeoutMillis:5000});return pool;}
function connectionWorkspace(env){const w=env.GMAIL_CONNECTION_WORKSPACE_ID||env.VD_WORKSPACE_ID||"demo";if(!/^[A-Za-z0-9_-]{2,40}$/.test(w))throw Error('INVALID_GMAIL_CONNECTION_WORKSPACE');return w;}
function config(env){
 const {GOOGLE_OAUTH_CLIENT_ID:id,GOOGLE_OAUTH_CLIENT_SECRET:secret,GMAIL_TOKEN_ENCRYPTION_KEY:key,GMAIL_OAUTH_REDIRECT_URI:redirect}=env;
 if(!id||!secret||!key||!redirect||!/^[0-9a-f]{64}$/i.test(key)||!/^https:\/\//.test(redirect))throw Error("GMAIL_OAUTH_NOT_CONFIGURED");
 return {id,secret,key:Buffer.from(key,"hex"),redirect};
}
function seal(value,key){const iv=crypto.randomBytes(12),c=crypto.createCipheriv("aes-256-gcm",key,iv),body=Buffer.concat([c.update(value,"utf8"),c.final()]);return Buffer.concat([iv,c.getAuthTag(),body]).toString("base64url");}
function unseal(value,key){const raw=Buffer.from(value,"base64url"),d=crypto.createDecipheriv("aes-256-gcm",key,raw.subarray(0,12));d.setAuthTag(raw.subarray(12,28));return Buffer.concat([d.update(raw.subarray(28)),d.final()]).toString("utf8");}
const hash=x=>crypto.createHash("sha256").update(x).digest("hex");
const random=()=>crypto.randomBytes(32).toString("base64url");
async function googleToken(params,cfg,fetcher=fetch){
 const r=await fetcher("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(params),signal:AbortSignal.timeout(12000)});
 if(!r.ok){let code;try{code=(await r.json()).error;}catch{}if(code==="invalid_grant")throw Error("GMAIL_REAUTH_REQUIRED");if(code==="invalid_client")throw Error("GMAIL_CLIENT_CREDENTIALS_REJECTED");throw Error("GOOGLE_TOKEN_EXCHANGE_FAILED");}return r.json();
}
async function start(env=process.env){
 if(!validAllowed(env))throw Error('GMAIL_ALLOWED_MAILBOX_NOT_CONFIGURED');
 const cfg=config(env),state=random(),verifier=random(),workspace=connectionWorkspace(env);
 await db(env).query("INSERT INTO vd_gmail_oauth_states(state_hash,workspace_id,code_verifier,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')",[hash(state),workspace,verifier]);
 const challenge=crypto.createHash("sha256").update(verifier).digest("base64url");
 const url=new URL("https://accounts.google.com/o/oauth2/v2/auth");
 for(const [k,v] of Object.entries({client_id:cfg.id,redirect_uri:cfg.redirect,response_type:"code",scope:SCOPES.join(" "),access_type:"offline",prompt:"consent",state,code_challenge:challenge,code_challenge_method:"S256"}))url.searchParams.set(k,v);
 return url.toString();
}
function validAllowed(env){return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(env.GMAIL_ALLOWED_MAILBOX||"");}
async function callback(query,env=process.env,fetcher=fetch){
 if(!validAllowed(env))throw Error("GMAIL_ALLOWED_MAILBOX_NOT_CONFIGURED");
 const cfg=config(env),state=String(query.state||""),code=String(query.code||"");
 if(!/^[A-Za-z0-9_-]{30,100}$/.test(state)||!code||code.length>3000)throw Error("INVALID_OAUTH_CALLBACK");
 const client=await db(env).connect();
 let verifier,workspace;
 try{
  await client.query("BEGIN");
  const s=await client.query("UPDATE vd_gmail_oauth_states SET used_at=now() WHERE state_hash=$1 AND used_at IS NULL AND expires_at>now() RETURNING workspace_id,code_verifier",[hash(state)]);
  if(!s.rowCount)throw Error("OAUTH_STATE_EXPIRED_OR_USED");
  ({workspace_id:workspace,code_verifier:verifier}=s.rows[0]);
  await client.query("COMMIT");
 }catch(e){await client.query("ROLLBACK");throw e;}finally{client.release();}
 const token=await googleToken({code,client_id:cfg.id,client_secret:cfg.secret,redirect_uri:cfg.redirect,grant_type:"authorization_code",code_verifier:verifier},cfg,fetcher);
 if(!token.refresh_token)throw Error("GOOGLE_REFRESH_TOKEN_MISSING");
 const profile=await fetcher("https://gmail.googleapis.com/gmail/v1/users/me/profile",{headers:{Authorization:"Bearer "+token.access_token},signal:AbortSignal.timeout(12000)});
 if(!profile.ok)throw Error("GMAIL_PROFILE_FAILED");
 const {emailAddress}=await profile.json();
 if(!emailAddress||!/^\S+@\S+\.\S+$/.test(emailAddress))throw Error("GMAIL_PROFILE_INVALID");
 if(emailAddress.toLowerCase()!==env.GMAIL_ALLOWED_MAILBOX.toLowerCase())throw Error("GMAIL_MAILBOX_NOT_ALLOWED");
 await db(env).query(`INSERT INTO vd_gmail_connections(workspace_id,mailbox,encrypted_refresh_token,scopes) VALUES($1,$2,$3,$4)
 ON CONFLICT(workspace_id,mailbox) DO UPDATE SET encrypted_refresh_token=EXCLUDED.encrypted_refresh_token,scopes=EXCLUDED.scopes,updated_at=now()`,[workspace,emailAddress.toLowerCase(),seal(token.refresh_token,cfg.key),SCOPES]);
 return {connected:true,mailbox:emailAddress};
}
async function access(mailbox,env=process.env,fetcher=fetch){
 if(!validAllowed(env)||mailbox.toLowerCase()!==env.GMAIL_ALLOWED_MAILBOX.toLowerCase())throw Error("MAILBOX_NOT_ALLOWED");
 const cfg=config(env),workspace=connectionWorkspace(env);
 const q=await db(env).query("SELECT encrypted_refresh_token FROM vd_gmail_connections WHERE workspace_id=$1 AND mailbox=$2",[workspace,mailbox.toLowerCase()]);
 if(!q.rowCount)throw Error("GMAIL_NOT_CONNECTED");
 const refresh_token=unseal(q.rows[0].encrypted_refresh_token,cfg.key);
 const token=await googleToken({refresh_token,client_id:cfg.id,client_secret:cfg.secret,grant_type:"refresh_token"},cfg,fetcher);
 if(!token.access_token)throw Error("GOOGLE_ACCESS_TOKEN_MISSING");
 return token.access_token;
}
async function gmailGet(path,token,fetcher=fetch){
 const r=await fetcher("https://gmail.googleapis.com/gmail/v1/users/me/"+path,{headers:{Authorization:"Bearer "+token},signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error("GMAIL_API_UNAVAILABLE");return r.json();
}
function decode(v){return Buffer.from(String(v||""),"base64url").toString("utf8");}
function extractBody(payload){
 if(payload?.mimeType==="text/plain"&&payload.body?.data)return decode(payload.body.data);
 for(const part of payload?.parts||[]){const b=extractBody(part);if(b)return b;}
 return "";
}
function headers(payload){const h={};for(const x of payload?.headers||[])h[String(x.name).toLowerCase()]=x.value;return h;}

function references(subject,body){
 const input=(subject+"\n"+body).slice(0,12000),refs={};
 const patterns=[
  ["purchaseOrder",/\b(?:PO|purchase[ -]?order)\s*(?:number|no\.?|#|ref(?:erence)?)?\s*[:#-]?\s*([A-Z0-9][A-Z0-9-]{3,35})\b/i],
  ["invoice",/\b(?:invoice|inv)\s*(?:number|no\.?|#|ref(?:erence)?)?\s*[:#-]?\s*([A-Z0-9][A-Z0-9-]{3,35})\b/i],
  ["debitRef",/\b(?:debit(?:\s+memo)?|claim)\s*(?:number|no\.?|#|ref(?:erence)?)?\s*[:#-]?\s*([A-Z0-9][A-Z0-9-]{3,35})\b/i],
  ["rma",/\bRMA\s*(?:number|no\.?|#)?\s*[:#-]?\s*([A-Z0-9][A-Z0-9-]{3,35})\b/i]
 ];
 // A reference must carry a digit, so a greeting such as "Vendor Debit team" never links two emails.
 for(const [key,pattern] of patterns){const m=[...input.matchAll(new RegExp(pattern.source,"gi"))].find(x=>/\d/.test(x[1]));if(m)refs[key]=m[1];}
 return refs;
}
async function status(env=process.env){
 const q=await db(env).query("SELECT mailbox,connected_at,updated_at FROM vd_gmail_connections WHERE workspace_id=$1 ORDER BY connected_at DESC LIMIT 10",[connectionWorkspace(env)]);
 return {connected:q.rows.length>0,mailboxes:q.rows,tokenValuesExposed:false};
}
async function checkConnection(env=process.env,fetcher=fetch){if(!validAllowed(env))throw Error('GMAIL_ALLOWED_MAILBOX_NOT_CONFIGURED');const token=await access(env.GMAIL_ALLOWED_MAILBOX,env,fetcher),profile=await gmailGet('profile',token,fetcher);if(profile.emailAddress?.toLowerCase()!==env.GMAIL_ALLOWED_MAILBOX.toLowerCase())throw Error('GMAIL_PROFILE_MISMATCH');return {readVerified:true,mailbox:env.GMAIL_ALLOWED_MAILBOX.toLowerCase(),outboundVerified:false};}
function mailRaw({to,subject,body,inReplyTo}){
 if(!/^\S+@\S+\.\S+$/.test(to)||/[\r\n]/.test(to)||to.length>254)throw Error("INVALID_RECIPIENT");
 if(!subject||subject.length>300||/[\r\n]/.test(subject)||!body||body.length>12000)throw Error("INVALID_OUTBOUND_CONTENT");
 if(inReplyTo&&!/^<[^<>\s\r\n]{1,250}>$/.test(inReplyTo))throw Error("INVALID_REPLY_REFERENCE");
 return Buffer.from("To: "+to+"\r\nSubject: "+subject+"\r\n"+(inReplyTo?"In-Reply-To: "+inReplyTo+"\r\nReferences: "+inReplyTo+"\r\n":"")+"Content-Type: text/plain; charset=utf-8\r\n\r\n"+body).toString("base64url");
}
async function withTransaction(pool,operation){
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const result=await operation(client);
  await client.query("COMMIT");
  return result;
 }catch(err){try{await client.query("ROLLBACK");}catch{}throw err;}
 finally{client.release();}
}
async function prepareReply({mailbox,recipient,subject,body,caseId,approvalId},env=process.env){
 if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(mailbox||"")||!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(recipient||""))throw Error("INVALID_MAILBOX");
 if(!validAllowed(env)||mailbox.toLowerCase()!==env.GMAIL_ALLOWED_MAILBOX.toLowerCase())throw Error("MAILBOX_NOT_ALLOWED");
 mailRaw({to:recipient,subject,body});
 if(!/^[A-Za-z0-9_-]{8,100}$/.test(approvalId||""))throw Error("INVALID_APPROVAL_ID");
 if(!/^[A-Za-z0-9_-]{2,200}$/.test(caseId||""))throw Error("INVALID_CASE_ID");
 const workspace=env.VD_WORKSPACE_ID||"demo";
 return withTransaction(db(env),async client=>{
  const found=await client.query("SELECT case_id FROM vd_cases WHERE workspace_id=$1 AND case_id=$2",[workspace,caseId]);
  if(!found.rowCount)throw Error("UNKNOWN_CASE");
  const q=await client.query("INSERT INTO vd_gmail_outbox(workspace_id,approval_id,mailbox,recipient,subject,body,case_id) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(workspace_id,approval_id) DO NOTHING RETURNING approval_id,status",[workspace,approvalId,mailbox.toLowerCase(),recipient,subject,body,caseId]);
  if(!q.rowCount)throw Error("DUPLICATE_APPROVAL_ID");
  await client.query("INSERT INTO vd_events(workspace_id,case_id,type,actor,event_key,payload) VALUES($1,$2,'GMAIL_REPLY_PREPARED','CORRESPONDENCE_AGENT',$3,$4::jsonb) ON CONFLICT(workspace_id,event_key) DO NOTHING",[workspace,caseId,workspace+":"+approvalId+":PREPARED",JSON.stringify({approvalId,recipient,subject,send:false})]);
  return {approvalId,status:"PENDING_APPROVAL",caseId,sent:false};
 });
}
async function approveReply({approvalId,reviewer,rationale},env=process.env){
 if(!/^[A-Za-z0-9_-]{8,100}$/.test(approvalId||"")||!/^.{2,100}$/.test(reviewer||"")||!/^.{8,1000}$/.test(rationale||""))throw Error("INVALID_APPROVAL");
 const workspace=env.VD_WORKSPACE_ID||"demo";
 return withTransaction(db(env),async client=>{
  const q=await client.query("UPDATE vd_gmail_outbox SET status='APPROVED',approved_by=$3,approval_rationale=$4,approved_at=now(),updated_at=now() WHERE workspace_id=$1 AND approval_id=$2 AND status='PENDING_APPROVAL' RETURNING approval_id,status,case_id",[workspace,approvalId,reviewer,rationale]);
  if(!q.rowCount)throw Error("APPROVAL_NOT_PENDING");
  await client.query("INSERT INTO vd_events(workspace_id,case_id,type,actor,event_key,payload) VALUES($1,$2,'GMAIL_REPLY_APPROVED',$3,$4,$5::jsonb) ON CONFLICT(workspace_id,event_key) DO NOTHING",[workspace,q.rows[0].case_id,reviewer,workspace+":"+approvalId+":APPROVED",JSON.stringify({approvalId,rationale:rationale.slice(0,400),send:false})]);
  return {approvalId,status:"APPROVED",caseId:q.rows[0].case_id,sent:false};
 });
}
function scopedReplyPayload(row,source,metadata,env){
 const h=headers(metadata.payload),sender=String(h.from||"").match(/<([^>]+)>/)?.[1]||String(h.from||"");
 const intake=require("./lifecycle-intake");
 if(!source?.thread_id||metadata.id!==source.message_id||metadata.threadId!==source.thread_id||!intake.authorized(sender,{},env)||sender.toLowerCase()!==row.recipient.toLowerCase())throw Error("LIFECYCLE_REPLY_SOURCE_NOT_AUTHORIZED");
 const subject=String(h.subject||"");if(!subject||/[\r\n]/.test(subject)||!h["message-id"])throw Error("LIFECYCLE_REPLY_METADATA_REQUIRED");
 return {threadId:source.thread_id,raw:mailRaw({to:row.recipient,subject:/^Re:/i.test(subject)?subject:"Re: "+subject,body:row.body,inReplyTo:h["message-id"]})};
}
async function sendApproved({approvalId,approvalRationale,approver,expectedMailbox},env=process.env,fetcher=fetch){
 if(env.GMAIL_OUTBOUND_ENABLED!=="true")throw Error("GMAIL_OUTBOUND_DISABLED");
 if(!/^[A-Za-z0-9_-]{8,100}$/.test(approvalId||"")||!approvalRationale||approvalRationale.length<8||approvalRationale.length>1000||!approver||approver.length>100)throw Error("APPROVAL_REQUIRED");
 const workspace=env.VD_WORKSPACE_ID||"demo";
 if(!expectedMailbox||!validAllowed(env)||expectedMailbox.toLowerCase()!==env.GMAIL_ALLOWED_MAILBOX.toLowerCase())throw Error("APPROVER_NOT_AUTHORIZED");
 const q=await db(env).query("UPDATE vd_gmail_outbox SET status='SENDING',updated_at=now() WHERE workspace_id=$1 AND approval_id=$2 AND mailbox=$3 AND status='APPROVED' AND approved_at IS NOT NULL RETURNING mailbox,recipient,subject,body,case_id,approved_by,approval_rationale",[workspace,approvalId,expectedMailbox.toLowerCase()]);
 if(!q.rowCount)throw Error("APPROVAL_NOT_PENDING");
 const row=q.rows[0];
 // Once SENDING is recorded, an uncertain network outcome must never be retried automatically.
 try{
  const token=await access(row.mailbox,env,fetcher);
  let payload={raw:mailRaw({to:row.recipient,subject:row.subject,body:row.body})};
  if(/^lc-[a-f0-9]{48}$/.test(approvalId)&&require("./lifecycle-intake").simple(env)){
   const found=await db(env).query("SELECT m.message_id,m.thread_id FROM vd_task_snapshots t JOIN vd_messages m ON m.workspace_id=t.workspace_id AND m.case_id=t.case_id AND m.message_id=t.state->\u0027lifecycle\u0027->\u0027sourceEmail\u0027->>\u0027messageId\u0027 WHERE t.workspace_id=$1 AND t.case_id=$2 AND m.source=\u0027GMAIL\u0027",[workspace,row.case_id]);
   const source=found.rows[0];if(!source)throw Error("LIFECYCLE_REPLY_SOURCE_REQUIRED");
   const metadata=await gmailGet("messages/"+encodeURIComponent(source.message_id)+"?format=metadata&metadataHeaders=Message-ID&metadataHeaders=Subject&metadataHeaders=From",token,fetcher);
   payload=scopedReplyPayload(row,source,metadata,env);
  }
  const response=await fetcher("https://gmail.googleapis.com/gmail/v1/users/me/messages/send",{method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(payload),signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error("GMAIL_SEND_FAILED");
  const data=await response.json();
  if(!data.id)throw Error("GMAIL_SEND_RESULT_INVALID");
  await db(env).query("UPDATE vd_gmail_outbox SET status='SENT',gmail_message_id=$3,updated_at=now() WHERE workspace_id=$1 AND approval_id=$2",[workspace,approvalId,data.id]);
  if(row.case_id){
   try{
    await db(env).query("INSERT INTO vd_events(workspace_id,case_id,type,actor,event_key,payload) VALUES($1,$2,'VENDOR_EMAIL_SENT',$3,$4,$5::jsonb) ON CONFLICT(workspace_id,event_key) DO NOTHING",[workspace,row.case_id,approver,workspace+":"+approvalId+":GMAIL_SENT",JSON.stringify({gmailMessageId:data.id,approvalId,reviewer:row.approved_by,approvalRationale:String(row.approval_rationale||"").slice(0,400),sendConfirmedBy:approver,financialPost:false})]);
   }catch{/* Mail has already been sent; do not allow automatic re-send because of journal failure. */}
  }
  return {approvalId,status:"SENT",gmailMessageId:data.id,approvedBy:approver};
 }catch{
  await db(env).query("UPDATE vd_gmail_outbox SET status='FAILED',updated_at=now() WHERE workspace_id=$1 AND approval_id=$2",[workspace,approvalId]);
  throw Error("SEND_OUTCOME_UNCERTAIN_NO_AUTO_RETRY");
 }
}


/** Gmail attachment bytes are transient; only source metadata and content hash enter the case journal. */
async function attachments(payload,messageId,token,fetcher=fetch){
 const parts=[];
 function visit(p){
  if(!p||parts.length>40)return;
  if(p.filename)parts.push(p);
  for(const child of p.parts||[])visit(child);
 }
 visit(payload);
 const metas=[],textFragments=[];
 // Documents go first, so signature logos never push the approval PDF out of the three that are read.
 const rank=p=>/\.(pdf|xlsx|csv)$/i.test(p.filename)?0:1;
 parts.sort((x,y)=>rank(x)-rank(y));
 for(const p of parts.slice(0,3)){
  const filename=String(p.filename||"").slice(0,160),size=Number(p.body?.size)||0;
  if(!Number.isSafeInteger(size)||size<0||size>1000000)continue;
  const id=hash(String(messageId)+":"+String(p.body?.attachmentId||filename)).slice(0,32);
  const supported=/\.(xlsx|csv)$/i.test(filename);
  let status=supported?"HASHED":"UNSUPPORTED",digest=null;
  if(supported){
   try{
    const data=p.body?.data||(await gmailGet("messages/"+encodeURIComponent(messageId)+"/attachments/"+encodeURIComponent(p.body?.attachmentId||""),token,fetcher)).data;
    if(!data||data.length>1400000)throw Error("ATTACHMENT_TOO_LARGE");
    const bytes=Buffer.from(data,"base64url");
    if(bytes.length>1000000)throw Error("ATTACHMENT_TOO_LARGE");
    digest=hash(bytes);status="HASHED";
    if(/\.csv$/i.test(filename))textFragments.push(bytes.toString("utf8").slice(0,5000));
    if(/\.xlsx$/i.test(filename)){
     try{
      const batch=await require("../../api/import-excel").parse(bytes.toString("base64"));
      textFragments.push((batch.documents||[]).map(d=>d.type+" "+d.ref).join("\n").slice(0,4000));
     }catch{/* Preserve hash/provenance; spreadsheet stays unverified and case remains on hold. */}
    }
   }catch{status="UNSUPPORTED";digest=null;}
  }
  metas.push({id,name:filename,mime:String(p.mimeType||"application/octet-stream").slice(0,100),size,hash:digest,status});
 }
 return {metadata:metas,referenceText:textFragments.join("\n").slice(0,8000),overLimit:parts.length>3};
}

async function sync(mailbox,{max=10,pageToken=""}={},env=process.env,fetcher=fetch){
 const token=await access(mailbox,env,fetcher);
 if(pageToken&&(typeof pageToken!=="string"||pageToken.length>2048||!/^[A-Za-z0-9_+=\/-]+$/.test(pageToken)))throw Error("INVALID_GMAIL_PAGE_TOKEN");
 const intake=require("./lifecycle-intake");const senderFilter=intake.simple(env)?intake.requester(env):null;
 const params=new URLSearchParams({maxResults:String(Math.min(Math.max(Number(max)||10,1),20)),q:"in:inbox"+(senderFilter?" from:"+senderFilter:"")});
 if(pageToken)params.set("pageToken",pageToken);
 const page=await gmailGet("messages?"+params,token,fetcher);
 const {PostgresCaseLedger}=require("./postgres-case-ledger");
 const store=new PostgresCaseLedger(db(env),{workspaceId:env.VD_WORKSPACE_ID||"demo"});
 const results=[];
 for(const entry of page.messages||[]){
  const m=await gmailGet("messages/"+encodeURIComponent(entry.id)+"?format=full",token,fetcher);
  const h=headers(m.payload),body=extractBody(m.payload);
  const from=String(h.from||"").match(/<([^>]+)>/)?.[1]||String(h.from||"unknown@vendor.invalid");
  // Declared vendor is an unverified candidate, never proof of trade identity.
  // Retain sender identity in case-event provenance; require evidence/HITL downstream.
  const match=body.match(/(?:^|\n)\s*(?:vendor|supplier)\s*:\s*([^\r\n]{2,120})/i);
  const declared=match?match[1].trim().replace(/[<>]/g,"").slice(0,120):"";
  const subject=String(h.subject||"Vendor correspondence").slice(0,300);
  let registryVendor=require("./lifecycle-gmail").registeredVendor(from,env,body+"\n"+subject);
  if(intake.simple(env)&&intake.authorized(from,{},env)&&m.threadId){
   const linked=await store.pool.query("SELECT DISTINCT c.case_id,c.vendor,t.state->\u0027lifecycle\u0027->>\u0027program\u0027 AS program FROM vd_cases c JOIN vd_messages m ON m.workspace_id=c.workspace_id AND m.case_id=c.case_id JOIN vd_task_snapshots t ON t.workspace_id=c.workspace_id AND t.case_id=c.case_id WHERE c.workspace_id=$1 AND m.source=\u0027GMAIL\u0027 AND m.thread_id=$2 AND t.state ? \u0027lifecycle\u0027 LIMIT 2",[store.workspace,m.threadId]);
   const explicitPrograms=require('./lifecycle-gmail').matchFixture(subject+'\n'+body).map(c=>c.program);
   if(linked.rows.length>1||(linked.rows.length===1&&((registryVendor&&registryVendor!==linked.rows[0].vendor)||explicitPrograms.some(p=>p!==linked.rows[0].program)))){results.push({messageId:m.id,status:"HUMAN_REVIEW",reason:"LIFECYCLE_THREAD_REFERENCE_CONFLICT",caseId:null});continue;}
   if(linked.rows.length===1)registryVendor=linked.rows[0].vendor;
  }
  const vendor=registryVendor||declared||from.slice(0,120);
  const vendorSource=registryVendor?"SCOPED_CONTACT_REGISTRY":declared?"UNVERIFIED_BODY_DECLARATION":"SENDER_ADDRESS";
  if(!body){results.push({messageId:m.id,status:"SKIPPED_NO_PLAIN_TEXT"});continue;}
  const evidence=await attachments(m.payload,m.id,token,fetcher);
  const refs=references(subject,body+"\n"+evidence.referenceText);
  const businessSignal=/\b(?:DEBIT|CLAIM|DISPUTE|SHORTAGE|INVOICE|PURCHASE ORDER|PRICING|PRICE PROTECTION|IMEI|SERIAL|RMA|VENDOR RETURN|RECONCILIATION|REBATE|PROMOTION|QUANTITY MISMATCH)\b/i.test(subject+" "+body+" "+evidence.referenceText);
  const programMail=env.VD_LIFECYCLE_ENABLED==="true"?require("./lifecycle-mail").read(subject,body):null;
  const lifecycleSignal=!!programMail&&(require("./lifecycle-gmail").matchFixture(subject+"\n"+body).length===1||!!programMail.fields.program||programMail.lines.length>0);
  if(!Object.keys(refs).length&&!businessSignal&&!lifecycleSignal){
   // A short vendor reply such as "Accepted, thanks" may contain no claim vocabulary,
   // yet belong to a previously indexed debit thread. Never discard that follow-up.
   const known=m.threadId?await store.pool.query(
    "SELECT 1 FROM vd_messages WHERE workspace_id=$1 AND source='GMAIL' AND thread_id=$2 LIMIT 1",
    [store.workspace,m.threadId]):{rows:[]};
   if(!known.rows.length){
    results.push({messageId:m.id,status:"UNRELATED_MESSAGE",reason:"NO_VENDOR_DEBIT_INDICATOR_OR_KNOWN_THREAD",caseId:null});
    continue;
   }
  }
  const raw={source:"GMAIL",messageId:m.id,vendor,subject,body:body.slice(0,40000),threadId:m.threadId,sentAt:new Date(Number(m.internalDate)||Date.now()).toISOString(),vendorSource,senderAddress:from.slice(0,254),refs,attachments:evidence.metadata};
  try{const result=await store.ingestMessage(raw);
   if(env.VD_LIFECYCLE_ENABLED==="true"){
    try{result.lifecycle=await require("./lifecycle-gmail").processMessage(store,{...result,body:raw.body,subject:raw.subject},env);}catch(e){console.warn("LIFECYCLE_HELD",result.caseId,e.code||"",String(e.message||"").slice(0,200));result.lifecycle={status:"PROCESSING_HELD",reason:/^(LIFECYCLE_|INVALID_EXTRACTION_)/.test(e.message||"")?e.message:"LIFECYCLE_PROCESSING_UNCONFIRMED"};}
   }
   results.push(result);
  }catch(error){
   // Safe diagnostics only: never return SQL, body, sender or credentials.
   const known=new Set(["CONFLICTING_MESSAGE_ID","INVALID_ATTACHMENT_METADATA","INVALID_MESSAGE","INVALID_REFERENCE","INVALID_VENDOR","INVALID_TASK_TRANSITION"]);
   const reason=known.has(error?.message)?error.message:error?.code==="23505"?"PERSISTENCE_UNIQUE_CONFLICT":error?.code==="23503"?"PERSISTENCE_REFERENCE_CONFLICT":error?.code==="23514"?"PERSISTENCE_CONSTRAINT_FAILED":"CASE_PERSISTENCE_NOT_CONFIRMED";
   results.push({messageId:m.id,status:"INGEST_FAILED",reason,caseId:null,retryable:reason==="CASE_PERSISTENCE_NOT_CONFIRMED"});
  }
 }
 return {processed:results.length,results,nextPageToken:page.nextPageToken||null,mailbox,mode:env.VD_LIFECYCLE_ENABLED==="true"?"INBOUND_WITH_LIFECYCLE":"INBOUND_ONLY",sent:results.filter(r=>r.lifecycle?.sentNow).length};
}

async function readPdf({mailbox,messageId,attachmentId},env=process.env,{fetcher=fetch,tokenProvider=access}={}){
 if(!validAllowed(env)||mailbox?.toLowerCase()!==env.GMAIL_ALLOWED_MAILBOX.toLowerCase())throw Error('MAILBOX_NOT_ALLOWED');
 if(typeof messageId!=='string'||!/^[-_a-zA-Z0-9]{1,250}$/.test(messageId)||typeof attachmentId!=='string'||!/^[-_a-zA-Z0-9]{1,250}$/.test(attachmentId))throw Error('INVALID_ATTACHMENT_REFERENCE');
 const token=await tokenProvider(mailbox,env,fetcher),message=await gmailGet('messages/'+encodeURIComponent(messageId)+'?format=full',token,fetcher);let part;const visit=p=>{if(p?.filename&&hash(messageId+':'+String(p.body?.attachmentId||p.filename)).slice(0,32)===attachmentId)part=p;for(const child of p?.parts||[])visit(child);};visit(message.payload);
 if(!part||part.mimeType!=='application/pdf'||!/\.pdf$/i.test(part.filename)||!(part.body?.size>0)||part.body.size>1000000)throw Error('LIFECYCLE_PDF_NOT_FOUND');
 const data=part.body.data||(await gmailGet('messages/'+encodeURIComponent(messageId)+'/attachments/'+encodeURIComponent(part.body.attachmentId),token,fetcher)).data;const bytes=Buffer.from(data||'','base64url');
 if(bytes.length>1000000||bytes.subarray(0,5).toString()!=='%PDF-')throw Error('LIFECYCLE_INVALID_PDF');return {name:part.filename.slice(0,160),mime:'application/pdf',data:bytes.toString('base64')};
}

async function listOutbox(mailbox,env=process.env){
 if(!validAllowed(env)||mailbox?.toLowerCase()!==env.GMAIL_ALLOWED_MAILBOX.toLowerCase())throw Error("MAILBOX_NOT_ALLOWED");
 const w=env.VD_WORKSPACE_ID||"demo";
 const q=await db(env).query("SELECT approval_id,recipient,subject,body,case_id,status,created_at,updated_at FROM vd_gmail_outbox WHERE workspace_id=$1 AND mailbox=$2 ORDER BY created_at DESC LIMIT 30",[w,mailbox.toLowerCase()]);
 return {drafts:q.rows,mailbox:mailbox.toLowerCase(),limited:30};
}

module.exports={scopedReplyPayload,checkConnection,connectionWorkspace,readPdf,SCOPES,config,seal,unseal,start,callback,access,sync,db,hash,references,status,prepareReply,sendApproved,mailRaw,validAllowed,attachments,listOutbox,approveReply,withTransaction};

