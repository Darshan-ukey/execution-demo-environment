"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {prepareIndexedMessage}=require("../core/fo-preparation-bridge");
const {defaults}=require("../core/fo-agent-contracts");
function sample(){
 const config={revision:2,agents:defaults()};
 for(const id of ["fo_completeness","fo_extraction","fo_classification","fo_validation"])config.agents[id].enabled=true;
 const header={vendor_name:"Example Vendor",country:"UK",programme_id:"P",commercial_id:"B",request_id:"RQ",approval_ref:"A",approval_revision:1,reseller_id:"R",currency:"GBP",valid_from:"2026-12-01",valid_to:"2027-01-31",order_id:"ORDER"};
 const fields=Object.fromEntries(Object.entries(header).map(([k,value])=>[k,{value}]));
 const lines=[{fields:Object.fromEntries(Object.entries({line_id:"L1",vpn:"VPN1",quantity:2,base:10000,funding:1000,currency:"GBP"}).map(([k,value])=>[k,{value}])),sourceValues:{}}];
 const extracted={ready:true,fields,lines,issues:[],receipts:[{runId:"INJECTED-TEST-ONLY"}]};
 const evidence={authorizedSender:true,documentContentRead:true,messageId:"M",email:{id:"M",sha256:"a".repeat(64)},document:{id:"PDF",sha256:"b".repeat(64)}};
 const policy={revision:1,status:"APPROVED_DEMO",route:"SO_COP_SUBMIT",entry_queue:"SO_COP",config:{fictional_config:true,activation_scope:"ISOLATED_ADAPTER_TEST_ONLY",eu_rule:"BLANK"}};
 const line={line_id:"L1",mapping_id:"MAP",vpn:"VPN1",sku:"SKU1",quantity:2,currency:"GBP",base_minor:10000,funding_minor:1000,mapping:{active:true,sku:"SKU1",vendor_id:"V",country_code:"GB",valid_from:"2026-12-01",valid_to:"2027-01-31"},price_candidates:[{base_minor:10000}]};
 const context={asOf:"2026-12-18",vendor:{name:"Example Vendor",vendor_id:"V"},country:{country_code:"GB",source_aliases:["UK"]},programme:{programme_id:"P",vendor_id:"V",country_code:"GB",currency:"GBP",active:true},policy,request:{request_id:"RQ",programme_id:"P",commercial_id:"B",reseller_id:"R",order_id:"ORDER",end_user_id:null,state:"PENDING_VALIDATION",queue:"SO_COP",current_revision:1,commercial_revision:1},request_revision:{eu_number:null},commercial:{commercial_id:"B",current_revision:1},commercial_revision:{consumed_quantity:0,reserved_quantity:0},authorization:{approval_ref:"A",revision:1,programme_id:"P",commercial_id:"B",reseller_id:"R",currency:"GBP",valid_from:"2026-12-01",valid_to:"2027-01-31",status:"APPROVED"},reseller:{active:true},entitlements:[{programme_id:"P",reseller_id:"R"}],documents:[{revision:1,sha256:"b".repeat(64)}],sales_order:{order_id:"ORDER",commercial_id:"B",commercial_revision:1,reseller_id:"R"},authorization_lines:[line],order_lines:[line],request_lines:[line],promotions:[]};
 let lookups=0,extractions=0;
 const deps={env:{},readConfig:async()=>config,loadEvidence:async()=>evidence,extract:async()=>{extractions++;return extracted;},loadContext:async(_db,ref)=>{lookups++;assert.equal(ref.requestRef,"RQ");assert.equal(ref.approvalRef,"A");return context;}};
 return {args:{workspace:"W",caseId:"CASE",messageId:"M",asOf:"2026-12-18",mode:"ISOLATED_TEST"},deps,context,extracted,evidence,counts:()=>({lookups,extractions})};
}
test("preparation uses independent route, returns typed checks, and performs no write",async()=>{
 const c=sample();const r=await prepareIndexedMessage({query:async()=>{throw Error("UNEXPECTED_DB_WRITE");}},c.args,c.deps);
 assert.equal(r.status,"READY_FOR_EXISTING_EXECUTION_GATE");assert.equal(r.validation.control.fundingMinor,2000);assert.equal(r.trace.length,4);assert.deepEqual(c.counts(),{lookups:1,extractions:2});
});
test("missing PDF holds before model or lookup",async()=>{const c=sample();c.deps.loadEvidence=async()=>{throw Error("FO_APPROVAL_DOCUMENT_MISSING");};const r=await prepareIndexedMessage({},c.args,c.deps);assert.equal(r.code,"FO_APPROVAL_DOCUMENT_MISSING");assert.deepEqual(c.counts(),{lookups:0,extractions:0});});
test("low-confidence extraction holds before lookup",async()=>{const c=sample();c.extracted.ready=false;c.extracted.issues=[{code:"LOW_CONFIDENCE"}];const r=await prepareIndexedMessage({},c.args,c.deps);assert.equal(r.code,"FO_EXTRACTION_REVIEW_REQUIRED");assert.equal(c.counts().lookups,0);});
test("different approval attachment hash holds",async()=>{const c=sample();c.evidence.document.sha256="c".repeat(64);const r=await prepareIndexedMessage({},c.args,c.deps);assert.equal(r.code,"FO_APPROVAL_DOCUMENT_REFERENCE_MISMATCH");});
test("test-only configuration cannot enter ordinary demo path",async()=>{const c=sample();const r=await prepareIndexedMessage({}, {...c.args,mode:"DEMO"},c.deps);assert.equal(r.code,"DEMO_RUNTIME_NOT_ACTIVATED");});

