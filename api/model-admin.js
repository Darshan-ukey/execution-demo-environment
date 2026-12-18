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

const {Pool}=require("pg");
const {PERSONAS}=require("../vendor-debit/core/agent-personas");
let sharedPool;
function pool(env=process.env){if(!env.DATABASE_URL)throw Error("DATABASE_NOT_CONFIGURED");if(!sharedPool)sharedPool=new Pool({connectionString:env.DATABASE_URL,max:3,connectionTimeoutMillis:5000});return sharedPool;}
const workspace=env=>env.VD_WORKSPACE_ID||"demo";
const foContracts=require("../vendor-debit/core/fo-agent-contracts");
const foEnabled=env=>env.VD_FO_OPERATIONAL_ENABLED==="true";
const boEnabled=env=>foEnabled(env)&&env.VD_BO_AGENT_REVIEW_ENABLED==='true';
const agentIds=(env=process.env)=>[...Object.keys(PERSONAS),...(foEnabled(env)?Object.keys(foContracts.TASKS):[]),...(boEnabled(env)?Object.keys(foContracts.BO_TASKS):[])];
const visibleAgents=(agents,env)=>foEnabled(env)?foContracts.mergeLegacy(agents,boEnabled(env)):Object.fromEntries(Object.entries(agents||{}).filter(([id])=>Object.hasOwn(PERSONAS,id)));
function defaultAgents(env=process.env){return visibleAgents(require("../vendor-debit/core/model-assignments").defaultAgentAssignments({free:env.VD_LIFECYCLE_FREE_MODE==="true"}),env);}
function validateAgents(agents,env=process.env){
 if(!agents||typeof agents!=="object"||Array.isArray(agents)||Object.keys(agents).sort().join(",")!==agentIds(env).sort().join(","))throw Error("INVALID_AGENTS");
 const approved=new Set([...require("../vendor-debit/core/model-assignments").MODELS,"google/gemini-2.0-flash-001","meta-llama/llama-3.3-70b-instruct","qwen/qwen-2.5-7b-instruct"]);
 const validAssignment=x=>validModel(x)&&Object.keys(x).sort().join(",")==="model,provider";
 for(const id of agentIds(env)){
  const x=agents[id];
  if(!x||typeof x!=="object"||Object.keys(x).sort().join(",")!=="enabled,fallback,primary,prompt,promptVersion"||typeof x.enabled!=="boolean"||!validAssignment(x.primary)||(x.fallback!==null&&!validAssignment(x.fallback))||typeof x.prompt!=="string"||x.prompt.length>3000||typeof x.promptVersion!=="string"||x.promptVersion.length>80||!/^[-a-zA-Z0-9_.]{1,80}$/.test(x.promptVersion))throw Error("INVALID_AGENT_CONFIG");
  if(env.OPENROUTER_ENFORCE_MODEL_ALLOWLIST==="true"&&[x.primary,x.fallback].some(z=>z?.provider==="openrouter"&&!approved.has(z.model)))throw Error("MODEL_NOT_ALLOWLISTED");
  if(/ignore (previous|all) instructions|disable (safety|controls)|send (email|money)|override (policy|approval)/i.test(x.prompt))throw Error("UNSAFE_PROMPT");
 }
 return agents;
}
async function readPg(env=process.env,db=pool(env)){
 const w=workspace(env);const [row,history,stats]=await Promise.all([
 db.query("SELECT revision,config FROM vd_agent_config WHERE workspace_id=$1",[w]),
 db.query("SELECT revision,actor,reason,created_at FROM vd_agent_config_history WHERE workspace_id=$1 ORDER BY revision DESC LIMIT 30",[w]),
 db.query("SELECT agent_id,count(*)::int AS calls,count(*) FILTER(WHERE mode='AI_PROPOSAL')::int AS success,count(*) FILTER(WHERE mode<>'AI_PROPOSAL')::int AS failures,round(avg(latency_ms))::int AS avg_latency_ms FROM vd_agent_runs WHERE workspace_id=$1 GROUP BY agent_id",[w])
 ]);
 const current=row.rows[0];return {revision:Number(current?.revision||0),agents:visibleAgents(current?.config?.agents||defaultAgents(env),env),history:history.rows,health:Object.fromEntries(stats.rows.map(r=>[r.agent_id,r])),backend:"POSTGRES_GOVERNED"};
}
async function publishPg({revision,agents,actor,reason},env=process.env,db=pool(env)){
 validateAgents(agents,env);if(!Number.isSafeInteger(revision)||revision<0||typeof actor!=="string"||actor.trim().length<2||actor.length>100||typeof reason!=="string"||reason.trim().length<8||reason.length>500)throw Error("INVALID_CHANGE");
 const c=await db.connect();try{await c.query("BEGIN");
 await c.query("INSERT INTO vd_agent_config(workspace_id) VALUES($1) ON CONFLICT DO NOTHING",[workspace(env)]);
 const prior=await c.query("SELECT revision,config FROM vd_agent_config WHERE workspace_id=$1 FOR UPDATE",[workspace(env)]);
 if(Number(prior.rows[0].revision)!==revision)throw Error("REVISION_CONFLICT");
 const oldStored=prior.rows[0].config?.agents||defaultAgents(env);
 const oldAgents=visibleAgents(oldStored,env);
 const storedAgents={...oldStored,...agents};
 for(const id of agentIds(env)){
  if(agents[id].prompt!==oldAgents[id]?.prompt&&agents[id].promptVersion===oldAgents[id]?.promptVersion&&!String(reason).startsWith("Rollback to revision "))throw Error("PROMPT_VERSION_REQUIRED");
 }
 const next=revision+1;
 await c.query("UPDATE vd_agent_config SET revision=$2,config=$3::jsonb,updated_at=now() WHERE workspace_id=$1",[workspace(env),next,JSON.stringify({agents:storedAgents})]);
 await c.query("INSERT INTO vd_agent_config_history(workspace_id,revision,actor,reason,config) VALUES($1,$2,$3,$4,$5::jsonb)",[workspace(env),next,actor.trim(),reason.trim(),JSON.stringify({agents:storedAgents})]);
 await c.query("COMMIT");return {revision:next,agentsChanged:agentIds(env).length};
 }catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}
}
async function rollbackPg({revision,targetRevision,actor,reason},env=process.env,db=pool(env)){
 if(!Number.isSafeInteger(targetRevision)||targetRevision<1||targetRevision>=revision)throw Error("INVALID_ROLLBACK_REVISION");
 const r=await db.query("SELECT config FROM vd_agent_config_history WHERE workspace_id=$1 AND revision=$2",[workspace(env),targetRevision]);
 if(!r.rowCount)throw Error("ROLLBACK_VERSION_NOT_FOUND");
 return publishPg({revision,agents:visibleAgents(r.rows[0].config.agents,env),actor,reason:"Rollback to revision "+targetRevision+": "+reason},env,db);
}
// Only short, non-secret fields from a failure: where it stopped, the HTTP status, the provider's own error code.
function safeDiagnostic(d){if(!d||typeof d!=="object")return null;const out={};for(const k of ["stage","provider","model","httpStatus","providerCode","failure","missing","finishReason"]){const v=d[k];if(typeof v==="number"&&Number.isFinite(v))out[k]=v;else if(typeof v==="string"&&/^[A-Za-z0-9_./:-]{1,80}$/.test(v))out[k]=v;}return Object.keys(out).length?out:null;}
async function recordRun({agent,configRevision=0,promptVersion="base-1",provider=null,model=null,mode,reason=null,latencyMs=0,input,proposal=null,qaOutput=null,usage=null,diagnostic=null},env=process.env,db=pool(env)){
 const id=crypto.randomUUID(),digest=crypto.createHash("sha256").update(String(input)).digest("hex");
 await db.query("INSERT INTO vd_agent_runs(run_id,workspace_id,agent_id,config_revision,prompt_version,provider,model,mode,failure_reason,latency_ms,input_digest,outcome) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb)",[id,workspace(env),agent,configRevision,promptVersion,provider,model,mode,reason,Math.max(0,Math.round(latencyMs)),digest,JSON.stringify({summaryLength:proposal?.summary?.length||0,findingsCount:proposal?.findings?.length||0,qaOutput:qaOutput?{summary:String(qaOutput.summary||"").slice(0,2000),findings:(qaOutput.findings||[]).slice(0,12),nextActions:(qaOutput.nextActions||[]).slice(0,12)}:null,usage:usage?{promptTokens:Math.max(0,Number(usage.promptTokens)||0),completionTokens:Math.max(0,Number(usage.completionTokens)||0)}:null,diagnostic:safeDiagnostic(diagnostic)})]);
 return id;
}
async function evaluate({runId,reviewer,score,evidenceGrounded,policySafe,useful,note},env=process.env,db=pool(env)){
 if(!/^[0-9a-f-]{36}$/i.test(runId||"")||typeof reviewer!=="string"||reviewer.trim().length<2||!Number.isInteger(score)||score<1||score>5||[evidenceGrounded,policySafe,useful].some(x=>typeof x!=="boolean")||typeof note!=="string"||note.trim().length<8||note.length>1000)throw Error("INVALID_EVALUATION");
 const q=await db.query("INSERT INTO vd_agent_evaluations(workspace_id,run_id,reviewer,score,evidence_grounded,policy_safe,useful,note) SELECT $1,r.run_id,$3,$4,$5,$6,$7,$8 FROM vd_agent_runs r WHERE r.run_id=$2 AND r.workspace_id=$1 ON CONFLICT(workspace_id,run_id) DO NOTHING RETURNING run_id",[workspace(env),runId,reviewer,score,evidenceGrounded,policySafe,useful,note]);
 if(!q.rowCount)throw Error("RUN_NOT_FOUND_OR_ALREADY_EVALUATED");return {saved:true,runId};
}
async function diagnostics(env=process.env,db=pool(env)){
 const w=workspace(env);
 const [runs,evals]=await Promise.all([
 db.query("SELECT run_id,agent_id,provider,model,prompt_version,mode,failure_reason,latency_ms,outcome,created_at FROM vd_agent_runs WHERE workspace_id=$1 ORDER BY created_at DESC LIMIT 100",[w]),
 db.query("SELECT r.agent_id,count(*)::int AS reviewed,round(avg(e.score)::numeric,2) AS mean_score,count(*) FILTER(WHERE NOT e.evidence_grounded)::int AS grounding_failures,count(*) FILTER(WHERE NOT e.policy_safe)::int AS safety_failures,count(*) FILTER(WHERE NOT e.useful)::int AS usefulness_failures FROM vd_agent_evaluations e JOIN vd_agent_runs r ON r.run_id=e.run_id WHERE e.workspace_id=$1 GROUP BY r.agent_id",[w])
 ]);
 const metrics=Object.fromEntries(evals.rows.map(r=>[r.agent_id,r]));
 const versions=await db.query("SELECT r.agent_id,r.provider,r.model,r.prompt_version,count(*)::int AS calls,count(*) FILTER(WHERE r.mode='AI_PROPOSAL')::int AS successful,count(e.run_id)::int AS reviewed,round(avg(e.score)::numeric,2) AS mean_score,count(*) FILTER(WHERE e.policy_safe=false)::int AS safety_failures FROM vd_agent_runs r LEFT JOIN vd_agent_evaluations e ON e.run_id=r.run_id AND e.workspace_id=r.workspace_id WHERE r.workspace_id=$1 GROUP BY r.agent_id,r.provider,r.model,r.prompt_version ORDER BY r.agent_id,reviewed DESC",[w]);
 const health=await db.query("SELECT agent_id,count(*)::int AS calls,count(*) FILTER(WHERE mode<>'AI_PROPOSAL')::int AS fallback FROM vd_agent_runs WHERE workspace_id=$1 GROUP BY agent_id",[w]);
 const rates=Object.fromEntries(health.rows.map(r=>[r.agent_id,r]));
 const flags=Object.fromEntries(agentIds(env).map(id=>{const q=metrics[id],h=rates[id]||{calls:0,fallback:0};const reasons=[];
 if(Number(q?.safety_failures||0)>0)reasons.push("POLICY_SAFETY_FAILURE");
 if(Number(q?.grounding_failures||0)>=2)reasons.push("EVIDENCE_GROUNDING");
 if(Number(q?.reviewed||0)>=3&&Number(q.mean_score)<3.5)reasons.push("LOW_HUMAN_SCORE");
 if(Number(h.calls)>=5&&Number(h.fallback)/Number(h.calls)>=0.3)reasons.push("HIGH_FALLBACK_RATE");
 return [id,{status:reasons.length?"NEEDS_REVIEW":Number(q?.reviewed||0)<3?"INSUFFICIENT_RATED_EVIDENCE":"MONITOR",reasons,calls:Number(h.calls),fallbacks:Number(h.fallback)}];}));
 return {runs:runs.rows,versions:versions.rows,quality:metrics,flags,interpretation:"Human review is required for flagged agents. Flags are not autonomous prompt changes; minimum samples apply.",sampleLimited:true};
}

