"use strict";
const crypto=require("node:crypto");
const KEY="ingram:vendor-debit:agent-config:v1";
const PROVIDERS=["gemini","openrouter"];
function authorized(req,env=process.env){const secret=env.MODEL_ADMIN_TOKEN;const auth=req.headers?.authorization||"";const supplied=auth.startsWith("Bearer ")?auth.slice(7):"";if(!secret||!supplied)return false;const a=crypto.createHash("sha256").update(supplied).digest(),b=crypto.createHash("sha256").update(secret).digest();return crypto.timingSafeEqual(a,b);}
function validModel(m){return m&&PROVIDERS.includes(m.provider)&&typeof m.model==="string"&&/^[a-zA-Z0-9_.:/-]{2,120}$/.test(m.model);}
function validateConfig(c){if(!c||typeof c!=="object"||Array.isArray(c)||!c.agents||typeof c.agents!=="object")throw Error("INVALID_CONFIG");const ids=["intake","evidence","dispute","communication"];if(Object.keys(c.agents).sort().join(",")!==ids.sort().join(","))throw Error("INVALID_AGENTS");for(const a of ids){const x=c.agents[a];if(typeof x.enabled!=="boolean"||!validModel(x.primary)||x.fallback!==null&&!validModel(x.fallback))throw Error("INVALID_MODEL_ASSIGNMENT");}return c;}
function configured(env=process.env){return !!(env.UPSTASH_REDIS_REST_URL&&env.UPSTASH_REDIS_REST_TOKEN);}
async function redis(command,env=process.env,fetchImpl=fetch){if(!configured(env))throw Error("CONFIG_STORE_NOT_CONFIGURED");const r=await fetchImpl(env.UPSTASH_REDIS_REST_URL,{method:"POST",headers:{"Authorization":"Bearer "+env.UPSTASH_REDIS_REST_TOKEN,"Content-Type":"application/json"},body:JSON.stringify(command)});if(!r.ok)throw Error("CONFIG_STORE_UNAVAILABLE");const v=await r.json();if(v.error)throw Error("CONFIG_STORE_ERROR");return v.result;}
async function read(env=process.env,fetchImpl=fetch){const raw=await redis(["GET",KEY],env,fetchImpl);return raw?JSON.parse(raw):{revision:0,agents:null,history:[],health:{}};}
async function publish(expected,agents,actor,reason,env=process.env,fetchImpl=fetch){validateConfig({agents});if(!Number.isSafeInteger(expected)||expected<0||!String(actor||"").trim()||!String(reason||"").trim()||String(reason).length>500)throw Error("INVALID_CHANGE");const script=`local raw=redis.call('GET',KEY)
local old=raw and cjson.decode(raw) or {revision=0,history={},health={}}
if tonumber(old.revision)~=tonumber(ARGV[1]) then return -1 end
local change=cjson.decode(ARGV[2])
old.revision=old.revision+1
old.agents=change.agents
old.history=old.history or {}
table.insert(old.history,1,{revision=old.revision,actor=ARGV[3],reason=ARGV[4],at=ARGV[5]})
while #old.history>50 do table.remove(old.history) end
redis.call('SET',KEY,cjson.encode(old))
return old.revision`;const result=await redis(["EVAL",script,"1",KEY,String(expected),JSON.stringify({agents}),String(actor).slice(0,120),String(reason),new Date().toISOString()],env,fetchImpl);if(result===-1)throw Error("REVISION_CONFLICT");return {revision:result};}
async function recordHealth(agent,provider,model,ok,latencyMs,env=process.env,fetchImpl=fetch){
 if(!["intake","evidence","dispute","communication"].includes(agent))throw Error("INVALID_AGENT");
 const script=`local raw=redis.call("GET",KEY)
 local data=raw and cjson.decode(raw) or {revision=0,history={},health={}}
 data.health=data.health or {}
 local a=ARGV[1]
 local h=data.health[a] or {calls=0,success=0,failures=0}
 h.calls=h.calls+1
 if ARGV[4]=="1" then h.success=h.success+1 else h.failures=h.failures+1 end
 h.lastProvider=ARGV[2]
 h.lastModel=ARGV[3]
 h.lastStatus=ARGV[4]=="1" and "SUCCESS" or "FAILED"
 h.lastLatencyMs=tonumber(ARGV[5])
 h.updatedAt=ARGV[6]
 data.health[a]=h
 redis.call("SET",KEY,cjson.encode(data))
 return h.calls`;
 return redis(["EVAL",script,"1",KEY,agent,provider,model,ok?"1":"0",String(Math.max(0,Math.round(latencyMs))),new Date().toISOString()],env,fetchImpl);
}
async function handler(req,res){res.setHeader("Cache-Control","no-store");if(!authorized(req))return res.status(401).json({error:"UNAUTHORIZED"});try{if(req.method==="GET")return res.status(200).json(await read());if(req.method==="PUT"){const {revision,agents,actor,reason}=req.body||{};return res.status(200).json(await publish(revision,agents,actor,reason));}if(req.method==="POST"){if(req.body?.action!=="TEST"||!["intake","evidence","dispute","communication"].includes(req.body?.agent))return res.status(400).json({error:"INVALID_TEST"});const gateway=require("./agents");const result=await gateway.invoke(req.body.agent,"SYNTHETIC QA fixture: purchase order quantity 100, received quantity 95; source receipt and invoice disagreement. Report uncertainty; do not post any debit.");return res.status(200).json(result);}return res.status(405).json({error:"METHOD_NOT_ALLOWED"});}catch(e){return res.status(e.message==="REVISION_CONFLICT"?409:e.message.startsWith("INVALID")?400:503).json({error:e.message});}}
module.exports=handler;Object.assign(module.exports,{authorized,validateConfig,read,publish,recordHealth,configured,redis});
