"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const enabled=process.env.VD_FO_CI_DISPOSABLE==="true"&&!!process.env.VD_CI_DATABASE_URL;
test("BO additive migration and generic source seed coexist with original operational schema",{skip:!enabled},async()=>{
 const url=new URL(process.env.VD_CI_DATABASE_URL);
 assert.ok(["localhost","127.0.0.1","::1"].includes(url.hostname));
 const {Pool}=require("pg"),admin=new Pool({connectionString:url.toString()}),name="bo_ci_"+process.pid;
 let pool,created=false;
 try{
  await admin.query("CREATE DATABASE "+name);created=true;url.pathname="/"+name;pool=new Pool({connectionString:url.toString()});
  const migrations=["001_unified_case_ledger.sql","003_gmail_attachment_intake.sql","fo03_operational_schema_v1.sql","fo03_operational_actions_v1.sql","bo03_operational_extension_v1.sql","bo03_generic_reference_seed_v1.sql","ops_reference_clone_v1.sql"];
  for(const f of migrations)await pool.query(fs.readFileSync(path.join(__dirname,"../db",f),"utf8"));
  const w="bo03-generic-reference-v1",q=async s=>(await pool.query(s,[w])).rows;
  assert.equal((await pool.query("SELECT count(*)::int n FROM information_schema.tables WHERE table_schema='vd_ops' AND table_type='BASE TABLE'")).rows[0].n,43);
  assert.equal((await pool.query("SELECT count(*)::int n FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='vd_ops' AND NOT c.convalidated")).rows[0].n,0);
  const [line]=await q("SELECT s.invoice_number,s.quantity-r.quantity AS net_qty,(s.quantity-r.quantity)*s.funding_minor AS entitled,l.amount_minor FROM vd_ops.business_event s JOIN vd_ops.business_event r ON r.workspace_id=s.workspace_id AND r.original_event_id=s.event_id JOIN vd_ops.bo_claim_line l ON l.workspace_id=s.workspace_id AND l.event_id=s.event_id WHERE s.workspace_id=$1 AND r.event_type='RETURN'");
  assert.deepEqual(line,{invoice_number:"000123",net_qty:"75",entitled:"150000",amount_minor:"150000"});
  const [paid]=await q("SELECT sum(p.paid_minor) paid,count(DISTINCT credit_id)::int credits FROM vd_ops.bo_payment_line p WHERE workspace_id=$1");
  assert.deepEqual(paid,{paid:"130000",credits:2});
  const funds=await q("SELECT credit_id,allocated_minor,unallocated_minor FROM vd_ops.bo_fund_balance WHERE workspace_id=$1 ORDER BY credit_id");
  assert.deepEqual(funds,[{credit_id:"CN1",allocated_minor:"0",unallocated_minor:"100000"},{credit_id:"CN2",allocated_minor:"0",unallocated_minor:"30000"},{credit_id:"CN3",allocated_minor:"0",unallocated_minor:"40000"}]);
  assert.equal((await q("SELECT count(*)::int n FROM vd_ops.bo_claim WHERE workspace_id=$1 AND vendor_reference='REF-NO-CLAIM'"))[0].n,0);
  assert.equal((await q("SELECT count(*)::int n FROM public.vd_cases WHERE workspace_id=$1"))[0].n,0);
  assert.equal((await q("SELECT count(*)::int n FROM vd_ops.programme WHERE workspace_id=$1 AND active"))[0].n,0);
  // Invalid source linkage cannot be accepted; no financial actions are performed.
  await assert.rejects(pool.query("INSERT INTO vd_ops.bo_claim_line(workspace_id,claim_id,line_id,event_id,amount_minor,source_evidence_id) VALUES($1,'CLAIM1','BAD','NONEXISTENT',1,'EV-CLAIM')",[w]),e=>e.code==="23503");
  assert.equal((await q("SELECT count(*)::int n FROM vd_ops.bo_claim_line WHERE workspace_id=$1"))[0].n,1);
  const cloned=(await pool.query("SELECT vd_ops.clone_demo_reference($1,'bo-reset-ci') AS receipt",[w])).rows[0].receipt;
  assert.equal(cloned.activation,false);assert.equal(cloned.counts.bo_credit_note,3);assert.equal(cloned.counts.bo_claim,1);
  const copy=await pool.query("SELECT credit_id,allocated_minor,unallocated_minor FROM vd_ops.bo_fund_balance WHERE workspace_id='bo-reset-ci' ORDER BY credit_id");
  assert.deepEqual(copy.rows,funds);
  await assert.rejects(pool.query("SELECT vd_ops.clone_demo_reference($1,'bo-reset-ci')",[w]),/RESET_TARGET_ALREADY_EXISTS/);
  assert.equal((await q("SELECT count(*)::int n FROM vd_ops.bo_credit_note WHERE workspace_id=$1"))[0].n,3);
  const {LifecycleStore}=require("../core/lifecycle-store"),{PostgresCaseLedger}=require("../core/postgres-case-ledger");
  const ledger=new PostgresCaseLedger(pool,{workspaceId:"bo-reset-ci"});
  const env={VD_FO_OPERATIONAL_ENABLED:"true",VD_FO_OPERATIONAL_MODE:"ISOLATED_TEST",VD_LIFECYCLE_INTAKE_MODE:"PM_GTM_MAIL",VD_FO_REFERENCE_WORKSPACE:w};
  await assert.rejects(new LifecycleStore(ledger,{env}).reset("CI supervisor"),/REFERENCE_RESET_NOT_CONFIGURED/);
  const result=await new LifecycleStore(ledger,{env:{...env,VD_FO_REFERENCE_RESET_ENABLED:"true"}}).reset("CI supervisor");
  assert.equal(result.mode,"OPERATIONAL_REFERENCE_PREPARED");assert.equal(result.requiresWorkspaceActivation,true);assert.equal(result.currentWorkspacePreserved,true);assert.equal(result.archived,0);
  assert.equal(result.reference.source,w);assert.equal(result.reference.counts.bo_credit_note,3);assert.equal(result.reference.activation,false);
  assert.equal(ledger.workspace,"bo-reset-ci");
  const preserved=await pool.query("SELECT credit_id,allocated_minor,unallocated_minor FROM vd_ops.bo_fund_balance WHERE workspace_id=$1 ORDER BY credit_id",[ledger.workspace]);
  assert.deepEqual(preserved.rows,funds);
  console.log("PASS BO migration, source/fund readback and configured supervisor non-destructive reference preparation");
 }finally{
  if(pool)await pool.end();
  if(created)await admin.query("DROP DATABASE "+name);
  await admin.end();
 }
});
