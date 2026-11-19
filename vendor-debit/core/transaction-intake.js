"use strict";
/** Validated JSON source-record intake, not OCR/PDF extraction or live ERP ingestion. */
const {evaluateTrigger}=require("./debit-triggers");
const TYPES=new Set(["PO","INVOICE","RECEIPT","RETURN","IMEI","VENDOR_CONFIRMATION"]);
function qty(x,name){if(!Number.isSafeInteger(x)||x<0||x>10000000)throw Error("INVALID_"+name);return x;}
function minor(x,name){if(!Number.isSafeInteger(x)||x<0)throw Error("INVALID_"+name);return x;}
function validText(v,name,max=120){if(typeof v!=="string"||!v.trim()||v.length>max)throw Error("INVALID_"+name);return v.trim();}
function normalize(batch){
 if(!batch||typeof batch!=="object"||Array.isArray(batch))throw Error("INVALID_INTAKE");
 const id=validText(batch.caseId,"CASE_ID",48);if(!/^[A-Za-z0-9_-]+$/.test(id))throw Error("INVALID_CASE_ID");
 const type=validText(batch.claimType,"CLAIM_TYPE",32),country=validText(batch.country,"COUNTRY",2),vendor=validText(batch.vendor,"VENDOR",120);
 if(!/^[A-Z]{2}$/.test(country)||!["SHORTAGE","PRICE_VARIANCE","RETURN","IMEI_DISPUTE"].includes(type))throw Error("INVALID_CLAIM_CONTEXT");
 const date=validText(batch.date,"DATE",10);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date+"T00:00:00Z")))throw Error("INVALID_DATE");
 const docs=batch.documents;if(!Array.isArray(docs)||docs.length>12)throw Error("INVALID_DOCUMENTS");
 const byType=new Map(),refs=new Set();
 for(const doc of docs){
  if(!doc||!TYPES.has(doc.type)||byType.has(doc.type))throw Error("DUPLICATE_OR_UNKNOWN_DOCUMENT_TYPE");
  const ref=validText(doc.ref,"SOURCE_REF",120);if(refs.has(ref))throw Error("DUPLICATE_SOURCE_REF");
  if(!doc.fields||typeof doc.fields!=="object"||Array.isArray(doc.fields))throw Error("INVALID_DOCUMENT_FIELDS");
  byType.set(doc.type,{type:doc.type,ref,fields:structuredClone(doc.fields)});refs.add(ref);
 }
 const missing=["PO","INVOICE"].filter(t=>!byType.has(t));
 if(!byType.has("RECEIPT")&&type!=="RETURN")missing.push("RECEIPT");
 if(type==="RETURN"&&!byType.has("RETURN"))missing.push("RETURN");
 if(missing.length)return {status:"HOLD",reason:"MISSING_CORE_DOCUMENT",missing,caseId:id,sources:docs.map(d=>({type:d.type,ref:d.ref})),synthetic:true};
 const po=byType.get("PO").fields,invoice=byType.get("INVOICE").fields,receipt=byType.get("RECEIPT")?.fields;
 const ordered=qty(po.quantity,"PO_QUANTITY"),invoicedQuantity=qty(invoice.quantity,"INVOICE_QUANTITY"),received=receipt?qty(receipt.quantity,"RECEIPT_QUANTITY"):ordered;
 const agreedUnitPriceMinor=minor(po.unitPriceMinor,"PO_PRICE"),invoiceUnitPriceMinor=minor(invoice.unitPriceMinor,"INVOICE_PRICE");
 const rd=byType.get("RETURN")?.fields,identifier=byType.get("IMEI")?.fields||rd?.identifiers;
 const identifiers=identifier?{vendorIMEI:identifier.vendorIMEI,returnIMEI:identifier.returnIMEI,deviceIMEI:identifier.deviceIMEI}:undefined;
 const record={id,country,vendor,type,agreement:batch.agreement||null,date,ordered,received,invoicedQuantity,unitPriceMinor:agreedUnitPriceMinor,agreedUnitPriceMinor,invoiceUnitPriceMinor,returnQuantity:rd?qty(rd.quantity,"RETURN_QUANTITY"):undefined,evidence:[...byType.keys()],identifiers,baselineMinutes:qty(batch.baselineMinutes??40,"BASELINE_MINUTES"),currency:batch.currency||"USD"};
 if(!/^[A-Z]{3}$/.test(record.currency))throw Error("INVALID_CURRENCY");
 const trigger=evaluateTrigger(record);
 const inconsistencies=[];
 if(invoicedQuantity>ordered)inconsistencies.push("INVOICE_EXCEEDS_PO");
 if(receipt&&received>invoicedQuantity)inconsistencies.push("RECEIPT_EXCEEDS_INVOICE");
 if(type==="IMEI_DISPUTE"&&!identifiers)inconsistencies.push("IMEI_IDENTIFIERS_MISSING");
 const sources=[...byType.values()].map(doc=>({type:doc.type,ref:doc.ref,synthetic:true}));
 record.sourceRefs=sources.map(doc=>doc.ref);
 return {status:trigger.status==="IDENTIFIED"?"READY":"HOLD",reason:trigger.status==="HOLD"?trigger.reason:null,caseId:id,case:record,trigger,sources,inconsistencies,synthetic:true,structuredRecordsOnly:true};
}
function fromJSON(text){if(typeof text!=="string"||text.length>30000)throw Error("INVALID_JSON_INTAKE");let data;try{data=JSON.parse(text)}catch{throw Error("INVALID_JSON_INTAKE");}return normalize(data);}
module.exports={normalize,fromJSON};