const {confirmFact,verifyReviewedSource}=require("../core/fo-human-review");
function grounded(extracted,id,sha256,lowField=null){
 const x=structuredClone(extracted);x.sourceId=id;x.sha256=sha256;
 const rows=[];let offset=0;
 const add=(key,f)=>{
  const quote=key+" "+f.value;
  f.confidence=key===lowField?.toString()?0.6:0.99;
  f.status=key===lowField?"REVIEW":"EXTRACTED";
  f.evidence={sourceId:id,sha256,page:1,start:offset,end:offset+quote.length,quote};
  rows.push(quote);offset+=quote.length+1;
 };
 for(const [k,v] of Object.entries(x.fields))add(k,v);
 for(const l of x.lines)for(const [k,v] of Object.entries(l.fields))add(l.fields.line_id.value+":"+k,v);
 x.issues=lowField?[{code:"LOW_CONFIDENCE",field:lowField}]:[];x.ready=!lowField;
 return {extracted:x,source:{id,sha256,pages:[{page:1,text:rows.join("\n")}]}};
}
test("X03 field confirmation is limited to exact cited value and preserves other issues",()=>{
 const c=sample(),x=grounded(c.extracted,"M","a".repeat(64),"reseller_id");
 x.extracted.issues.push({code:"MISSING_SOURCE_FIELD",field:"valid_to"});
 const r=confirmFact(x.extracted,"reseller_id","Reviewer","Compared unchanged value to email");
 assert.equal(r.extracted.fields.reseller_id.status,"HUMAN_CONFIRMED");
 assert.equal(r.extracted.fields.reseller_id.value,"R");assert.equal(r.extracted.fields.reseller_id.confidence,0.6);
 assert.equal(r.extracted.ready,false);assert.equal(x.extracted.fields.reseller_id.status,"REVIEW");
 assert.throws(()=>confirmFact(r.extracted,"valid_to","Reviewer","Attempt to waive missing value"),/NOT_LOW_CONFIDENCE/);
 assert.throws(()=>verifyReviewedSource(r.extracted,{...x.source,sha256:"c".repeat(64)}),/SOURCE_CHANGED/);
 assert.throws(()=>verifyReviewedSource(r.extracted,{...x.source,pages:[{page:1,text:"Different source text"}]}),/EVIDENCE_CHANGED/);
});
test("X03 source confirmation reuses exact reread evidence, no model rerun, commercial mismatches still hold",async()=>{
 const c=sample(),e=grounded(c.extracted,"M","a".repeat(64),"reseller_id"),d=grounded(c.extracted,"PDF","b".repeat(64));
 const r=confirmFact(e.extracted,"reseller_id","Reviewer","Compared unchanged value to email");
 c.evidence.email=e.source;c.evidence.document=d.source;
 c.deps.reviewedExtraction={email:r.extracted,document:d.extracted,configRevision:2,sourceKind:"email",review:r.review};
 let out=await prepareIndexedMessage({},c.args,c.deps);
 assert.equal(out.status,"READY_FOR_EXISTING_EXECUTION_GATE");assert.equal(c.counts().extractions,0);
 assert(out.trace.some(t=>t.status==="HUMAN_CONFIRMED"));
 c.context.authorization.reseller_id="OTHER";
 out=await prepareIndexedMessage({},c.args,c.deps);
 assert.equal(out.status,"HELD");assert.equal(out.validation.ready,false);assert.equal(c.counts().extractions,0);
 c.deps.reviewedExtraction.configRevision=1;
 out=await prepareIndexedMessage({},c.args,c.deps);assert.equal(out.code,"FO_REVIEW_CONFIG_CHANGED_REEXTRACT");
});

test("T18 unique latest registered approval document is required; stale and tied evidence hold",async()=>{
 const c=sample();c.context.documents=[{document_id:"OLD",revision:1,sha256:"a".repeat(64)},{document_id:"CURRENT",revision:2,sha256:"b".repeat(64)}];
 let r=await prepareIndexedMessage({},c.args,c.deps);assert.equal(r.status,"READY_FOR_EXISTING_EXECUTION_GATE");
 c.evidence.document.sha256="a".repeat(64);r=await prepareIndexedMessage({},c.args,c.deps);assert.equal(r.code,"FO_APPROVAL_DOCUMENT_REFERENCE_MISMATCH");
 c.evidence.document.sha256="b".repeat(64);c.context.documents.push({document_id:"CONFLICT",revision:2,sha256:"c".repeat(64)});
 r=await prepareIndexedMessage({},c.args,c.deps);assert.equal(r.code,"FO_APPROVAL_DOCUMENT_REFERENCE_MISMATCH");
});
