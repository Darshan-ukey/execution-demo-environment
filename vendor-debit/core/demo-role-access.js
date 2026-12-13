"use strict";
/** Optional enforced demo role credentials. This is NOT SSO or per-person identity. */
const crypto=require("node:crypto");
const ROLES=["operator","specialist","supervisor","manager","admin"];
const ENV_NAMES={operator:"VD_ROLE_OPERATOR_TOKEN",specialist:"VD_ROLE_SPECIALIST_TOKEN",supervisor:"VD_ROLE_SUPERVISOR_TOKEN",manager:"VD_ROLE_MANAGER_TOKEN",admin:"VD_ROLE_ADMIN_TOKEN"};
const PERMISSIONS={
  operator:new Set(["read","ingest","replay","task","agent","feedback","posting"]),
  specialist:new Set(["read","ingest","replay","task","agent","feedback","posting"]),
  supervisor:new Set(["read","ingest","replay","task","agent","feedback","posting"]),
  manager:new Set(["read"]),
  admin:new Set(["read","agent","feedback"]),
 // Signed in with the allowed Gmail account: the lifecycle work queue only (see api/case-ledger.js).
 mailbox_owner:new Set(["read","ingest","task","agent"])
};
function eq(a,b){
 if(typeof a!=="string"||typeof b!=="string"||!a||!b)return false;
 const x=Buffer.from(a),y=Buffer.from(b);
 return x.length===y.length&&crypto.timingSafeEqual(x,y);
}
function principal(req,env=process.env){
 const supplied=req.headers?.["x-demo-operator-token"];
 if(typeof supplied!=="string"||!supplied)return null;
 if(env.VD_ACCESS_MODE!=="role_tokens"){
  return eq(supplied,env.DEMO_OPERATOR_TOKEN)?{role:"demo_legacy",actor:"Authorized Demo Operator",mode:"legacy",namedIdentity:false}:null;
 }
 const entries=ROLES.map(role=>({role,token:env[ENV_NAMES[role]]})).filter(e=>typeof e.token==="string"&&e.token.length>=16);
 if(!entries.length||new Set(entries.map(e=>e.token)).size!==entries.length)return null;
 const selected=entries.find(e=>eq(supplied,e.token));
 if(!selected)return null;
 return {role:selected.role,actor:"Demo "+selected.role+" account",mode:"role_tokens",namedIdentity:false};
}
function permitted(p,operation){
 if(!p)return false;
 if(p.role==="demo_legacy")return true;
 return !!PERMISSIONS[p.role]?.has(operation);
}
module.exports={principal,permitted,eq,ROLES,ENV_NAMES};
