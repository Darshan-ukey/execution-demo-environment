"use strict";
// Confirm an already extracted, cited value only. Never edit source facts, infer missing
// data, waive commercial failures, or take model confidence as commercial authority.
function confirmFact(extracted,field,actor,reason){
 if(!extracted||typeof field!=="string"||!field||field.length>160||typeof actor!=="string"||!actor.trim()||typeof reason!=="string"||reason.trim().length<8||reason.length>600)throw Error("INVALID_FO_FIELD_REVIEW");
 const copy=structuredClone(extracted),issues=copy.issues||[];
 if(issues.filter(i=>i.code==="LOW_CONFIDENCE"&&i.field===field).length!==1)throw Error("FO_FIELD_NOT_LOW_CONFIDENCE");
 const candidates=[];
 if(Object.hasOwn(copy.fields||{},field))candidates.push(copy.fields[field]);
 for(const line of copy.lines||[]){
  const id=line.fields?.line_id?.value;
  for(const [k,v] of [...Object.entries(line.fields||{}),...Object.entries(line.sourceValues||{})])if(id+":"+k===field)candidates.push(v);
 }
 if(candidates.length!==1)throw Error("FO_FIELD_REVIEW_AMBIGUOUS");
 const fact=candidates[0],e=fact.evidence;
 if(fact.status!=="REVIEW"||!e||e.sourceId!==copy.sourceId||e.sha256!==copy.sha256||typeof e.quote!=="string"||!e.quote.trim()||!Number.isFinite(fact.confidence)||!Number.isInteger(e.start)||!Number.isInteger(e.end)||e.end-e.start!==e.quote.length)throw Error("FO_FIELD_EVIDENCE_REQUIRED");
 const review={field,actor,reason:reason.trim(),value:fact.value,sourceId:e.sourceId,sha256:e.sha256,page:e.page,start:e.start,end:e.end,at:new Date().toISOString(),originalConfidence:fact.confidence};
 fact.status="HUMAN_CONFIRMED";fact.review=review;
 copy.issues=issues.filter(i=>!(i.code==="LOW_CONFIDENCE"&&i.field===field));
 copy.ready=copy.issues.length===0;
 return {extracted:copy,review};
}
function verifyReviewedSource(extracted,source){
 if(!extracted||extracted.sourceId!==source.id||extracted.sha256!==source.sha256)throw Error("FO_REVIEW_SOURCE_CHANGED");
 // Review is bound to the re-read original content, not only attachment metadata.
 const all=[...Object.values(extracted.fields||{}),...(extracted.lines||[]).flatMap(l=>[...Object.values(l.fields||{}),...Object.values(l.sourceValues||{})])];
 for(const fact of all){
  const e=fact.evidence,pg=source.pages.find(p=>p.page===e?.page);
  if(!e||e.sourceId!==source.id||e.sha256!==source.sha256||!pg||typeof e.quote!=="string"||pg.text.slice(e.start,e.end)!==e.quote)throw Error("FO_REVIEW_EVIDENCE_CHANGED");
 }
 return extracted;
}
module.exports={confirmFact,verifyReviewedSource};
