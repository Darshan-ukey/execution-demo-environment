"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {getPersona,manifest}=require("../core/agent-personas");
const {normalize,fromJSON}=require("../core/transaction-intake");
const {evaluateTrigger}=require("../core/debit-triggers");
const {resolveRule}=require("../core/domain-rules");
function doc(type,ref,fields={}){return {type,ref,fields};}
function batch(type="SHORTAGE"){
 const docs=[doc("PO","po-100",{quantity:100,unitPriceMinor:10000}),doc("INVOICE","inv-100",{quantity:100,unitPriceMinor:10000}),doc("RECEIPT","gr-100",{quantity:95})];
 if(type==="PRICE_VARIANCE")docs[1].fields.unitPriceMinor=11200;
 if(type==="RETURN"){docs.splice(2,1);docs.push(doc("RETURN","ret-100",{quantity:4}));}
 if(type==="IMEI_DISPUTE"){docs.push(doc("RETURN","ret-100",{quantity:2}));docs.push(doc("IMEI","imei-100",{vendorIMEI:"DIFF",returnIMEI:"ORIGINAL",deviceIMEI:"ORIGINAL"}));}
 return {caseId:"VD-100",country:type==="RETURN"?"FR":type==="IMEI_DISPUTE"?"DE":"SG",vendor:type==="RETURN"?"Vendor Gamma":type==="IMEI_DISPUTE"?"Vendor Beta":"Vendor Alpha",claimType:type,agreement:type==="RETURN"?"C-3":type==="IMEI_DISPUTE"?"B-2":"A-1",date:"2026-11-19",documents:docs};
}
test("thirteen distinct operation-specific agent personas and prohibited side effects",()=>{
 const p=manifest();assert.equal(p.length,13);assert.equal(new Set(p.map(a=>a.name)).size,13);for(const x of p){assert.ok(x.name.endsWith("Agent"));assert.ok(x.deliverable.length);assert.ok(x.forbidden.length);assert.equal(getPersona(x.id).name,x.name);}assert.throws(()=>getPersona("settlement"),/UNKNOWN_AGENT/);
});
test("structured shortage intake keeps provenance and calculates minor-unit debit",()=>{
 const d=normalize(batch());assert.equal(d.status,"READY");assert.equal(d.trigger.amountMinor,50000);assert.equal(d.sources.length,3);assert.equal(d.sources[0].ref,"po-100");assert.equal(d.case.received,95);assert.equal(d.structuredRecordsOnly,true);
});
test("synthetic JSON intake uses the same contract",()=>assert.equal(fromJSON(JSON.stringify(batch())).trigger.amountMinor,50000));
test("incomplete intake becomes HOLD rather than inventing documents",()=>{const d=batch();d.documents.pop();const r=normalize(d);assert.equal(r.status,"HOLD");assert.deepEqual(r.missing,["RECEIPT"]);});
test("reject duplicate or forged source references",()=>{const d=batch();d.documents[1].ref="po-100";assert.throws(()=>normalize(d),/DUPLICATE_SOURCE_REF/);});
test("reject duplicate document types",()=>{const d=batch();d.documents.push(doc("PO","dup",{quantity:99,unitPriceMinor:10000}));assert.throws(()=>normalize(d),/DUPLICATE_OR_UNKNOWN_DOCUMENT_TYPE/);});
test("reject malformed JSON and oversized input",()=>{assert.throws(()=>fromJSON("{"),/INVALID_JSON_INTAKE/);assert.throws(()=>fromJSON(" ".repeat(30001)),/INVALID_JSON_INTAKE/);});
test("price variance derives claim from invoice-PO delta and synthetic vendor rule",()=>{const d=normalize(batch("PRICE_VARIANCE"));assert.equal(d.status,"READY");assert.equal(d.trigger.amountMinor,120000);assert.equal(resolveRule(d.case).rule.id,"SG-ALPHA-PRICE-1");});
test("return credit derives claim from quantity and requires return source",()=>{const d=normalize(batch("RETURN"));assert.equal(d.trigger.amountMinor,40000);assert.equal(resolveRule(d.case).rule.id,"FR-GAMMA-RETURN-1");assert.ok(d.case.evidence.includes("RETURN"));});
test("IMEI discrepancy supplied as source values, not a monetary policy from AI",()=>{const d=normalize(batch("IMEI_DISPUTE"));assert.equal(d.status,"READY");assert.equal(d.case.identifiers.vendorIMEI,"DIFF");assert.equal(d.trigger.amountMinor,50000);assert.equal(resolveRule(d.case).rule.id,"DE-BETA-1");});
test("no positive debit is never issued",()=>{const c={type:"SHORTAGE",ordered:100,received:100,unitPriceMinor:100};assert.equal(evaluateTrigger(c).status,"HOLD");});
test("receipt greater than invoice is a hold",()=>assert.equal(evaluateTrigger({type:"SHORTAGE",ordered:50,received:51,unitPriceMinor:100}).reason,"RECEIPT_EXCEEDS_INVOICE"));
test("negative prices, excess return and arithmetic overflow are blocked",()=>{
 assert.throws(()=>evaluateTrigger({type:"RETURN",ordered:100,received:100,unitPriceMinor:-1,returnQuantity:1}),/INVALID_UNIT_PRICE/);
 assert.equal(evaluateTrigger({type:"RETURN",ordered:10,received:10,unitPriceMinor:100,returnQuantity:11}).status,"HOLD");
 assert.throws(()=>evaluateTrigger({type:"RETURN",ordered:10000000,received:0,unitPriceMinor:Number.MAX_SAFE_INTEGER,returnQuantity:10000000}),/AMOUNT_OVERFLOW/);
});
test("invoice above PO quantity is flagged for hold in workflow",()=>{const b=batch();b.documents[1].fields.quantity=110;assert.ok(normalize(b).inconsistencies.includes("INVOICE_EXCEEDS_PO"));});
module.exports={batch,doc};
