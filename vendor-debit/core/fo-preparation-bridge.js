"use strict";
// Preparation bridge for the existing LifecycleStore, not a second case runtime.
// No transaction writes, outbound communication, policy activation or case advancement.
const {loadIndexedEvidence}=require("./fo-source-evidence");
const {extractOne,toFacts}=require("./fo-typed-extraction");
const {resolve}=require("./fo-agent-contracts");
const {loadContext}=require("./fo-operational-reference");
const {validateCommercial}=require("./fo-operational-validation");
const {permitMode}=require("./fo-operational-actions");
const {localDate}=require("./fo-operational-clock");
const {draftClarification}=require("./fo-communication");
const {verifyReviewedSource}=require("./fo-human-review");
async function prepareIndexedMessage(db,args,deps={}){
 const env=deps.env||process.env,trace=[],started=()=>new Date().toISOString();
 const record=(task,status,details,config)=>trace.push({task,status,at:started(),configRevision:config?.revision??null,promptVersion:config?.promptVersion??null,details});
 let active="fo_completeness",version,config;
 const hold=async(code,details={})=>{
  const result={status:"HELD",code,trace,configRevision:config?.revision??null,...details};
  result.replayCandidates=[...(details.replayCandidates||[]),...(details.email?.replayCandidates||[]),...(details.document?.replayCandidates||[])];
  if(!config)return result;
  const draft=await draftClarification(result,config,{env,...deps.modelDeps});
  if(draft){result.clarification=draft;if(draft.replayCandidate)result.replayCandidates.push(draft.replayCandidate);record("fo_communication",draft.execution?"DRAFTED":"REVIEW",{fields:draft.items,mode:draft.mode,execution:draft.execution,attempts:draft.attempts,code:draft.code,requiresHumanReview:draft.requiresHumanReview},{revision:config.revision,promptVersion:config.agents?.fo_communication?.promptVersion});}
  return result;
 };
 try{
  config=await (deps.readConfig||require("../../api/model-admin").readPg)(env);
  version=resolve(config,active);
  const evidence=await (deps.loadEvidence||loadIndexedEvidence)(db,args,{env,...deps.evidenceDeps});
  record(active,"PASS",{messageId:evidence.messageId,emailHash:evidence.email.sha256,documentId:evidence.document.id,documentHash:evidence.document.sha256},version);
  active="fo_extraction";version=resolve(config,active);
  const extract=deps.extract||extractOne;
  const reviewed=deps.reviewedExtraction;
  if(reviewed&&reviewed.configRevision!==config.revision)throw Error("FO_REVIEW_CONFIG_CHANGED_REEXTRACT");
  const email=reviewed?verifyReviewedSource(reviewed.email,evidence.email):await extract(evidence.email,config,{env,...deps.modelDeps});
  const document=reviewed?verifyReviewedSource(reviewed.document,evidence.document):await extract(evidence.document,config,{env,...deps.modelDeps});
  if(reviewed)record("fo_extraction","HUMAN_CONFIRMED",{review:reviewed.review,sourceKind:reviewed.sourceKind,mode:"SOURCE_RECHECK_NO_MODEL_RERUN"},version);
  record(active,email.ready&&document.ready?"PASS":"REVIEW",{emailReceipts:email.receipts,documentReceipts:document.receipts,emailIssues:email.issues,documentIssues:document.issues},version);
  if(!email.ready||!document.ready)return hold("FO_EXTRACTION_REVIEW_REQUIRED",{email,document});
  active="fo_classification";version=resolve(config,active);
  const f=Object.fromEntries(Object.entries(email.fields).map(([k,v])=>[k,v.value]));
  // Only request/approval references extracted from the actual source enter the lookup.
  const lookup=deps.loadContext||loadContext,refs={workspace:args.workspace,requestRef:f.request_id,approvalRef:f.approval_ref,approvalRevision:f.approval_revision,asOf:args.asOf};
  let context=await lookup(db,refs);
  const asOf=args.processingAt?localDate(args.processingAt,context.country.timezone):args.asOf;
  if(asOf!==args.asOf)context=await lookup(db,{...refs,asOf});
  const emailFacts=toFacts(email,context),documentFacts=toFacts(document,context);
  permitMode(context.policy.config,args.mode);
  const docs=context.documents||[],latestRevision=docs.reduce((n,d)=>Math.max(n,Number(d.revision)||0),0);
  const latest=docs.filter(d=>Number(d.revision)===latestRevision);
  if(latest.length!==1||String(latest[0].sha256).trim()!==evidence.document.sha256)throw Error("FO_APPROVAL_DOCUMENT_REFERENCE_MISMATCH");
  record(active,"PASS",{vendor:context.vendor.vendor_id,country:context.country.country_code,programme:context.programme.programme_id,route:context.policy.route,requestRevision:context.request.current_revision,commercialRevision:context.commercial.current_revision,policyRevision:context.policy.revision},version);
  active="fo_validation";version=resolve(config,active);
  const input={email:emailFacts,document:documentFacts,authorizedSender:evidence.authorizedSender,documentContentRead:evidence.documentContentRead,warningAcknowledged:false,processingAt:args.processingAt||null,sourceEvidence:{messageId:evidence.messageId,emailSha256:evidence.email.sha256,attachmentId:evidence.document.id,documentSha256:evidence.document.sha256}};
  const validation=validateCommercial(context,input);
  record(active,validation.ready?"PASS":"REVIEW",{checks:validation.checks,control:validation.control},version);
  const prepared={status:validation.ready?"READY_FOR_EXISTING_EXECUTION_GATE":"HELD",code:validation.ready?null:"FO_COMMERCIAL_REVIEW_REQUIRED",trace,email,document,input,validation,operationalLines:context.authorization_lines.map(l=>({line_id:l.line_id,vpn:l.vpn,sku:l.sku,quantity:l.quantity,base_minor:l.base_minor,funding_minor:l.funding_minor,currency:l.currency})),asOf,reference:{requestRef:f.request_id,approvalRef:f.approval_ref,approvalRevision:f.approval_revision,expectedRequestRevision:context.request.current_revision,expectedCommercialRevision:context.commercial.current_revision},configRevision:config.revision};
  return validation.ready?prepared:await hold(prepared.code,prepared);
 }catch(e){
  const code=/^[A-Z0-9_]{1,100}$/.test(e.message||"")?e.message:"FO_PREPARATION_ERROR";
  record(active,"FAILED",{code,attempts:e.attempts||[]},version);return hold(code,{replayCandidates:e.replayCandidates||[]});
 }
}
module.exports={prepareIndexedMessage};
