"use strict";
/** Pure, side-effect-free policy for human-authorized, MOCK-ONLY posting. */
const crypto=require("node:crypto");
function tokenEquals(candidate,secret){
 if(typeof candidate!=="string"||typeof secret!=="string"||!secret||!candidate)return false;
 const a=Buffer.from(candidate),b=Buffer.from(secret);
 return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
function postingPacket(caseId,replayRevision,snapshot){
 if(!/^[A-Za-z0-9_-]{2,200}$/.test(String(caseId||"")))throw Error("INVALID_CASE_ID");
 if(!Number.isSafeInteger(replayRevision)||replayRevision<1)throw Error("INVALID_POSTING_REVISION");
 if(!snapshot||typeof snapshot!=="object"||snapshot.synthetic!==true||!snapshot.apPacket||snapshot.states?.ap!=="HANDED_OVER")throw Error("POSTING_PACKAGE_NOT_PREPARED");
 const m=snapshot.money,p=snapshot.apPacket;
 if(!m||!Number.isSafeInteger(m.claimMinor)||m.claimMinor<=0||!Number.isSafeInteger(m.acceptedMinor)||m.acceptedMinor<0||!Number.isSafeInteger(m.openMinor)||m.openMinor<0||m.acceptedMinor+m.openMinor!==m.claimMinor)throw Error("POSTING_MONEY_RECONCILIATION_FAILED");
 if(m.acceptedMinor===0||p.synthetic!==true||p.postingStatus!=="NOT_POSTED")throw Error("POSTING_PACKET_NOT_ELIGIBLE");
 if(!/^[A-Z]{3}$/.test(String(m.currency||""))||m.currency!==p.currency||p.caseId!==caseId||p.claimMinor!==m.claimMinor)throw Error("POSTING_PACKET_IDENTITY_MISMATCH");
 const details={caseId,replayRevision,currency:m.currency,claimMinor:m.claimMinor,acceptedMinor:m.acceptedMinor,openMinor:m.openMinor,agreement:snapshot.apPacket.agreement||null,ruleId:snapshot.apPacket.ruleId||null,postingTarget:"SYNTHETIC_MOCK_ERP_ONLY",sourceEventCount:Array.isArray(p.events)?p.events.length:0};
 return {...details,digest:crypto.createHash("sha256").update(JSON.stringify(details)).digest("hex")};
}
function approvalReason(value){const s=String(value||"").trim();if(s.length<12||s.length>500)throw Error("POSTING_REVIEW_REASON_REQUIRED");return s;}
module.exports={postingPacket,approvalReason,tokenEquals};
