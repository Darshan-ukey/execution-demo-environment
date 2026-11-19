"use strict";
/** Synthetic rule resolution. No claim of actual Ingram/OEM policy. */
const RULES=[
{id:"SG-ALPHA-1",country:"SG",vendor:"Vendor Alpha",type:"SHORTAGE",agreement:"A-1",from:"2026-01-01",to:"2026-12-31",threshold:2000,queue:"APAC Country Desk",evidence:["PO","INVOICE","RECEIPT"]},
{id:"DE-BETA-1",country:"DE",vendor:"Vendor Beta",type:"IMEI_DISPUTE",agreement:"B-2",from:"2026-01-01",to:"2026-12-31",threshold:2000,queue:"EMEA Vendor Desk",evidence:["PO","INVOICE","RECEIPT","RETURN","IMEI"]},
{id:"FR-GAMMA-1",country:"FR",vendor:"Vendor Gamma",type:"SHORTAGE",agreement:"C-3",from:"2026-01-01",to:"2026-12-31",threshold:2000,queue:"EMEA Country Desk",evidence:["PO","INVOICE","RECEIPT"]},
{id:"SG-DELTA-1",country:"SG",vendor:"Vendor Delta",type:"SHORTAGE",agreement:"D-4",from:"2026-01-01",to:"2026-12-31",threshold:500,queue:"APAC Vendor Desk",evidence:["PO","INVOICE","RECEIPT","VENDOR_CONFIRMATION"]}
,{id:"SG-ALPHA-PRICE-1",country:"SG",vendor:"Vendor Alpha",type:"PRICE_VARIANCE",agreement:"A-1",from:"2026-01-01",to:"2026-12-31",threshold:900,queue:"APAC Country Desk",evidence:["PO","INVOICE","RECEIPT"]}
,{id:"FR-GAMMA-RETURN-1",country:"FR",vendor:"Vendor Gamma",type:"RETURN",agreement:"C-3",from:"2026-01-01",to:"2026-12-31",threshold:1500,queue:"EMEA Country Desk",evidence:["PO","INVOICE","RETURN"]}
];
function resolveRule(c,entries=RULES){
 if(!c||!c.agreement)return {status:"HOLD",reason:"MISSING_AGREEMENT",matches:[]};
 const date=c.date||"2026-11-19";
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date+"T00:00:00Z")))return {status:"HOLD",reason:"INVALID_DATE",matches:[]};
 const matches=entries.filter(r=>r.country===c.country&&r.vendor===c.vendor&&r.type===c.type&&r.agreement===c.agreement&&r.from<=date&&r.to>=date);
 if(matches.length===0)return {status:"HOLD",reason:"NO_APPLICABLE_RULE",matches:[]};
 if(matches.length>1)return {status:"HOLD",reason:"CONFLICTING_RULES",matches:matches.map(r=>r.id)};
 const rule=matches[0];return {status:"RESOLVED",rule:{...rule,evidence:[...rule.evidence]},matches:[rule.id]};
}
function assessEvidence(rule,refs){const available=new Set(refs||[]);const missing=rule.evidence.filter(x=>!available.has(x));return {missing,complete:missing.length===0}}
function compareIdentifiers(source){const refs=["vendorIMEI","returnIMEI","deviceIMEI"];const missing=refs.filter(k=>!source||!source[k]);if(missing.length)return {status:"PENDING_EVIDENCE",missing,discrepancies:[]};const discrepancies=refs.filter(k=>source[k]!==source.deviceIMEI);return {status:discrepancies.length?"MISMATCH":"MATCH",missing:[],discrepancies:discrepancies.map(k=>({field:k,expected:source.deviceIMEI,actual:source[k]}))}}
module.exports={RULES,resolveRule,assessEvidence,compareIdentifiers};
