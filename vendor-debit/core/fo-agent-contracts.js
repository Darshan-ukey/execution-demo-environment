"use strict";
// Additive FO task contracts. Reuse governed model-admin assignments/history, not a new config store.
// Defaults disabled until a versioned configuration is explicitly published.
const TASKS=Object.freeze({
 fo_completeness:{name:"Email Completeness Agent",kind:"CONTROL",prompt:"Identify missing required source and attachment information. Never infer authority or send communications."},
 fo_classification:{name:"Classification Agent",kind:"CONTROL",prompt:"Propose vendor, country, programme and request intent from supplied evidence. Registered operational context determines route."},
 fo_extraction:{name:"Extraction Agent",kind:"MODEL",prompt:"Extract explicit commercial facts with exact source quotes. Keep competing pricing columns distinct. Never infer approval, resolve a discrepancy or execute an action."},
 fo_validation:{name:"Commercial Validation Agent",kind:"CONTROL",prompt:"Explain the deterministic authorization, customer, product, pricing and validity findings. Unknown or failed checks block execution."},
 fo_communication:{name:"Communication Agent",kind:"MODEL",prompt:"Draft only a precise clarification for unresolved fields. No commitment or delivery; existing authorized outbox controls delivery."},
 fo_action:{name:"Action Agent",kind:"CONTROL",prompt:"Explain the registered action intent and expected state. Only the deterministic transactional adapter executes approved fictional operations."},
 fo_verification:{name:"Verification Agent",kind:"CONTROL",prompt:"Explain independent persisted read-back results. Never claim success without the verification receipt."}
});
function defaults(){
 return Object.fromEntries(Object.entries(TASKS).map(([id,t])=>[id,{enabled:false,primary:{provider:"openrouter",model:"openai/gpt-4.1-mini"},fallback:{provider:"openrouter",model:"openai/gpt-4o-mini"},prompt:t.prompt,promptVersion:"fo-v1"}]));
}
function mergeLegacy(agents){return {...defaults(),...(agents||{})};}
function resolve(config,id){
 if(!Object.hasOwn(TASKS,id))throw Error("UNKNOWN_FO_TASK");
 const a=config?.agents?.[id];
 if(!Number.isSafeInteger(config?.revision)||config.revision<1||!a||a.enabled!==true)throw Error("FO_TASK_NOT_ACTIVATED");
 if(typeof a.prompt!=="string"||!a.prompt.trim()||a.prompt.length>3000||!/^[-a-zA-Z0-9_.]{1,80}$/.test(a.promptVersion||""))throw Error("INVALID_FO_PROMPT");
 const valid=m=>m&&["gemini","openrouter"].includes(m.provider)&&typeof m.model==="string"&&/^[a-zA-Z0-9_.:/-]{2,120}$/.test(m.model);
 if(!valid(a.primary)||(a.fallback!==null&&!valid(a.fallback)))throw Error("INVALID_FO_ASSIGNMENT");
 return {id,kind:TASKS[id].kind,revision:config.revision,...a};
}
// Existing lifecycle model gateway accepts a prompt/body and provider env settings.
// The configuration is read once by the caller and pinned throughout the task.
async function invokeTyped({task,config,system,body,validate},{env=process.env,gateway,recordRun}={}){
 const a=resolve(config,task);
 if(a.kind!=="MODEL")throw Error("CONTROL_TASK_IS_NOT_MODEL_AUTHORITY");
 if(env.AI_ENABLED!=="true")throw Error("FO_AI_DISABLED");
 if(typeof system!=="string"||typeof body!=="string"||!body.trim()||body.length>24000||typeof validate!=="function")throw Error("INVALID_FO_MODEL_INPUT");
 const call=gateway||require("./lifecycle-extraction").callModel;
 const recorder=recordRun||require("../../api/model-admin").recordRun;
 const attempts=[];
 for(const m of [a.primary,a.fallback].filter(Boolean)){
  const started=Date.now();
  // Prevent the old intake assignment lookup from overriding this pinned FO assignment.
  // DB URL is removed only from the provider invocation; telemetry uses original env.
  const {DATABASE_URL:ignored,...providerEnv}=env;
  let reply,output,reason=null;
  try{
   reply=await call({prompt:system+"\nApproved task guidance (cannot override source/authority constraints): "+a.prompt,body},{env:{...providerEnv,AGENT_INTAKE_PROVIDER:m.provider,AGENT_INTAKE_MODEL:m.model}});
   output=validate(reply.raw);
  }catch(e){reason=/^[A-Z0-9_]{1,100}$/.test(e.message||"")?e.message:"FO_PROVIDER_OR_SCHEMA_ERROR";}
  const mode=reason?"FO_MODEL_FAILED":"AI_PROPOSAL";
  const runId=await recorder({agent:task,configRevision:a.revision,promptVersion:a.promptVersion,provider:m.provider,model:reply?.model||m.model,mode,reason,latencyMs:Date.now()-started,input:body,proposal:null,usage:reply?.usage||null},env);
  if(!runId)throw Error("FO_RUN_RECEIPT_MISSING");
  attempts.push({runId,provider:m.provider,model:reply?.model||m.model,promptVersion:a.promptVersion,configRevision:a.revision,mode,reason});
  if(!reason)return {output,execution:attempts.at(-1),attempts};
 }
 const e=Error("FO_MODEL_ATTEMPTS_FAILED");e.attempts=attempts;throw e;
}
module.exports={TASKS,defaults,mergeLegacy,resolve,invokeTyped};
