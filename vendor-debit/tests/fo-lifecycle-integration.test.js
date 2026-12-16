"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {LifecycleStore,applyAction}=require("../core/lifecycle-store");
const model=require("../core/lifecycle-model");
const op=require("../core/fo-operational-case");
const {defaults}=require("../core/fo-agent-contracts");
const admin=require("../../api/model-admin");
const env={VD_FO_OPERATIONAL_ENABLED:"true",VD_FO_OPERATIONAL_MODE:"ISOLATED_TEST",VD_LIFECYCLE_INTAKE_MODE:"PM_GTM_MAIL",VD_LIFECYCLE_PM_GTM_SENDER:"requester@example.test",VD_WORKSPACE_ID:"W"};
function fixture(){
 const config={revision:2,agents:defaults()};for(const a of Object.values(config.agents))a.enabled=true;
 const source={case_status:"INTAKE_HOLD",sender:"requester@example.test",subject:"Fictional request",body:"Registered approval"};
 const prepared={status:"READY_FOR_EXISTING_EXECUTION_GATE",code:null,configRevision:2,asOf:"2026-12-18",reference:{requestRef:"RQ",approvalRef:"A",approvalRevision:1,expectedRequestRevision:1,expectedCommercialRevision:1},input:{email:{vendor_name:"Example Vendor",vendor_id:"V",country_code:"GB",programme_id:"P",approval_ref:"A",reseller_id:"R",currency:"GBP",valid_from:"2026-12-01",valid_to:"2027-01-31"},document:{},authorizedSender:true,documentContentRead:true},validation:{ready:true,route:"SO_COP_SUBMIT",policyRevision:1,checks:[{id:"APPROVAL",stage:"approval",result:"PASS",reason:"Matched"}],actions:["SUBMIT_REQUEST"],control:{lineCount:1,quantity:2,fundingMinor:2000,currency:"GBP"}},operationalLines:[{line_id:"L1",vpn:"VPN1",sku:"SKU1",quantity:2,base_minor:10000,funding_minor:1000,currency:"GBP"}],trace:[{task:"fo_validation",status:"PASS",at:"2026-12-18T09:00:00Z",configRevision:2,promptVersion:"fo-v1",details:{checks:[]}}]};
 const args={caseId:"VD-OP-1",messageId:"MSG1"},events=[],commits=[];
 let state={tasks:[]},inside=false,applied=false;
 function clone(x){return JSON.parse(JSON.stringify(x));}
 const db={query:async(sql,params)=>{
  if(sql.includes("FROM vd_messages"))return {rows:[source]};
  if(sql.includes("SELECT status FROM vd_cases"))return {rows:[{status:source.case_status}]};
  if(sql.includes("UPDATE vd_cases SET status=")){source.case_status="OPEN";return {rows:[]};}
  if(sql.includes("FROM vd_gmail_attachments"))return {rows:[{attachment_id:"PDF1",filename:"approval.pdf",mime_type:"application/pdf",size_bytes:100}]};
  if(sql.includes("pg_advisory_xact_lock"))return {rows:[]};
  if(sql.includes("SELECT state->'lifecycle'"))return {rows:state.lifecycle?[{lifecycle:clone(state.lifecycle)}]:[]};
  if(sql.includes("SELECT state FROM vd_task_snapshots"))return {rows:state.lifecycle?[{state:clone(state)}]:[]};
  if(sql.includes("INSERT INTO vd_task_snapshots")||sql.includes("UPDATE vd_task_snapshots")){state=JSON.parse(params[2]);return {rows:[]};}
  throw Error("Unexpected test SQL "+sql);
 }};
 const ledger={workspace:"W",pool:db,_event:async(_db,_caseId,type,_actor,_key,payload)=>events.push({type,payload}),_tx:async fn=>{assert.equal(inside,false);inside=true;try{const r=await fn(db);commits.push(state.lifecycle?.operational?.status||null);return r;}finally{inside=false;}}};
 const adapter={apply:async(_db,a)=>{assert(inside);assert.equal(a.requestRef,"RQ");assert.equal(a.input.authorizedSender,true);applied=true;return {actionId:"ACT1",route:"SO_COP_SUBMIT",commercialRevision:1,lineCount:1,quantity:2,fundingMinor:2000,currency:"GBP",steps:["LOAD_WRITTEN"],state:"AWAITING_VERIFICATION"};},verify:async()=>{assert(inside&&applied);assert(commits.includes("AWAITING_VERIFICATION"));return {actionId:"ACT1",verificationStatus:"PASS",canHandoff:true,observed:{terminalState:"VERIFIED_LOADED"}};}};
 const service=new LifecycleStore(ledger,{env,operationalPrepare:async()=>prepared,operationalAdapter:adapter,operationalConfig:async()=>config});
 return {service,prepared,source,args,events,commits,adapter,config,getState:()=>state,applied:()=>applied};
}
test("existing lifecycle persists operational preparation without inventing sales",async()=>{const f=fixture(),c=await f.service.intakeOperational(f.args,"Test processor");assert.equal(c.operational.status,"READY_FOR_EXISTING_EXECUTION_GATE");assert.equal(c.sold,0);assert.deepEqual(c.salesLines,[]);assert.equal(model.totals(c).authorized,20);assert.equal(model.totals(c).claim,0);assert.equal(c.history.filter(e=>e.operationalTask).length,1);assert.equal((await f.service.intakeOperational(f.args,"Test processor")).idempotent,true);assert.throws(()=>applyAction(c,{type:"SUBMIT"},{actor:"Test processor"}),/FO_OPERATIONAL_ACTION_GATE_REQUIRED/);});
test("single submit commits action before separate verification and hands off without claim",async()=>{const f=fixture(),c=await f.service.intakeOperational(f.args,"Test processor");const r=await f.service.act({caseId:c.id,expectedVersion:c.version,key:"SUBMIT-1",action:{type:"SUBMIT"}},"Test processor");assert.deepEqual(f.commits.slice(-2),["AWAITING_VERIFICATION","VERIFIED"]);assert.equal(r.stage,1);assert.equal(r.queue,"Back Office");assert.equal(r.operational.verification.verificationStatus,"PASS");assert.equal(r.sold,0);assert.match(model.blockers(r)[0],/Independent eligible sales/);assert.equal((await f.service.act({caseId:c.id,expectedVersion:c.version,key:"SUBMIT-1",action:{type:"SUBMIT"}},"Test processor")).operational.verification.verificationStatus,"PASS");});
test("verification failure cannot hand off",async()=>{const f=fixture();f.adapter.verify=async()=>({actionId:"ACT1",verificationStatus:"FAIL",canHandoff:false,observed:{}});const c=await f.service.intakeOperational(f.args,"Test processor");const r=await f.service.act({caseId:c.id,expectedVersion:c.version,key:"SUBMIT-1",action:{type:"SUBMIT"}},"Test processor");assert.equal(r.stage,0);assert.equal(r.operational.status,"VERIFICATION_FAILED");});
test("held source cannot write; existing case remains Front Office",async()=>{const f=fixture();f.prepared.status="HELD";f.prepared.code="FO_COMMERCIAL_REVIEW_REQUIRED";f.prepared.validation.ready=false;const c=await f.service.intakeOperational(f.args,"Test processor");await assert.rejects(f.service.act({caseId:c.id,expectedVersion:c.version,key:"SUBMIT-1",action:{type:"SUBMIT"}},"Test processor"),/VALIDATION_REQUIRED/);assert.equal(f.applied(),false);});
test("versioned model admin opt-in extends legacy configuration without changing default",()=>{const legacy=admin.defaultAgents({});const extended=admin.defaultAgents(env);assert.equal(Object.keys(extended).length,Object.keys(legacy).length+7);assert.deepEqual(extended.intake,legacy.intake);assert.equal(extended.fo_extraction.enabled,false);assert.doesNotThrow(()=>admin.validateAgents(legacy,{}));assert.doesNotThrow(()=>admin.validateAgents(extended,env));assert.throws(()=>admin.validateAgents(legacy,env),/INVALID_AGENTS/);});

test("ambiguous or closed correlation cannot be adopted automatically",async()=>{const f=fixture();f.source.case_status="HITL_CORRELATION";await assert.rejects(f.service.intakeOperational(f.args,"Test processor"),/CORRELATION_REVIEW_REQUIRED/);assert.equal(f.applied(),false);});
