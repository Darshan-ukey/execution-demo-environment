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
module.exports={providerSetting,clean};
