"use strict";
/* Synthetic-only queue routing: explicit precedence and audit-friendly overrides. */
const POLICIES=[
 {id:"ROUTE-DE-BETA",country:"DE",vendor:"Vendor Beta",mode:"VENDOR",owner:"EMEA Vendor Specialist",queue:"EMEA / Vendor Beta"},
 {id:"ROUTE-FR",country:"FR",vendor:null,mode:"COUNTRY",owner:"France Debit Analyst",queue:"EMEA / France"},
 {id:"ROUTE-SG-DELTA",country:"SG",vendor:"Vendor Delta",mode:"VENDOR",owner:"APAC Delta Specialist",queue:"APAC / Vendor Delta"},
 {id:"ROUTE-SG",country:"SG",vendor:null,mode:"COUNTRY",owner:"Singapore Debit Analyst",queue:"APAC / Singapore"},
 {id:"ROUTE-GB",country:"GB",vendor:null,mode:"COUNTRY",owner:"UK Debit Analyst",queue:"EMEA / UK"}
];
function route(c,policies=POLICIES){const matches=policies.filter(p=>p.country===c.country&&(p.vendor===null||p.vendor===c.vendor));const specific=matches.filter(p=>p.vendor!==null);const chosen=specific.length?specific:matches;if(chosen.length!==1)return {status:"HOLD",reason:chosen.length?"CONFLICTING_ASSIGNMENT":"MISSING_ASSIGNMENT",matched:chosen.map(x=>x.id)};const p=chosen[0];return {status:"ASSIGNED",policyId:p.id,mode:p.mode,owner:p.owner,queue:p.queue,source:"SYNTHETIC",precedence:p.vendor?"VENDOR_EXACT_OVER_COUNTRY":"COUNTRY_FALLBACK"};}
function override(current,owner,queue,rationale,actor){if(current.status!=="ASSIGNED")throw Error("Cannot override unresolved routing");if(!String(owner||"").trim()||!String(queue||"").trim()||!String(rationale||"").trim())throw Error("Owner, queue and rationale required");if(!String(actor||"").startsWith("Synthetic Supervisor"))throw Error("Supervisor required");return {...current,owner,queue,override:{actor,rationale,previousOwner:current.owner,previousQueue:current.queue},source:"SYNTHETIC"};}
module.exports={POLICIES,route,override};
