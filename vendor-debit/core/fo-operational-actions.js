"use strict";
// Internal adapter for existing LifecycleStore/orchestrator, not an HTTP handler.
// Caller must retrieve authorized evidence server-side. Model output is never an execution instruction.
const crypto=require("node:crypto");
const {loadContext}=require("./fo-operational-reference");
const {validateCommercial}=require("./fo-operational-validation");
const {localDate}=require("./fo-operational-clock");
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const fingerprint=v=>crypto.createHash("sha256").update(JSON.stringify(canonical(v))).digest("hex");
const bounded=v=>typeof v==="string"&&v.trim()===v&&v.length>0&&v.length<=160;
const APPLY="SELECT vd_ops.apply_demo_fo($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::date,$12::jsonb) AS outcome";
const VERIFY="SELECT vd_ops.verify_demo_fo($1,$2,$3) AS receipt";
const EXISTING="SELECT i.*,t.result,p.config AS policy_config FROM vd_ops.action_intent i JOIN vd_ops.operational_transaction t USING(workspace_id,intent_id) JOIN vd_ops.operational_request r ON (r.workspace_id,r.request_id)=(i.workspace_id,i.request_id) JOIN vd_ops.programme_policy p ON (p.workspace_id,p.programme_id,p.revision)=(r.workspace_id,r.programme_id,r.policy_revision) WHERE i.workspace_id=$1 AND i.idempotency_key=$2";
function permitMode(config,mode){
 if(config?.fictional_config!==true)throw Error("DEMO_POLICY_REQUIRED");
 if(mode==="ISOLATED_TEST"){
  if(config.activation_scope!=="ISOLATED_ADAPTER_TEST_ONLY")throw Error("TEST_WORKSPACE_REQUIRED");
 }else if(mode==="DEMO"){
  if(config.activation_scope!=="AUTHORIZED_DEMO_RUNTIME"||config.not_approved_for_demo_runtime===true)throw Error("DEMO_RUNTIME_NOT_ACTIVATED");
 }else throw Error("INVALID_OPERATION_MODE");
}
function argsValid(a){
 if(![a.workspace,a.caseId,a.requestRef,a.approvalRef,a.key,a.actor].every(bounded)||![a.approvalRevision,a.expectedRequestRevision,a.expectedCommercialRevision].every(n=>Number.isSafeInteger(n)&&n>0)||!a.input||typeof a.input!=="object"||!/^\d{4}-\d{2}-\d{2}$/.test(a.asOf||""))throw Error("INVALID_OPERATIONAL_INTENT");
}
async function prepare(db,a){
 argsValid(a);
 const context=await loadContext(db,{workspace:a.workspace,requestRef:a.requestRef,approvalRef:a.approvalRef,approvalRevision:a.approvalRevision,asOf:a.asOf});
 permitMode(context.policy.config,a.mode);
 const docs=context.documents||[],latestRev=docs.reduce((n,d)=>Math.max(n,Number(d.revision)||0),0),latest=docs.filter(d=>Number(d.revision)===latestRev);
 if(latest.length!==1||String(latest[0].sha256).trim()!==a.input.sourceEvidence?.documentSha256)throw Error('OPERATIONAL_APPROVAL_DOCUMENT_CHANGED');
 if(context.request.current_revision!==a.expectedRequestRevision||context.commercial.current_revision!==a.expectedCommercialRevision)throw Error("STALE_OPERATIONAL_REFERENCE");
 if(a.mode==="DEMO"&&localDate(a.executionAt||new Date().toISOString(),context.country.timezone)!==a.asOf)throw Error("FO_PROCESSING_DATE_CHANGED_REPREPARE");
 const validation=validateCommercial(context,{...a.input,processingAt:a.executionAt||a.input.processingAt});
 return {context,validation};
}
async function apply(db,a){
 argsValid(a);
 // Retry compares original evidence payload and operation scope before loading mutable current state.
 const digest=fingerprint({workspace:a.workspace,caseId:a.caseId,requestRef:a.requestRef,approvalRef:a.approvalRef,approvalRevision:a.approvalRevision,expectedRequestRevision:a.expectedRequestRevision,expectedCommercialRevision:a.expectedCommercialRevision,asOf:a.asOf,actor:a.actor,mode:a.mode,input:a.input});
 const prior=await db.query(EXISTING,[a.workspace,a.key]);
 if(prior.rows.length>1)throw Error("AMBIGUOUS_OPERATIONAL_INTENT");
 if(prior.rows.length){
  const x=prior.rows[0];permitMode(x.policy_config,a.mode);
  if(x.input_sha256!==digest||x.case_id!==a.caseId||x.request_id!==a.requestRef)throw Error("CONFLICTING_OPERATIONAL_INTENT");
  return {...x.result,idempotent:true};
 }
 const {validation}=await prepare(db,a);
 if(!validation.ready)return {state:"VALIDATION_BLOCKED",validation};
 const {rows}=await db.query(APPLY,[a.workspace,a.caseId,a.requestRef,a.approvalRef,a.approvalRevision,a.expectedRequestRevision,a.expectedCommercialRevision,a.key,digest,a.actor,a.asOf,JSON.stringify(validation)]);
 if(rows.length!==1||!rows[0].outcome?.actionId)throw Error("OPERATIONAL_RECEIPT_MISSING");
 return {...rows[0].outcome,validation};
}
async function verify(db,{workspace,actionId,actor}){
 if(![workspace,actionId,actor].every(bounded))throw Error("INVALID_VERIFICATION_REFERENCE");
 const {rows}=await db.query(VERIFY,[workspace,actionId,actor]);
 if(rows.length!==1||!rows[0].receipt)throw Error("VERIFICATION_RECEIPT_MISSING");
 const receipt=rows[0].receipt;
 return {...receipt,canHandoff:receipt.verificationStatus==="PASS"};
}
async function retryLoad(db,{workspace,caseId,actionId,key,actor,reason,mode}){
 if(![workspace,caseId,actionId,key,actor].every(bounded)||typeof reason!=="string"||reason.trim().length<8||reason.length>600)throw Error("INVALID_LOAD_RETRY_SCOPE");
 const policy=await db.query("SELECT p.config FROM vd_ops.operational_transaction t JOIN vd_ops.action_intent i USING(workspace_id,intent_id) JOIN vd_ops.operational_request r ON (r.workspace_id,r.request_id)=(i.workspace_id,i.request_id) JOIN vd_ops.programme_policy p ON (p.workspace_id,p.programme_id,p.revision)=(r.workspace_id,r.programme_id,r.policy_revision) WHERE t.workspace_id=$1 AND t.action_id=$2 AND i.case_id=$3",[workspace,actionId,caseId]);
 if(policy.rows.length!==1)throw Error("LOAD_RETRY_CASE_MISMATCH");
 permitMode(policy.rows[0].config,mode);
 const {rows}=await db.query("SELECT vd_ops.retry_demo_fo_load($1,$2,$3,$4,$5,$6) AS receipt",[workspace,caseId,actionId,key,actor,reason.trim()]);
 if(rows.length!==1||!rows[0].receipt?.attempt)throw Error("LOAD_RETRY_RECEIPT_MISSING");
 return rows[0].receipt;
}
module.exports={prepare,apply,verify,retryLoad,fingerprint,permitMode};
