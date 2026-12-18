"use strict";
// Reads LIFECYCLE_AI_PROVIDER the way people tend to type it in a hosting dashboard:
// quotes, capitals, spaces, "google", a Gemini model name or the whole NAME=value line all work.
// Returns null when unset, {provider,model} when understood, and {invalid:true} otherwise.
function clean(raw){
 let v=String(raw==null?"":raw).trim();
 v=v.replace(/^LIFECYCLE_AI_PROVIDER\s*=\s*/i,"").trim();
 for(let i=0;i<3&&/^(["'`]).*\1$/s.test(v);i++)v=v.slice(1,-1).trim();
 return v.toLowerCase();
}
function providerSetting(env=process.env){
 const v=clean(env.LIFECYCLE_AI_PROVIDER);
 if(!v)return null;
 const words=v.replace(/[\s_-]+/g,"");
 if(words.includes("openrouter"))return {provider:"openrouter",model:env.OPENROUTER_MODEL||"openai/gpt-4o-mini"};
 if(words.includes("gemini")||words.includes("google")){
  const named=v.replace(/^models\//,"").match(/^gemini-[a-z0-9.-]+$/);
  return {provider:"gemini",model:named?named[0]:(env.GEMINI_MODEL||"gemini-2.5-flash")};
 }
 return {invalid:true};
}
// Gemini thinking: ask for the lowest level each model accepts, so short JSON answers come back fast
// and thinking does not use up the answer's token room. Gemini 2.5 takes thinkingBudget; Gemini 3 and later take thinkingLevel.
function geminiThinking(model){
 const m=String(model||"").toLowerCase().replace(/^models\//,"");
 const v=m.match(/^gemini-(\d+)(?:\.(\d+))?/);if(!v)return null;
 const major=Number(v[1]),minor=Number(v[2]||0);
 if(major<2||(major===2&&minor<5))return null;
 if(major===2)return m.includes("pro")?{thinkingBudget:128}:{thinkingBudget:0};
 if(m.includes("flash-lite"))return {thinkingLevel:"minimal"};
 // Pro models and Flash 3.7 or later reject "minimal"; "low" is their lowest level.
 if(m.includes("pro")||major>3||minor>=7)return {thinkingLevel:"low"};
 return {thinkingLevel:"minimal"};
}
// Posts a Gemini generateContent request with the lowest thinking level. If Gemini rejects that
// setting (HTTP 400), it sends the same request once more without it, so an unknown model still answers.
async function postGemini(fetchImpl,url,{model,headers,request,signal}){
 const thinking=geminiThinking(model);
 const send=r=>fetchImpl(url,{method:"POST",headers,body:JSON.stringify(r),signal});
 const plain=()=>{const {responseSchema,...rest}=request.generationConfig||{};return {...request,generationConfig:rest};};
 // A model that rejects the answer schema (HTTP 400) is asked once more without it; the app still checks the answer's shape.
 const fallback=async()=>{const r=await send(request);return r.status===400&&request.generationConfig?.responseSchema?send(plain()):r;};
 if(!thinking)return fallback();
 const first=await send({...request,generationConfig:{...request.generationConfig,thinkingConfig:thinking}});
 if(first.status!==400)return first;
 return fallback();
}
// Vercel stops these functions at 60 s; 45 s for the AI leaves time to save the result.
const GEMINI_TIMEOUT_MS=45000;
// The email reader keeps 35 s: one mail sync can read more than one email inside the same 60 s.
const GEMINI_READ_TIMEOUT_MS=35000;
// An agent step's whole call, busy retries included, ends within 20 s, so a person stepping through a case never waits for minutes:
// when Gemini is overloaded (HTTP 503) or slow, the step goes to its fallback instead of waiting out the full 45 s.
const GEMINI_AGENT_TIMEOUT_MS=20000;
module.exports={providerSetting,clean,geminiThinking,postGemini,GEMINI_TIMEOUT_MS,GEMINI_READ_TIMEOUT_MS,GEMINI_AGENT_TIMEOUT_MS};
