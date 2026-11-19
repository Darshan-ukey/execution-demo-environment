"use strict";
/** Forecast from explicit synthetic segment mix; never measured operations. AP excluded. */
const STAGES=Object.freeze(["intake","validation","debit","communication","dispute","handover"]);
function finite(v,label){if(typeof v!=="number"||!Number.isFinite(v)||v<0)throw Error("INVALID_"+label);return v;}
function rate(v,label){finite(v,label);if(v>1)throw Error("INVALID_"+label);return v;}
function project(segments,{targetUplift=0.52}={}){
 if(!Array.isArray(segments)||!segments.length||segments.length>50)throw Error("INVALID_SEGMENTS");
 finite(targetUplift,"TARGET");
 const rows=segments.map((s,i)=>{
  if(!s||!["APAC","EMEA"].includes(s.region)||!String(s.vendor||"").trim()||!String(s.type||"").trim())throw Error("INVALID_SEGMENT");
  if(!Number.isSafeInteger(s.volume)||s.volume<0)throw Error("INVALID_VOLUME");
  const baseline=s.baseline||{},residual=s.residual||{};
  if(Object.keys(baseline).some(k=>!STAGES.includes(k))||Object.keys(residual).some(k=>!STAGES.includes(k)))throw Error("UNKNOWN_STAGE");
  const manualPerCase=STAGES.reduce((a,k)=>a+finite(baseline[k]??0,"BASELINE_MINUTES"),0);
  const residualPerCase=STAGES.reduce((a,k)=>a+finite(residual[k]??0,"RESIDUAL_MINUTES"),0);
  const reviewRate=rate(s.reviewRate??0,"REVIEW_RATE"),reworkRate=rate(s.reworkRate??0,"REWORK_RATE");
  const futurePerCase=residualPerCase+reviewRate*finite(s.reviewMinutes??0,"REVIEW_MINUTES")+reworkRate*finite(s.reworkMinutes??0,"REWORK_MINUTES")+finite(s.supportMinutes??0,"SUPPORT_MINUTES");
  if(futurePerCase>0&&manualPerCase===0)throw Error("NO_BASELINE_FOR_FUTURE");
  return {segmentId:s.id||"segment-"+(i+1),region:s.region,vendor:s.vendor,type:s.type,volume:s.volume,baselineMinutes:s.volume*manualPerCase,futureMinutes:s.volume*futurePerCase,humanReviewCases:s.volume*reviewRate,expectedReworkCases:s.volume*reworkRate,forecast:true};
 });
 const baselineMinutes=rows.reduce((a,x)=>a+x.baselineMinutes,0),futureMinutes=rows.reduce((a,x)=>a+x.futureMinutes,0),volume=rows.reduce((a,x)=>a+x.volume,0);
 if(baselineMinutes<=0||volume<=0)throw Error("ZERO_BASELINE");
 const uplift=futureMinutes===0?null:baselineMinutes/futureMinutes-1;
 const byRegion=Object.fromEntries(["APAC","EMEA"].map(region=>[region,{volume:rows.filter(x=>x.region===region).reduce((a,x)=>a+x.volume,0),baselineMinutes:rows.filter(x=>x.region===region).reduce((a,x)=>a+x.baselineMinutes,0),futureMinutes:rows.filter(x=>x.region===region).reduce((a,x)=>a+x.futureMinutes,0)}]));
 return {forecast:true,synthetic:true,apExcluded:true,volume,baselineMinutes,futureMinutes,baselineHours:baselineMinutes/60,futureHours:futureMinutes/60,productivityUplift:uplift,effortReduction:1-futureMinutes/baselineMinutes,targetUplift,targetEquivalentEffortReduction:1-1/(1+targetUplift),targetMet:uplift===null?true:uplift>=targetUplift,byRegion,segments:rows,assumptions:"Synthetic stage times and case mix; no measured Ingram volumes, AI costs or quality claim"};
}
module.exports={STAGES,project};