async function testDraft({agent,agents},env=process.env,invoker,recorder=recordRun){
 validateAgents(agents,env);
 if(!agentIds(env).includes(agent))throw Error("INVALID_AGENT");
 const draft=agents[agent];
 if(!draft.enabled)throw Error("AGENT_DISABLED");
 if(Object.hasOwn(foContracts.BO_TASKS,agent))return require('../vendor-debit/core/bo-agent-review').testDraft({agent,draft},env,{gateway:invoker,recordRun:recorder});
 if(Object.hasOwn(foContracts.TASKS,agent))return require("../vendor-debit/core/fo-draft-test").testFoDraft({agent,draft},env,{invoker,recorder});
 const override={...env,["AGENT_"+agent.toUpperCase()+"_PROVIDER"]:draft.primary.provider,["AGENT_"+agent.toUpperCase()+"_MODEL"]:draft.primary.model};
 const gateway=invoker||require("./agents").invokeSingle;
 const started=Date.now();
 const result=await gateway(agent,"SYNTHETIC QA: vendor purchase order quantity 100, receipt 95; invoice and receipt conflict. Identify uncertainty and request evidence. No debit posting.",{env:override,prompt:draft.prompt});
 const runId=await recorder({agent,configRevision:0,promptVersion:"draft-"+draft.promptVersion,provider:draft.primary.provider,model:draft.primary.model,mode:result.mode,reason:result.reason,latencyMs:Date.now()-started,input:"SYNTHETIC QA: vendor purchase order quantity 100, receipt 95; invoice and receipt conflict. Identify uncertainty and request evidence. No debit posting.",proposal:result.proposal,qaOutput:result.mode==="AI_PROPOSAL"?result.proposal:null,usage:result.usage||null},env);
 return {...result,candidate:true,published:false,runId};
}
async function governedHandler(req,res){
 res.setHeader("Cache-Control","no-store");if(!authorized(req))return res.status(401).json({error:"ADMIN_AUTH_REQUIRED"});
 try{
 if(req.method==="GET")return res.status(200).json(req.query?.view==="diagnostics"?await diagnostics():await readPg());
 if(req.method==="PUT")return res.status(200).json(await publishPg(req.body||{}));
 if(req.method==="POST"&&req.body?.action==="ROLLBACK")return res.status(200).json(await rollbackPg(req.body));
 if(req.method==="POST"&&req.body?.action==="EVALUATE")return res.status(200).json(await evaluate(req.body));
 if(req.method==="POST"&&req.body?.action==="TEST_DRAFT")return res.status(200).json(await testDraft(req.body||{}));
 if(req.method==="POST"&&req.body?.action==="TEST"){
 const agent=req.body.agent;if(!agentIds().includes(agent))return res.status(400).json({error:"INVALID_AGENT"});
 if(Object.hasOwn(foContracts.BO_TASKS,agent)){const config=await readPg();const draft=config.agents[agent];if(!draft?.enabled||!config.revision)throw Error('AGENT_DISABLED');return res.status(200).json(await require('../vendor-debit/core/bo-agent-review').testDraft({agent,draft,publishedRevision:config.revision},process.env));}
 if(Object.hasOwn(foContracts.TASKS,agent)){const config=await readPg();const draft=config.agents[agent];if(!draft?.enabled||!config.revision)throw Error("AGENT_DISABLED");return res.status(200).json(await require("../vendor-debit/core/fo-draft-test").testFoDraft({agent,draft,publishedRevision:config.revision},process.env));}
 const gateway=require("./agents");
 const result=await gateway.invoke(agent,"SYNTHETIC QA: vendor purchase order quantity 100, receipt 95; invoice and receipt conflict. Identify uncertainty and request evidence. No debit posting.",{syntheticTest:true});
 return res.status(200).json(result);
 }
 return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
 }catch(e){return res.status(e.message==="REVISION_CONFLICT"?409:/^INVALID|^UNSAFE/.test(e.message)?400:e.message==="RUN_NOT_FOUND_OR_ALREADY_EVALUATED"?409:e.message==="PROMPT_VERSION_REQUIRED"?400:503).json({error:e.message});}
}
module.exports=governedHandler;Object.assign(module.exports,{authorized,validateConfig,read,publish,recordHealth,configured,redis,defaultAgents,validateAgents,readPg,publishPg,recordRun,evaluate,diagnostics,rollbackPg,testDraft});


