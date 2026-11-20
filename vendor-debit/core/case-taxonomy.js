"use strict";
/** Product case-family catalog; not an assertion that every family has a fully automated engine route. */
const FAMILIES=Object.freeze([
{id:"SHORTAGE",label:"Shortage / quantity discrepancy",route:"TRADE_RECONCILIATION",evidence:["PO","INVOICE","RECEIPT"],implementation:"DETERMINISTIC_ENGINE"},
{id:"PRICE_VARIANCE",label:"Price discrepancy",route:"PRICE_AGREEMENT",evidence:["PO","INVOICE","PRICE_AGREEMENT"],implementation:"DETERMINISTIC_ENGINE"},
{id:"IMEI_DISPUTE",label:"Serial / IMEI discrepancy",route:"DEVICE_EVIDENCE",evidence:["PO","INVOICE","RECEIPT","IMEI"],implementation:"DETERMINISTIC_ENGINE"},
{id:"RETURN",label:"Return / credit claim",route:"RMA_VALIDATION",evidence:["PO","INVOICE","RETURN"],implementation:"DETERMINISTIC_ENGINE"},
{id:"COMMERCIAL_ALLOWANCE",label:"Commercial allowance / price protection",route:"PROGRAM_ELIGIBILITY",evidence:["AGREEMENT","PROGRAM","ELIGIBILITY"],implementation:"CASE_TAXONOMY_ONLY"},
{id:"VENDOR_DISPUTE",label:"Vendor dispute",route:"DISPUTE_SUBPROCESS",evidence:["VENDOR_RESPONSE","ORIGINAL_CLAIM","SUPPORTING_EVIDENCE"],implementation:"CANONICAL_CASE_SUBPROCESS"},
{id:"UNAPPLIED_CREDIT",label:"Unapplied or unresolved credit",route:"DOWNSTREAM_HANDOFF",evidence:["CREDIT_NOTE","CLAIM_REFERENCE"],implementation:"DOWNSTREAM_HANDOFF_ONLY"}
]);
function getFamily(id){const x=FAMILIES.find(f=>f.id===id);if(!x)throw Error("UNKNOWN_CASE_FAMILY");return structuredClone(x);}
function catalog(){return FAMILIES.map(f=>structuredClone(f));}
module.exports={FAMILIES,getFamily,catalog};
