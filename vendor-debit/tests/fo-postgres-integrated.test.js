"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const enabled=process.env.VD_FO_CI_DISPOSABLE==="true"&&!!process.env.VD_CI_DATABASE_URL;
test("FO real PostgreSQL indexed intake, independent operational commit, retry and failed verification",{skip:!enabled},async()=>{
 // This test may only create a fresh local CI database. Never use a hosted connection.
 const url=new URL(process.env.VD_CI_DATABASE_URL);
 assert.ok(["localhost","127.0.0.1","::1"].includes(url.hostname),"disposable local database required");
 const {Pool}=require("pg"),admin=new Pool({connectionString:url.toString()}),name="fo_ci_"+process.pid;
 let pool;
 try{
  await admin.query("CREATE DATABASE "+name);url.pathname="/"+name;pool=new Pool({connectionString:url.toString()});
  for(const f of ["001_unified_case_ledger.sql","003_gmail_attachment_intake.sql","fo03_operational_schema_v1.sql","fo03_operational_actions_v1.sql","bo03_operational_extension_v1.sql"])await pool.query(fs.readFileSync(path.join(__dirname,"../db",f),"utf8"));
  const {PostgresCaseLedger}=require("../core/postgres-case-ledger"),{LifecycleStore}=require("../core/lifecycle-store");
  const {prepareIndexedMessage}=require("../core/fo-preparation-bridge"),adapter=require("../core/fo-operational-actions"),{defaults}=require("../core/fo-agent-contracts");
  const env={VD_FO_OPERATIONAL_ENABLED:"true",VD_FO_OPERATIONAL_MODE:"ISOLATED_TEST",VD_LIFECYCLE_INTAKE_MODE:"PM_GTM_MAIL",VD_LIFECYCLE_PM_GTM_SENDER:"requester@example.test"};
  const config={revision:2,agents:defaults()};for(const id of ["fo_completeness","fo_classification","fo_extraction","fo_validation","fo_action","fo_verification"])config.agents[id].enabled=true;
  const start="2020-01-01",end="2099-12-31",sha="b".repeat(64);
  async function seed(ledger){
   const statements=[
    "INSERT INTO vd_ops.workspace(workspace_id,seed_revision) VALUES($1,'CI-ONLY')",
    "INSERT INTO vd_ops.country(workspace_id,country_code,timezone) VALUES($1,'GB','Europe/London')",
    "INSERT INTO vd_ops.vendor(workspace_id,vendor_id,name) VALUES($1,'V','Example Vendor')",
    "INSERT INTO vd_ops.reseller(workspace_id,reseller_id,name) VALUES($1,'R','Example Partner')",
    "INSERT INTO vd_ops.programme(workspace_id,programme_id,vendor_id,country_code,currency,active) VALUES($1,'P','V','GB','GBP',true)",
    "INSERT INTO vd_ops.programme_policy(workspace_id,programme_id,revision,route,entry_queue,status,config) VALUES($1,'P',1,'SO_COP_SUBMIT','SO_COP','APPROVED_DEMO','{\"fictional_config\":true,\"activation_scope\":\"ISOLATED_ADAPTER_TEST_ONLY\",\"eu_rule\":\"BLANK\"}')",
    "INSERT INTO vd_ops.entitlement(workspace_id,entitlement_id,programme_id,reseller_id,valid_from,valid_to) VALUES($1,'ENT','P','R','2020-01-01','2099-12-31')",
    "INSERT INTO vd_ops.product(workspace_id,sku) VALUES($1,'SKU')",
    "INSERT INTO vd_ops.product_mapping(workspace_id,mapping_id,vendor_id,country_code,vpn,sku,revision,valid_from,valid_to) VALUES($1,'MAP','V','GB','VPN','SKU',1,'2020-01-01','2099-12-31')",
    "INSERT INTO vd_ops.product_price(workspace_id,mapping_id,currency,revision,base_minor,valid_from,valid_to) VALUES($1,'MAP','GBP',1,10000,'2020-01-01','2099-12-31')",
    "INSERT INTO vd_ops.commercial_record(workspace_id,commercial_id,kind,programme_id,reseller_id,state,current_revision) VALUES($1,'B','BID','P','R','ACTIVE',1)",
    "INSERT INTO vd_ops.authorization(workspace_id,approval_ref,revision,programme_id,commercial_id,reseller_id,status,currency,valid_from,valid_to) VALUES($1,'A',1,'P','B','R','APPROVED','GBP','2020-01-01','2099-12-31')",
    "INSERT INTO vd_ops.document_revision(workspace_id,document_id,revision,approval_ref,approval_revision,sha256,source_locator) VALUES($1,'DOC',1,'A',1,repeat('b',64),'generic-ci-only')",
    "INSERT INTO vd_ops.authorization_line(workspace_id,approval_ref,approval_revision,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) VALUES($1,'A',1,'L1','MAP','SKU',2,'GBP',10000,1000)",
    "INSERT INTO vd_ops.commercial_revision(workspace_id,commercial_id,revision,valid_from,valid_to,cap_quantity) VALUES($1,'B',1,'2020-01-01','2099-12-31',2)",
    "INSERT INTO vd_ops.commercial_line(workspace_id,commercial_id,commercial_revision,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) VALUES($1,'B',1,'L1','MAP','SKU',2,'GBP',10000,1000)",
    "INSERT INTO vd_ops.sales_order(workspace_id,order_id,commercial_id,commercial_revision,reseller_id,state) VALUES($1,'ORDER','B',1,'R','CONTEXT_ONLY')",
    "INSERT INTO vd_ops.sales_order_line(workspace_id,order_id,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) VALUES($1,'ORDER','L1','MAP','SKU',2,'GBP',10000,1000)",
    "INSERT INTO vd_ops.operational_request(workspace_id,request_id,programme_id,policy_revision,commercial_id,commercial_revision,order_id,reseller_id,queue,state,current_revision,received_at) VALUES($1,'RQ','P',1,'B',1,'ORDER','R','SO_COP','PENDING_VALIDATION',1,now())",
    "INSERT INTO vd_ops.request_revision(workspace_id,request_id,revision) VALUES($1,'RQ',1)",
    "INSERT INTO vd_ops.request_line(workspace_id,request_id,request_revision,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) VALUES($1,'RQ',1,'L1','MAP','SKU',2,'GBP',10000,1000)"
   ];
   await ledger._tx(async db=>{for(const q of statements)await db.query(q,[ledger.workspace]);});
  }
  const sourceFields={vendor_name:"Example Vendor",country:"GB",programme_id:"P",commercial_id:"B",request_id:"RQ",approval_ref:"A",approval_revision:1,reseller_id:"R",currency:"GBP",valid_from:start,valid_to:end,order_id:"ORDER"};
  const extracted={ready:true,fields:Object.fromEntries(Object.entries(sourceFields).map(([k,value])=>[k,{value}])),lines:[{fields:Object.fromEntries(Object.entries({line_id:"L1",vpn:"VPN",quantity:2,base:10000,funding:1000,currency:"GBP"}).map(([k,value])=>[k,{value}])),sourceValues:{}}],issues:[],receipts:[{runId:"INJECTED-TYPED-SOURCE"}]};
  function makeService(ledger,{partial=false,missing=false,typed=extracted}={}){
   return new LifecycleStore(ledger,{env,operationalConfig:async()=>config,
    operationalPrepare:(db,args)=>prepareIndexedMessage(db,args,{env,readConfig:async()=>config,loadEvidence:async()=>{if(missing&&args.messageId.endsWith("-missing"))throw Error("FO_APPROVAL_DOCUMENT_MISSING");return {authorizedSender:true,documentContentRead:true,messageId:args.messageId,email:{id:args.messageId,sha256:"a".repeat(64)},document:{id:"ATT",sha256:sha}};},extract:async()=>structuredClone(typed)}),
    ...(partial?{operationalAdapter:{...adapter,verify:async(db,a)=>{await db.query("UPDATE vd_ops.load_line SET status='FAILED' WHERE workspace_id=$1 AND action_id=$2",[a.workspace,a.actionId]);return adapter.verify(db,a);}}}:{})});
  }
  async function deliver(ledger,id,attach=true){
   return ledger.ingestMessage({source:"GMAIL",messageId:id,vendor:"Example Vendor",subject:"Fictional commercial request",body:"Independent fictional input",threadId:"thread-"+ledger.workspace,senderAddress:"requester@example.test",attachments:attach?[{id:"ATT",name:"approval.pdf",mime:"application/pdf",size:100,hash:sha,status:"HASHED"}]:[]});
  }
  // Connected reference preparation is tested against a generic pristine source, not private fixtures.
  for(const file of ["ops_reference_clone_v1.sql","ck_connected_reference_v3.sql"])await pool.query(fs.readFileSync(path.join(__dirname,"../db",file),"utf8"));
  const refLedger=new PostgresCaseLedger(pool,{workspaceId:"fo-reset-convergence-v2"});
  await seed(refLedger);
  await refLedger._tx(async db=>{
   await db.query("UPDATE vd_ops.workspace SET seed_revision='CK-CONVERGENCE-REFERENCE-v2' WHERE workspace_id=$1",[refLedger.workspace]);
   await db.query("UPDATE vd_ops.programme_policy SET status='DRAFT',config=config-'activation_scope' WHERE workspace_id=$1",[refLedger.workspace]);
   await db.query("INSERT INTO vd_ops.business_entity(workspace_id,entity_id,country_code,branch_code,label) VALUES($1,'E','GB','001','Reference entity')",[refLedger.workspace]);
  });
  const connectedRecipe={id:"CK-GENERIC-1",revision:1,enabled:true,kind:"SALE",claimOrigin:"BACK_OFFICE",reportingRequired:true,requestRef:"RQ",programmeId:"P",entityId:"E",resellerId:"R",endUserId:null,currency:"GBP",date:"2026-12-18",lines:[{lineId:"L1",vpn:"VPN",quantity:2,returnQuantity:1,returnDate:"2026-12-19",reported:true,ediRef:"EDI-CK"}]};
  const register=(dst,recipes)=>pool.query("SELECT vd_ops.prepare_connected_reference($1,$2,$3::jsonb) AS receipt",[refLedger.workspace,dst,JSON.stringify(recipes)]);
  await assert.rejects(register("fo-reset-ck-connected-invalid",[{...connectedRecipe,lines:[{...connectedRecipe.lines[0],quantity:3}]}]),/CONNECTED_RECIPE_LINE_SCOPE/);
  await assert.rejects(register("fo-reset-ck-connected-duplicate",[connectedRecipe,connectedRecipe]),/CONNECTED_RECIPE_INVALID/);
  await assert.rejects(register("fo-reset-ck-connected-null-origin",[{...connectedRecipe,claimOrigin:null}]),/CONNECTED_RECIPE_INVALID/);
  await assert.rejects(register("fo-reset-ck-connected-scope",[{...connectedRecipe,currency:"EUR"}]),/CONNECTED_RECIPE_SCOPE/);
  assert.equal((await pool.query("SELECT count(*)::int n FROM vd_ops.workspace WHERE workspace_id LIKE 'fo-reset-ck-connected-%'")).rows[0].n,0);
  const ck="fo-reset-ck-connected-ci",receipt=(await register(ck,[connectedRecipe])).rows[0].receipt;
  assert.equal(receipt.profiles,1);assert.equal(receipt.activation,false);
  await assert.rejects(register(ck,[connectedRecipe]),/RESET_TARGET_ALREADY_EXISTS/);
  const ckPolicy=(await pool.query("SELECT status,config FROM vd_ops.programme_policy WHERE workspace_id=$1",[ck])).rows[0];
  assert.equal(ckPolicy.status,"DRAFT");assert.deepEqual(ckPolicy.config.commercial_activity_recipes.RQ,connectedRecipe);
  assert.equal((await pool.query("SELECT config FROM vd_ops.programme_policy WHERE workspace_id=$1",[refLedger.workspace])).rows[0].config.commercial_activity_recipes,undefined);
  assert.equal((await pool.query("SELECT count(*)::int n FROM vd_ops.eligible_sale WHERE workspace_id=$1",[ck])).rows[0].n,0);
  // Isolated test authorization, never a runtime approval or mutation of the source.
  await pool.query("UPDATE vd_ops.programme_policy SET status='APPROVED_DEMO',config=config||$2::jsonb WHERE workspace_id=$1",[ck,JSON.stringify({activation_scope:"ISOLATED_ADAPTER_TEST_ONLY",not_approved_for_demo_runtime:true,bo_claim_policy:{enabled:true,origin:"BACK_OFFICE",claimType:"DEBIT",reportingRequired:true}})]);
  const ckLedger=new PostgresCaseLedger(pool,{workspaceId:ck}),ckService=makeService(ckLedger);
  const ckMail=await deliver(ckLedger,"ck-mail");
  const ckReady=await ckService.intakeOperational({caseId:ckMail.caseId,messageId:ckMail.messageId},"CI processor");
  assert.equal(ckReady.operational.status,"READY_FOR_EXISTING_EXECUTION_GATE");
  const ckDone=await ckService.act({caseId:ckReady.id,expectedVersion:ckReady.version,key:"ck-submit",action:{type:"SUBMIT"}},"CI processor");
  assert.equal(ckDone.stage,1);assert.equal(ckDone.operational.verification.verificationStatus,"PASS");
  const ckBO=new LifecycleStore(ckLedger,{env:{...env,VD_BO_COMMERCIAL_ACTIVITY_ENABLED:"true",VD_BO_CLAIM_ENABLED:"true"}});
  const ckActivity=await ckBO.act({caseId:ckDone.id,expectedVersion:ckDone.version,key:"ck-activity",action:{type:"SIMULATE_COMMERCIAL_ACTIVITY"}},"CI operator");
  assert.equal(ckActivity.operational.commercialActivity.verification.status,"EVIDENCE_READY_FOR_BO");
  assert.equal(ckActivity.operational.commercialActivity.verification.observed.netQuantity,1);
  const ckAdmission=await ckBO.act({caseId:ckDone.id,expectedVersion:ckActivity.version,key:"ck-claim-check",action:{type:"BO_VALIDATE_CLAIM"}},"CI operator");
  assert.equal(ckAdmission.operational.boAdmission.status,"READY_FOR_BO_SUBMIT");
  assert.equal(ckAdmission.operational.boAdmission.amountMinor,1000);
  const ckClaim=await ckBO.act({caseId:ckDone.id,expectedVersion:ckAdmission.version,key:"ck-claim-submit",action:{type:"SUBMIT"}},"CI reviewer");
  assert.equal(ckClaim.stage,2);
  const ckRestarted=await new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:ck}),{env}).get(ckDone.id);
  assert.equal(ckRestarted.stage,2);
  assert.equal((await pool.query("SELECT count(*)::int n FROM vd_ops.bo_claim WHERE workspace_id=$1",[ck])).rows[0].n,1);
  assert.equal((await pool.query("SELECT count(*)::int n FROM vd_ops.bo_claim WHERE workspace_id=$1",[refLedger.workspace])).rows[0].n,0);
  console.log("PASS connected reference registration, atomic rejection, pristine source, FO execution, independent activity and BO claim persistence");
  {
  // A genuinely new activity run has no registered request-specific sales recipe.
  const dyn="fo-reset-ck-dynamic-ci";
  await pool.query("SELECT vd_ops.clone_demo_reference($1,$2)",[refLedger.workspace,dyn]);
  await pool.query("UPDATE vd_ops.programme_policy SET status='APPROVED_DEMO',config=config||$2::jsonb WHERE workspace_id=$1",[dyn,JSON.stringify({activation_scope:"ISOLATED_ADAPTER_TEST_ONLY",not_approved_for_demo_runtime:true,commercial_activity_dynamic:{enabled:true,revision:1},bo_claim_policy:{enabled:true,origin:"BACK_OFFICE",claimType:"DEBIT",reportingRequired:true}})]);
  const dynLedger=new PostgresCaseLedger(pool,{workspaceId:dyn}),dynService=makeService(dynLedger);
  const dynMail=await deliver(dynLedger,"dynamic-mail");
  const dynReady=await dynService.intakeOperational({caseId:dynMail.caseId,messageId:dynMail.messageId},"CI processor");
  assert.equal(dynReady.operational.status,"READY_FOR_EXISTING_EXECUTION_GATE");
  const dynDone=await dynService.act({caseId:dynReady.id,expectedVersion:dynReady.version,key:"dynamic-submit",action:{type:"SUBMIT"}},"CI processor");
  const dynBO=new LifecycleStore(dynLedger,{env:{...env,VD_BO_COMMERCIAL_ACTIVITY_ENABLED:"true",VD_BO_CLAIM_ENABLED:"true"}});
  const sim={caseId:dynDone.id,expectedVersion:dynDone.version,key:"dynamic-activity",action:{type:"SIMULATE_COMMERCIAL_ACTIVITY"}};
  const [d1,d2]=await Promise.all([dynBO.act(sim,"CI operator"),dynBO.act({...sim,key:"dynamic-double-click"},"CI operator")]);
  const dr=d1.operational.commercialActivity.receipt;
  assert.equal(dr.generationMode,"DYNAMIC_V1");assert.match(dr.simulationSeed,/^[a-f0-9]{32}$/);assert.equal(dr.id,d2.operational.commercialActivity.receipt.id);
  assert.equal(dr.recipeDigest,require("../core/fo-operational-actions").fingerprint(dr.generatedRecipe));
  const dynRows=(await pool.query("SELECT s.quantity::int gross,COALESCE((SELECT sum(r.quantity) FROM vd_ops.business_event r WHERE r.workspace_id=e.workspace_id AND r.original_event_id=e.event_id AND r.event_type='RETURN'),0)::int returned,l.funding_minor::int rate FROM vd_ops.eligible_sale s JOIN vd_ops.commercial_line l ON (l.workspace_id,l.commercial_id,l.commercial_revision,l.line_id)=(s.workspace_id,s.commercial_id,s.commercial_revision,s.commercial_line_id) JOIN vd_ops.business_event e ON e.workspace_id=s.workspace_id AND e.eligible_invoice_id=s.invoice_id AND e.eligible_invoice_line_id=s.invoice_line_id AND e.event_type='SALE' WHERE s.workspace_id=$1",[dyn])).rows;
  assert.equal(dynRows.length,1);assert.ok(dynRows[0].gross>=1&&dynRows[0].gross<=2);
  const expected=(dynRows[0].gross-dynRows[0].returned)*dynRows[0].rate;
  assert.equal(d1.operational.commercialActivity.verification.observed.fundingMinor,expected);
  const ds=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:dyn}),{env:{...env,VD_BO_COMMERCIAL_ACTIVITY_ENABLED:"true",VD_BO_CLAIM_ENABLED:"true"}});
  const loaded=await ds.get(dynDone.id);assert.equal(loaded.operational.commercialActivity.receipt.simulationSeed,dr.simulationSeed);
  const da=await ds.act({caseId:loaded.id,expectedVersion:loaded.version,key:"dynamic-claim-check",action:{type:"BO_VALIDATE_CLAIM"}},"CI operator");
  assert.equal(da.operational.boAdmission.status,"READY_FOR_BO_SUBMIT");assert.equal(da.operational.boAdmission.amountMinor,expected);
  const dc=await ds.act({caseId:loaded.id,expectedVersion:da.version,key:"dynamic-claim-submit",action:{type:"SUBMIT"}},"CI reviewer");
  assert.equal(dc.stage,2);assert.equal(dc.operational.boClaim.verification.observed.amountMinor,expected);
  assert.equal((await pool.query("SELECT count(*)::int n FROM vd_ops.bo_claim WHERE workspace_id=$1",[dyn])).rows[0].n,1);
  console.log("PASS dynamic programme activity without recipe, concurrent retry, persisted independent calculation and claim");
  // VR simulator through the lifecycle: vendor evidence only, reviewed actions do the rest.
  const vrBase={...env,VD_BO_COMMERCIAL_ACTIVITY_ENABLED:"true",VD_BO_CLAIM_ENABLED:"true",VD_BO_PAYMENT_MATCH_ENABLED:"true",VD_BO_SETTLEMENT_ENABLED:"true"};
  const vrOff=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:dyn}),{env:vrBase});
  const vrs=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:dyn}),{env:{...vrBase,VD_BO_VENDOR_RESPONSE_ENABLED:"true"}});
  const vreq=(c,key,scenario)=>({caseId:c.id,expectedVersion:c.version,key,action:{type:"SIMULATE_VENDOR_RESPONSE",scenario}});
  await assert.rejects(vrOff.act(vreq(dc,"vr-off","FULL_CREDIT"),"CI vendor desk"),/VENDOR_RESPONSE_SIMULATOR_DISABLED/);
  await assert.rejects(vrs.act(vreq(dc,"vr-nopolicy","FULL_CREDIT"),"CI vendor desk"),/BO_PAYMENT_POLICY_NOT_REGISTERED/);
  await pool.query("UPDATE vd_ops.programme_policy SET config=config||$2::jsonb WHERE workspace_id=$1",[dyn,JSON.stringify({bo_payment_policy:{enabled:true},bo_settlement_policy:{enabled:true,allowSimulatedAP:true,allowDispute:true}})]);
  await assert.rejects(vrs.act(vreq(dc,"vr-auto","FULL_CREDIT"),"CI vendor desk",{automated:true}),/VENDOR_RESPONSE_EXPLICIT_OPERATOR_REQUIRED/);
  await assert.rejects(vrs.act({...vreq(dc,"vr-extra","FULL_CREDIT"),action:{type:"SIMULATE_VENDOR_RESPONSE",scenario:"FULL_CREDIT",amountMinor:1}},"CI vendor desk"),/VENDOR_RESPONSE_EXPLICIT_OPERATOR_REQUIRED/);
  await assert.rejects(vrs.act(vreq(dc,"vr-early","RECOVERY_ACCEPT"),"CI vendor desk"),/VENDOR_RESPONSE_RECOVERY_REQUIRES_VERIFIED_DISPUTE/);
  const [v1,v2]=await Promise.all([vrs.act(vreq(dc,"vr-delayed","DELAYED_CREDIT"),"CI vendor desk"),vrs.act(vreq(dc,"vr-delayed","DELAYED_CREDIT"),"CI vendor desk")]);
  assert.equal(v1.operational.vendorResponses.length,1);assert.equal(v2.operational.vendorResponses.length,1);
  const vd=v1.operational.vendorResponses[0];assert.equal(vd.verification.status,"VERIFIED_VENDOR_RESPONSE");assert.equal(vd.receipt.responseMinor,expected);assert.equal(vd.receipt.credits[0].state,"EXPECTED");
  const vm1=await vrs.act({caseId:dc.id,expectedVersion:v1.version,key:"vr-match-1",action:{type:"BO_MATCH_PREPARE"}},"CI operator");assert.equal(vm1.operational.boPayment.status,"REVIEW");
  const vrel=await vrs.act(vreq(vm1,"vr-release","RELEASE_DELAYED"),"CI vendor desk");assert.equal(vrel.operational.vendorResponses.length,2);
  const vm2=await vrs.act({caseId:dc.id,expectedVersion:vrel.version,key:"vr-match-2",action:{type:"BO_MATCH_PREPARE"}},"CI operator");assert.equal(vm2.operational.boPayment.status,"READY_FOR_MATCH_REVIEW");assert.equal(vm2.operational.boPayment.allocationMinor,expected);
  const vm3=await vrs.act({caseId:dc.id,expectedVersion:vm2.version,key:"vr-match-3",action:{type:"BO_MATCH_SUBMIT"}},"CI finance reviewer");assert.equal(vm3.operational.boMatch.verification.residualMinor,0);
  await assert.rejects(vrs.act(vreq(vm3,"vr-late-full","FULL_CREDIT"),"CI vendor desk"),/VENDOR_RESPONSE_AFTER_MATCH_NOT_ALLOWED/);
  const vs1=await vrs.act({caseId:dc.id,expectedVersion:vm3.version,key:"vr-settle",action:{type:"BO_SETTLEMENT_PREPARE"}},"CI operator");assert.equal(vs1.stage,3);
  const vs2=await vrs.act({caseId:dc.id,expectedVersion:vs1.version,key:"vr-post",action:{type:"BO_SETTLEMENT_SUBMIT"}},"CI reviewer");assert.equal(vs2.operational.boSettlement.verification.status,"VERIFIED_SIMULATED_AP");
  const vs3=await vrs.act({caseId:dc.id,expectedVersion:vs2.version,key:"vr-close",action:{type:"BO_CLOSE_SIMULATED"}},"CI reviewer");assert.equal(vs3.stage,4);
  const vbal=(await pool.query("SELECT sum(amount_minor)::bigint a,sum(allocated_minor)::bigint u,sum(unallocated_minor)::bigint r FROM vd_ops.bo_fund_balance WHERE workspace_id=$1 AND credit_id LIKE 'VR-%'",[dyn])).rows[0];
  assert.deepEqual([Number(vbal.a),Number(vbal.u),Number(vbal.r)],[expected,expected,0]);
  console.log("PASS lifecycle vendor response simulator: gated, explicit, idempotent, delayed then released, reviewed match and closure conserve funds");
  }

  const ledger=new PostgresCaseLedger(pool,{workspaceId:"qa_fo_ok"});await seed(ledger);
  const service=makeService(ledger,{missing:true}),first=await deliver(ledger,"mail-missing",false);
  assert.equal(first.caseStatus,"INTAKE_HOLD");
  const held=await service.intakeOperational({caseId:first.caseId,messageId:first.messageId},"CI processor");assert.equal(held.operational.status,"HELD");
  assert.equal(held.pendingClarification.status,"PREPARED_NOT_SENT");
  const next=await deliver(ledger,"mail-corrected",true);assert.equal(next.caseId,first.caseId);
  const ready=await service.intakeOperational({caseId:next.caseId,messageId:next.messageId},"CI processor");
  assert.equal(ready.operational.status,"READY_FOR_EXISTING_EXECUTION_GATE");assert.equal(ready.messages.length,2);
  assert.equal(ready.operational.validation.control.fundingMinor,2000);
  assert.equal((await pool.query("SELECT status FROM public.vd_cases WHERE workspace_id=$1 AND case_id=$2",[ledger.workspace,ready.id])).rows[0].status,"OPEN");
  const action={caseId:ready.id,expectedVersion:ready.version,key:"submit-ci",action:{type:"SUBMIT"}};
  const calls=await Promise.allSettled([service.act(action,"CI processor"),service.act({...action,key:"submit-racing"},"CI processor")]);
  assert.ok(calls.some(x=>x.status==="fulfilled"));
  const restarted=makeService(new PostgresCaseLedger(pool,{workspaceId:ledger.workspace})),done=await restarted.get(ready.id);
  assert.equal(done.stage,1);assert.equal(done.operational.verification.verificationStatus,"PASS");assert.equal(done.sold,0);
  const counts=await pool.query("SELECT (SELECT count(*)::int FROM vd_ops.operational_transaction WHERE workspace_id=$1) AS tx,(SELECT count(*)::int FROM vd_ops.verification_receipt WHERE workspace_id=$1 AND status='PASS') AS verified,(SELECT count(*)::int FROM vd_ops.eligible_sale WHERE workspace_id=$1) AS sales",[ledger.workspace]);
  assert.deepEqual(counts.rows[0],{tx:1,verified:1,sales:0});
  const verify=await pool.query("SELECT state,current_revision FROM vd_ops.operational_request WHERE workspace_id=$1 AND request_id='RQ'",[ledger.workspace]);assert.deepEqual(verify.rows[0],{state:"VERIFIED_LOADED",current_revision:2});
  // Independent registered fictional recipe; FO output alone never generates sales.
  const activityService=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:ledger.workspace}),{env:{...env,VD_BO_COMMERCIAL_ACTIVITY_ENABLED:"true"}});
  const activityRequest={caseId:done.id,expectedVersion:done.version,key:"activity-ci",action:{type:"SIMULATE_COMMERCIAL_ACTIVITY"}};
  await assert.rejects(restarted.act(activityRequest,"CI operator"),/COMMERCIAL_ACTIVITY_DISABLED/);
  await assert.rejects(activityService.act(activityRequest,"CI operator",{automated:true}),/EXPLICIT_OPERATOR_REQUIRED/);
  await assert.rejects(activityService.act({...activityRequest,action:{type:"SIMULATE_COMMERCIAL_ACTIVITY",quantity:100}},"CI operator"),/EXPLICIT_OPERATOR_REQUIRED/);
  await assert.rejects(activityService.act(activityRequest,"CI operator"),/ACTIVITY_RECIPE_NOT_REGISTERED/);
  const recipe={id:"GENERIC-SALES-1",revision:1,enabled:true,kind:"SALE",claimOrigin:"BACK_OFFICE",reportingRequired:true,requestRef:"RQ",programmeId:"P",entityId:"E",resellerId:"R",endUserId:null,currency:"GBP",date:"2026-12-18",lines:[{lineId:"L1",vpn:"VPN",quantity:2,returnQuantity:1,returnDate:"2026-12-19",reported:true,ediRef:"EDI-CI"}]};
  await ledger._tx(async db=>{
   await db.query("INSERT INTO vd_ops.business_entity(workspace_id,entity_id,country_code,branch_code,label) VALUES($1,'E','GB','001','Generic fictional entity')",[ledger.workspace]);
   await db.query("UPDATE vd_ops.programme_policy SET config=config||$2::jsonb WHERE workspace_id=$1",[ledger.workspace,JSON.stringify({commercial_activity_recipes:{RQ:{...recipe,lines:[{...recipe.lines[0],quantity:3}]}}})]);
  });
  await assert.rejects(activityService.act(activityRequest,"CI operator"),/ACTIVITY_LINE_CAP_EXCEEDED/);
  assert.equal((await pool.query("SELECT count(*)::int n FROM vd_ops.eligible_sale WHERE workspace_id=$1",[ledger.workspace])).rows[0].n,0);
  await ledger._tx(async db=>db.query("UPDATE vd_ops.programme_policy SET config=config||$2::jsonb WHERE workspace_id=$1",[ledger.workspace,JSON.stringify({commercial_activity_recipes:{RQ:recipe}})]));
  const outcomes=await Promise.all([activityService.act(activityRequest,"CI operator"),activityService.act({...activityRequest,key:"repeat-click"},"CI operator")]);
  for(const out of outcomes){assert.equal(out.stage,1);assert.equal(out.operational.commercialActivity.verification.status,"EVIDENCE_READY_FOR_BO");assert.equal(out.operational.commercialActivity.verification.observed.netQuantity,1);assert.equal(out.operational.commercialActivity.verification.observed.fundingMinor,1000);assert.equal(out.operational.commercialActivity.verification.canPrepareClaim,false);}
  const post=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:ledger.workspace}),{env:{...env,VD_BO_COMMERCIAL_ACTIVITY_ENABLED:"true"}}),current=await post.get(done.id);
  assert.equal(current.operational.commercialActivity.receipt.id,outcomes[0].operational.commercialActivity.receipt.id);
  assert.equal(current.operational.commercialActivity.verification.verified,true);
  const business=(await pool.query("SELECT (SELECT count(*)::int FROM vd_ops.eligible_sale WHERE workspace_id=$1) sales,(SELECT count(*)::int FROM vd_ops.business_event WHERE workspace_id=$1) events,(SELECT count(*)::int FROM vd_ops.bo_claim WHERE workspace_id=$1) claims,(SELECT count(*)::int FROM vd_ops.bo_credit_note WHERE workspace_id=$1) credits,(SELECT consumed_quantity::int FROM vd_ops.commercial_revision WHERE workspace_id=$1 AND commercial_id='B' AND revision=1) consumed",[ledger.workspace])).rows[0];
  assert.deepEqual(business,{sales:1,events:3,claims:0,credits:0,consumed:2});
  await assert.rejects(post.act({caseId:current.id,expectedVersion:current.version,key:"premature-bo",action:{type:"SUBMIT"}},"CI operator"),/LIFECYCLE_ACTION_BLOCKED|Independent eligible sales|claim/i);
  console.log("PASS connected commercial activity, exact entitlement, concurrent repeat, restart and no premature claim");
  const boEnv={...env,VD_BO_COMMERCIAL_ACTIVITY_ENABLED:"true",VD_BO_CLAIM_ENABLED:"true"};
  const bo=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:ledger.workspace}),{env:boEnv});
  const admission={caseId:current.id,expectedVersion:current.version,key:"bo-check",action:{type:"BO_VALIDATE_CLAIM"}};
  await assert.rejects(post.act(admission,"CI operator"),/BO_CLAIM_ENGINE_DISABLED/);
  await assert.rejects(bo.act(admission,"CI operator",{automated:true}),/BO_CLAIM_EXPLICIT_OPERATOR_REQUIRED/);
  const noPolicy=await bo.act(admission,"CI operator");assert.equal(noPolicy.operational.boAdmission.status,"HELD");assert.equal(noPolicy.operational.boAdmission.code,"BO_CLAIM_POLICY_NOT_REGISTERED");
  await ledger._tx(async db=>db.query("UPDATE vd_ops.programme_policy SET config=config||$2::jsonb WHERE workspace_id=$1",[ledger.workspace,JSON.stringify({bo_claim_policy:{enabled:true,origin:"BACK_OFFICE",claimType:"DEBIT",reportingRequired:true}})]));
  const preparedClaim=await bo.act({...admission,expectedVersion:noPolicy.version,key:"bo-check-authorized"},"CI operator");
  assert.equal(preparedClaim.operational.boAdmission.status,"READY_FOR_BO_SUBMIT",JSON.stringify(preparedClaim.operational.boAdmission));
  assert.equal(preparedClaim.operational.boAdmission.quantity,1);assert.equal(preparedClaim.operational.boAdmission.amountMinor,1000);
  assert.equal((await pool.query("SELECT count(*)::int n FROM vd_ops.bo_claim WHERE workspace_id=$1",[ledger.workspace])).rows[0].n,0);
  const submitClaim={caseId:current.id,expectedVersion:preparedClaim.version,key:"bo-submit",action:{type:"SUBMIT"}};
  await assert.rejects(bo.act(submitClaim,"CI reviewer",{automated:true}),/EXPLICIT_OPERATOR_REQUIRED/);
  await ledger._tx(async db=>db.query("UPDATE vd_ops.programme_policy SET config=jsonb_set(config,'{bo_claim_policy,enabled}','false'::jsonb) WHERE workspace_id=$1",[ledger.workspace]));
  await assert.rejects(bo.act(submitClaim,"CI reviewer"),/BO_CLAIM_POLICY_NOT_REGISTERED/);
  await ledger._tx(async db=>db.query("UPDATE vd_ops.programme_policy SET config=jsonb_set(config,'{bo_claim_policy,enabled}','true'::jsonb) WHERE workspace_id=$1",[ledger.workspace]));
  const claimRuns=await Promise.all([bo.act(submitClaim,"CI reviewer"),bo.act({...submitClaim,key:"bo-repeat"},"CI reviewer")]);
  for(const r of claimRuns){assert.equal(r.operational.boClaim.verification.status,"VERIFIED_CLAIM",JSON.stringify(r.operational.boClaim));assert.equal(r.operational.boClaim.verification.observed.amountMinor,1000);assert.equal(r.operational.boClaim.verification.canPost,false);assert.equal(r.stage,2);assert.equal(r.queue,'Collection');}
  const claimId=claimRuns[0].operational.boClaim.receipt.claimId;
  const boRestart=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:ledger.workspace}),{env:boEnv});
  const persisted=await boRestart.get(current.id);assert.equal(persisted.operational.boClaim.receipt.claimId,claimId);assert.equal(persisted.operational.boClaim.verification.verified,true);
  const admissionAdapter=require("../core/bo-claim-admission");
  const loaded=await admissionAdapter.loadClaim(pool,{workspace:ledger.workspace,claimId,reportingRequired:true});
  assert.equal(loaded.claim.origin,"BACK_OFFICE");assert.equal(loaded.amountMinor,1000);assert.equal(loaded.quantity,1);
  const wait=await admissionAdapter.loadPayments(pool,{workspace:ledger.workspace,claim:loaded});assert.equal(wait.status,"WAIT_PAYMENT_EVIDENCE");assert.equal(wait.observedPaidMinor,null);assert.equal(wait.canDispute,false);
  await assert.rejects(ledger._tx(db=>admissionAdapter.prepareConnected(db,{workspace:ledger.workspace,caseId:current.id,actionId:current.operational.execution.actionId,mode:"ISOLATED_TEST",receipt:current.operational.commercialActivity.receipt})),/BO_DUPLICATE_CLAIM_ENTITLEMENT/);
  const actual=(await pool.query("SELECT (SELECT count(*)::int FROM vd_ops.bo_claim WHERE workspace_id=$1) claims,(SELECT count(*)::int FROM vd_ops.bo_claim_line WHERE workspace_id=$1) lines,(SELECT count(*)::int FROM vd_ops.bo_credit_note WHERE workspace_id=$1) credits,(SELECT count(*)::int FROM vd_ops.bo_allocation WHERE workspace_id=$1) allocations",[ledger.workspace])).rows[0];
  assert.deepEqual(actual,{claims:1,lines:1,credits:0,allocations:0});
  console.log("PASS independent BO claim admission, missing policy hold, reviewed submit, idempotent verified claim and wait for payment");
  const matchEnv={...boEnv,VD_BO_PAYMENT_MATCH_ENABLED:"true"};
  const matchService=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:ledger.workspace}),{env:matchEnv});
  const paymentCheck={caseId:current.id,expectedVersion:persisted.version,key:"match-prepare",action:{type:"BO_MATCH_PREPARE"}};
  await assert.rejects(boRestart.act(paymentCheck,"CI operator"),/BO_PAYMENT_MATCH_DISABLED/);
  await assert.rejects(matchService.act(paymentCheck,"CI operator"),/BO_PAYMENT_POLICY_NOT_REGISTERED/);
  await ledger._tx(async db=>{
   const w=ledger.workspace;
   await db.query("UPDATE vd_ops.programme_policy SET config=config||$2::jsonb WHERE workspace_id=$1",[w,JSON.stringify({bo_payment_policy:{enabled:true}})]);
   await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,observed_at) VALUES($1,'PAY-EV','PAYMENT_REPORT','fictional-payment-ci',1,now()),($1,'CN-EV','CREDIT_NOTE','fictional-credit-ci',1,now())",[w]);
   await db.query("INSERT INTO vd_ops.bo_credit_note(workspace_id,credit_id,vendor_id,entity_id,credit_reference,vendor_reference,credit_date,currency,amount_minor,source_evidence_id,state) VALUES($1,'CN-CI','V','E','CN-CI',$2,'2026-12-20','GBP',1000,'CN-EV','RECEIVED')",[w,loaded.claim.vendor_reference]);
   await db.query("INSERT INTO vd_ops.bo_payment_report(workspace_id,report_id,vendor_id,entity_id,period_start,period_end,source_evidence_id,status) VALUES($1,'PAY-CI','V','E','2026-12-01','2026-12-31','PAY-EV','COMPLETE')",[w]);
   await db.query("INSERT INTO vd_ops.bo_payment_line(workspace_id,report_id,line_id,credit_id,vendor_reference,invoice_number,vpn,paid_quantity,currency,paid_minor) VALUES($1,'PAY-CI','L1','CN-CI',$2,$3,$4,1,'GBP',1000)",[w,loaded.claim.vendor_reference,loaded.lines[0].invoice,loaded.lines[0].vpn]);
  });
  const pmt=await matchService.act(paymentCheck,"CI operator");assert.equal(pmt.operational.boPayment.status,"READY_FOR_MATCH_REVIEW");assert.equal(pmt.operational.boPayment.allocationMinor,1000);
  const matchAction={caseId:current.id,expectedVersion:pmt.version,key:"match-submit",action:{type:"BO_MATCH_SUBMIT"}};
  await assert.rejects(matchService.act(matchAction,"CI operator",{automated:true}),/BO_MATCH_EXPLICIT_OPERATOR_REQUIRED/);
  const matches=await Promise.all([matchService.act(matchAction,"CI finance reviewer"),matchService.act({...matchAction,key:"match-repeat"},"CI finance reviewer")]);
  for(const m of matches){assert.equal(m.operational.boMatch.verification.status,"VERIFIED_SIMULATED_MATCH");assert.equal(m.operational.boMatch.verification.matchedMinor,1000);assert.equal(m.operational.boMatch.verification.residualMinor,0);assert.equal(m.operational.boMatch.verification.canPostAP,false);}
  const fund=await pool.query("SELECT allocated_minor,unallocated_minor FROM vd_ops.bo_fund_balance WHERE workspace_id=$1 AND credit_id='CN-CI'",[ledger.workspace]);assert.deepEqual(fund.rows[0],{allocated_minor:"1000",unallocated_minor:"0"});
  assert.equal((await pool.query("SELECT count(*)::int n FROM vd_ops.bo_allocation WHERE workspace_id=$1",[ledger.workspace])).rows[0].n,1);
  const final=await matchService.get(current.id);assert.equal(final.operational.boMatch.verification.verified,true);assert.equal(final.stage,2);assert.equal(final.queue,'Collection');
  console.log("PASS connected BO payment evidence, reviewed matching, concurrent replay and committed fund balance");
  const settleEnv={...matchEnv,VD_BO_SETTLEMENT_ENABLED:"true"};
  const settleService=new LifecycleStore(new PostgresCaseLedger(pool,{workspaceId:ledger.workspace}),{env:settleEnv});
  const settlementAction={caseId:current.id,expectedVersion:final.version,key:"settle-prepare",action:{type:"BO_SETTLEMENT_PREPARE"}};
  await assert.rejects(matchService.act(settlementAction,"CI operator"),/BO_SETTLEMENT_DISABLED/);
  await assert.rejects(settleService.act(settlementAction,"CI operator"),/BO_SETTLEMENT_POLICY_NOT_REGISTERED/);
  await ledger._tx(db=>db.query("UPDATE vd_ops.programme_policy SET config=config||$2::jsonb WHERE workspace_id=$1",[ledger.workspace,JSON.stringify({bo_settlement_policy:{enabled:true,allowSimulatedAP:true,allowDispute:true}})]));
  await assert.rejects(settleService.act({...settlementAction,action:{type:"BO_CLOSE_SIMULATED"}},"CI reviewer"),/BO_AP_VERIFICATION_REQUIRED/);
  const settlementPlan=await settleService.act(settlementAction,"CI operator");assert.equal(settlementPlan.stage,3);assert.equal(settlementPlan.queue,"AP Posting");assert.equal(settlementPlan.operational.boSettlementPlan.status,"READY_FOR_SIMULATED_AP");
  const posting={caseId:current.id,expectedVersion:settlementPlan.version,key:"post-sim",action:{type:"BO_SETTLEMENT_SUBMIT"}};
  await assert.rejects(settleService.act(posting,"CI reviewer",{automated:true}),/BO_SETTLEMENT_EXPLICIT_REVIEW_REQUIRED/);
  const posts=await Promise.all([settleService.act(posting,"CI reviewer"),settleService.act({...posting,key:"post-repeat"},"CI reviewer")]);
  for(const p of posts){assert.equal(p.operational.boSettlement.verification.status,"VERIFIED_SIMULATED_AP");assert.equal(p.queue,"Reconciliation");assert.equal(p.stage,3);}
  const closure={caseId:current.id,expectedVersion:posts[0].version,key:"close-sim",action:{type:"BO_CLOSE_SIMULATED"}};
  const closed=await settleService.act(closure,"CI reviewer");assert.equal(closed.stage,4);assert.equal(closed.operational.boSettlement.closure.status,"CLOSED_SIMULATED");
  const replay=await settleService.act(closure,"CI reviewer");assert.equal(replay.operational.boSettlement.closure.apReceipt,closed.operational.boSettlement.closure.apReceipt);
  assert.equal((await pool.query("SELECT state FROM vd_ops.bo_claim WHERE workspace_id=$1 AND claim_id=$2",[ledger.workspace,claimId])).rows[0].state,"CLOSED");
  assert.equal((await pool.query("SELECT status FROM vd_cases WHERE workspace_id=$1 AND case_id=$2",[ledger.workspace,current.id])).rows[0].status,"CLOSED");
  console.log("PASS connected zero-residual simulated AP, independent verification, reconciliation and idempotent closure");

  const other=new PostgresCaseLedger(pool,{workspaceId:"qa_fo_partial"});await seed(other);const failure=makeService(other,{partial:true}),mail=await deliver(other,"mail-partial");
  const c=await failure.intakeOperational({caseId:mail.caseId,messageId:mail.messageId},"CI processor");
  const failed=await failure.act({caseId:c.id,expectedVersion:c.version,key:"partial-ci",action:{type:"SUBMIT"}},"CI processor");
  assert.equal(failed.stage,0);assert.equal(failed.operational.status,"VERIFICATION_FAILED");
  assert.equal((await pool.query("SELECT status FROM vd_ops.verification_receipt WHERE workspace_id=$1",[other.workspace])).rows[0].status,"FAIL");

  assert.equal(failed.operational.verification.observed.retryEligible,true);
  const recovery=makeService(new PostgresCaseLedger(pool,{workspaceId:other.workspace}));
  const retry={caseId:c.id,expectedVersion:failed.version,key:"retry-ci",action:{type:"OPERATIONAL_RETRY_LOAD",reason:"Reviewed original failed load lines"}};
  await assert.rejects(recovery.act(retry,"CI processor",{automated:true}),/LOAD_RETRY_REVIEW_REQUIRED/);
  const recovered=await recovery.act(retry,"CI processor");
  assert.equal(recovered.stage,1);assert.equal(recovered.operational.verification.verificationStatus,"PASS");
  assert.equal(recovered.operational.loadRetries.length,1);
  const recoveredReplay=await recovery.act(retry,"CI processor");
  assert.equal(recoveredReplay.operational.verification.verificationId,recovered.operational.verification.verificationId);
  await assert.rejects(recovery.act({...retry,action:{...retry.action,reason:"Different reason recorded"}},"CI processor"),/CONFLICTING_LOAD_RETRY/);
  assert.deepEqual((await pool.query("SELECT status FROM vd_ops.verification_receipt WHERE workspace_id=$1 ORDER BY verification_id",[other.workspace])).rows.map(x=>x.status),["FAIL","PASS"]);
  assert.equal((await pool.query("SELECT count(*)::int n FROM vd_ops.operational_transaction WHERE workspace_id=$1",[other.workspace])).rows[0].n,1);
  console.log("PASS FO failed line explicit recovery, immutable prior receipt, replay and automation hold");

  // Route variants use generic, independently seeded records in fresh isolated workspaces.
  // The earlier restricted vendor fixture oracles remain separate; these certify runtime route integration.
  for(const [suffix,route,queue] of [["socop","APPROVE_SOCOP","BID"],["acop","AMEND_CREATE_ACOP","BID"],["preload","APPROVE_UPLOAD","PRELOAD"],["preload-bg","APPROVE_UPLOAD","PRELOAD"]]){
   const l=new PostgresCaseLedger(pool,{workspaceId:"qa_fo_"+suffix});await seed(l);
   const typed=structuredClone(extracted),cfg={fictional_config:true,activation_scope:"ISOLATED_ADAPTER_TEST_ONLY",eu_rule:"BLANK"};
   if(route!=="APPROVE_UPLOAD"){
    cfg.pricing_source="Approved amount";
    typed.lines[0].sourceValues={"Approved amount":{value:1000},"Other amount":{value:2000}};
   }
   if(route==="AMEND_CREATE_ACOP")cfg.cop_config={type:"GENERIC",scope:"FULL",combinability:"STANDARD",priority:false,auto_approve_preload:true,final_load_required:true};
   if(route==="APPROVE_UPLOAD"){
    cfg.background_line_limit=100;cfg.warning_percent=50;
    typed.fields.promotion_id={value:"PROMO"};
   }
   await l._tx(async db=>{
    const w=l.workspace;
    await db.query("UPDATE vd_ops.programme_policy SET route=$2,entry_queue=$3,config=$4::jsonb WHERE workspace_id=$1",[w,route,queue,JSON.stringify(cfg)]);
    await db.query("UPDATE vd_ops.operational_request SET queue=$2 WHERE workspace_id=$1",[w,queue]);
    if(route!=="APPROVE_UPLOAD")await db.query("UPDATE vd_ops.authorization_line SET source_values_minor=$2::jsonb WHERE workspace_id=$1",[w,JSON.stringify({"Approved amount":1000,"Other amount":2000})]);
    if(suffix==="preload-bg"){
     await db.query("INSERT INTO vd_ops.product(workspace_id,sku) SELECT $1,'SKU'||n FROM generate_series(2,101) n",[w]);
     await db.query("INSERT INTO vd_ops.product_mapping(workspace_id,mapping_id,vendor_id,country_code,vpn,sku,revision,valid_from,valid_to) SELECT $1,'MAP'||n,'V','GB','VPN'||n,'SKU'||n,1,'2020-01-01','2099-12-31' FROM generate_series(2,101) n",[w]);
     await db.query("INSERT INTO vd_ops.product_price(workspace_id,mapping_id,currency,revision,base_minor,valid_from,valid_to) SELECT $1,'MAP'||n,'GBP',1,10000,'2020-01-01','2099-12-31' FROM generate_series(2,101) n",[w]);
     await db.query("INSERT INTO vd_ops.authorization_line(workspace_id,approval_ref,approval_revision,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) SELECT $1,'A',1,'L'||n,'MAP'||n,'SKU'||n,2,'GBP',10000,1000 FROM generate_series(2,101) n",[w]);
     await db.query("INSERT INTO vd_ops.commercial_line(workspace_id,commercial_id,commercial_revision,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) SELECT $1,'B',1,'L'||n,'MAP'||n,'SKU'||n,2,'GBP',10000,1000 FROM generate_series(2,101) n",[w]);
     await db.query("INSERT INTO vd_ops.request_line(workspace_id,request_id,request_revision,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) SELECT $1,'RQ',1,'L'||n,'MAP'||n,'SKU'||n,2,'GBP',10000,1000 FROM generate_series(2,101) n",[w]);
     await db.query("UPDATE vd_ops.commercial_revision SET cap_quantity=202 WHERE workspace_id=$1",[w]);
     for(let n=2;n<=101;n++)typed.lines.push({fields:Object.fromEntries(Object.entries({line_id:"L"+n,vpn:"VPN"+n,quantity:2,base:10000,funding:1000,currency:"GBP"}).map(([k,value])=>[k,{value}])),sourceValues:{}});
    }
    if(route==="APPROVE_UPLOAD"){
     await db.query("UPDATE vd_ops.commercial_revision SET auto_bid=true WHERE workspace_id=$1",[w]);
     await db.query("INSERT INTO vd_ops.promotion(workspace_id,promotion_id,commercial_id,commercial_revision,state) VALUES($1,'PROMO','B',1,'EXISTING_NOT_FINAL_LOADED')",[w]);
     await db.query("INSERT INTO vd_ops.promotion_line(workspace_id,promotion_id,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) SELECT workspace_id,'PROMO',line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor FROM vd_ops.authorization_line WHERE workspace_id=$1",[w]);
    }
   });
   const svc=makeService(l,{typed}),msg=await deliver(l,"mail-"+suffix);
   const prepared=await svc.intakeOperational({caseId:msg.caseId,messageId:msg.messageId},"CI processor");
   assert.equal(prepared.operational.status,"READY_FOR_EXISTING_EXECUTION_GATE",JSON.stringify(prepared.operational.validation?.checks?.filter(x=>!["PASS","NA"].includes(x.result))||prepared.operational.code));
   const req={caseId:prepared.id,expectedVersion:prepared.version,key:"submit-"+suffix,action:{type:"SUBMIT"}};
   let done=await svc.act(req,"CI processor");
   if(suffix==="preload-bg"){
    assert.equal(done.stage,0);assert.equal(done.operational.status,"LOAD_PENDING");
    assert.equal(done.operational.verification.verificationStatus,"PENDING");
    assert.equal(done.operational.verification.observed.pendingLines,101);
    const bgRetry={caseId:done.id,expectedVersion:done.version,key:"complete-bg",action:{type:"OPERATIONAL_RETRY_LOAD",reason:"Reviewed pending fictional background job"}};
    done=await makeService(new PostgresCaseLedger(pool,{workspaceId:l.workspace})).act(bgRetry,"CI processor");
    assert.equal(done.operational.loadRetries[0].completedLines,101);
    assert.deepEqual((await pool.query("SELECT status FROM vd_ops.verification_receipt WHERE workspace_id=$1 ORDER BY verification_id",[l.workspace])).rows.map(x=>x.status),["PENDING","PASS"]);
    console.log("PASS integrated 101-line background pending, restart and reviewed completion");
   }
   assert.equal(done.stage,1,JSON.stringify(done.operational.verification));assert.equal(done.operational.verification.verificationStatus,"PASS");assert.equal(done.sold,0);
   assert.equal(done.operational.execution.result.route,route);
   assert.equal(done.operational.execution.result.commercialRevision,route==="APPROVE_UPLOAD"?1:2);
   const observed=(await pool.query("SELECT (SELECT count(*)::int FROM vd_ops.operational_transaction WHERE workspace_id=$1) tx,(SELECT count(*)::int FROM vd_ops.verification_receipt WHERE workspace_id=$1 AND status='PASS') receipts,(SELECT count(*)::int FROM vd_ops.operational_request WHERE workspace_id=$1 AND parent_request_id IS NOT NULL) children,(SELECT count(*)::int FROM vd_ops.load_line WHERE workspace_id=$1) loads,(SELECT count(*)::int FROM vd_ops.eligible_sale WHERE workspace_id=$1) sales",[l.workspace])).rows[0];
   assert.deepEqual(observed,{tx:1,receipts:1,children:route==="AMEND_CREATE_ACOP"?1:0,loads:route==="APPROVE_SOCOP"?0:suffix==="preload-bg"?101:1,sales:0});
   const replay=await svc.act(req,"CI processor");assert.equal(replay.operational.verification.actionId,done.operational.verification.actionId);
   console.log("PASS integrated generic FO route "+route);
  }
 }finally{
  if(pool)await pool.end();
  // Only the fresh, process-scoped, explicitly local CI database is removed.
  if(pool)await admin.query("DROP DATABASE "+name);
  await admin.end();
 }
});
