"use strict";
// VR01-VR11 against a disposable local PostgreSQL: the simulator's vendor-side inputs are
// consumed by the existing reviewed matching, settlement and recovery adapters unchanged.
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const enabled=process.env.VD_FO_CI_DISPOSABLE==="true"&&!!process.env.VD_CI_DATABASE_URL;
test("Dynamic vendor response simulator drives reviewed matching, dispute and recovery without allocating itself",{skip:!enabled},async()=>{
 const url=new URL(process.env.VD_CI_DATABASE_URL);
 assert.ok(["localhost","127.0.0.1","::1"].includes(url.hostname),"disposable local database required");
 const {Pool}=require("pg"),admin=new Pool({connectionString:url.toString()}),name="vr_ci_"+process.pid;
 let pool,created=false;
 try{
  await admin.query("CREATE DATABASE "+name);created=true;url.pathname="/"+name;pool=new Pool({connectionString:url.toString()});
  for(const f of ["001_unified_case_ledger.sql","003_gmail_attachment_intake.sql","fo03_operational_schema_v1.sql","fo03_operational_actions_v1.sql","bo03_operational_extension_v1.sql","bo03_generic_reference_seed_v1.sql","ops_reference_clone_v1.sql"])await pool.query(fs.readFileSync(path.join(__dirname,"../db",f),"utf8"));
  const vr=require("../core/bo-vendor-response"),matching=require("../core/bo-payment-matching"),settlement=require("../core/bo-settlement"),response=require("../core/bo-recovery-response");
  const tx=async fn=>{const c=await pool.connect();try{await c.query("BEGIN");const r=await fn(c);await c.query("COMMIT");return r;}catch(e){await c.query("ROLLBACK");throw e;}finally{c.release();}};
  const today="2026-12-17",actor="CI vendor desk";
  // Fresh workspace per scenario: the generic claim CLAIM1 (75 units at 2000) with no vendor payment yet.
  const fresh=async ws=>{await pool.query("SELECT vd_ops.clone_demo_reference('bo03-generic-reference-v1',$1)",[ws]);await pool.query("DELETE FROM vd_ops.bo_payment_line WHERE workspace_id=$1 AND vendor_reference='REF-DEMO-1'",[ws]);await pool.query("UPDATE vd_ops.business_event SET pos_status='REPORTED',edi_ref='EDI-DEMO-1' WHERE workspace_id=$1 AND event_id='POS1'",[ws]);return {workspace:ws,claimId:"CLAIM1",caseId:"TEST",reportingRequired:true,actor:"CI finance reviewer"};};
  const sim=(a,scenario,key,extra={})=>tx(db=>vr.simulate(db,{workspace:a.workspace,claimId:a.claimId,reportingRequired:true,scenario,key,today,actor,...extra}));
  const match=async a=>{const plan=await matching.prepare(pool,a);assert.equal(plan.status,"READY_FOR_MATCH_REVIEW",JSON.stringify(plan.observed?.issues||plan.status));const receipt=await tx(db=>matching.commit(db,a,plan));const verification=await tx(db=>matching.verify(db,{...a,receipt}));assert.equal(verification.status,"VERIFIED_SIMULATED_MATCH");return {plan,receipt,verification};};
  const conserve=async ws=>{
   const f=(await pool.query("SELECT credit_id,amount_minor::bigint a,allocated_minor::bigint u,unallocated_minor::bigint r FROM vd_ops.bo_fund_balance WHERE workspace_id=$1",[ws])).rows;
   for(const x of f){assert.equal(Number(x.a),Number(x.u)+Number(x.r),"fund conservation "+x.credit_id);assert.ok(Number(x.r)>=0);}
   const alloc=Number((await pool.query("SELECT COALESCE(sum(amount_minor),0) s FROM vd_ops.bo_allocation WHERE workspace_id=$1 AND claim_id='CLAIM1' AND state<>'REVERSED'",[ws])).rows[0].s);
   assert.ok(alloc<=150000,"allocations never exceed the claim");return alloc;
  };

  // VR01 full credit: reads the submitted claim, idempotent on retry and concurrent double-click.
  const full=await fresh("bo-reset-vr-full");
  await assert.rejects(sim(full,"NOT_A_SCENARIO","x"),/VR_SCENARIO_UNKNOWN/);
  await assert.rejects(tx(db=>vr.simulate(db,{...full,scenario:"FULL_CREDIT",key:"k",today,actor:""})),/VR_OPERATOR_REQUIRED/);
  const [f1,f2]=await Promise.all([sim(full,"FULL_CREDIT","full-1"),sim(full,"FULL_CREDIT","full-1")]);
  const fr=f1.replay?f2:f1;assert.ok(f1.replay||f2.replay,"second concurrent call is a replay");
  assert.equal(fr.kind,"NORMAL");assert.equal(fr.currency,"GBP");assert.equal(fr.vendorReference,"REF-DEMO-1");assert.equal(fr.responseMinor,150000);assert.equal(fr.credits.length,1);
  assert.deepEqual(fr.credits[0].lines.map(l=>[l.invoice,l.vpn,l.paidQuantity,l.paidMinor]),[["000123","VPN-A",75,150000]]);
  assert.equal(fr.canAllocate,false);assert.equal(fr.canApprove,false);assert.equal(fr.canClose,false);
  const fv=await tx(db=>vr.verify(db,{workspace:full.workspace,receipt:fr}));assert.equal(fv.status,"VERIFIED_VENDOR_RESPONSE");assert.equal(fv.allocationsBySimulator,0);assert.equal(fv.claimState,"OPEN");
  assert.equal((await sim(full,"FULL_CREDIT","full-1")).replay,true);
  await assert.rejects(sim(full,"FULL_CREDIT","full-2"),/VR_NOTHING_OUTSTANDING/);
  assert.equal((await pool.query("SELECT count(*)::int n FROM vd_ops.bo_allocation WHERE workspace_id='bo-reset-vr-full'")).rows[0].n,0);
  const fm=await match(full);assert.equal(fm.verification.matchedMinor,150000);assert.equal(fm.verification.residualMinor,0);
  assert.equal((await settlement.prepare(pool,{...full,match:fm,policy:{allowSimulatedAP:true}})).status,"READY_FOR_SIMULATED_AP");
  assert.equal(await conserve("bo-reset-vr-full"),150000);
  console.log("PASS VR01 full credit from the submitted claim, idempotent concurrent retry, reviewed match to zero residual");

  // VR03 multiple credits for one claim: seeded split, both consumed by one reviewed match.
  const split=await fresh("bo-reset-vr-split");
  const sr=await sim(split,"SPLIT_CREDIT","split-1",{seed:"split-seed"});
  assert.equal(sr.credits.length,2);assert.equal(sr.credits.reduce((s,k)=>s+k.amountMinor,0),150000);assert.equal(sr.seed,"split-seed");
  const sm=await match(split);assert.equal(sm.plan.rows.length,2);assert.equal(sm.verification.residualMinor,0);
  assert.equal(await conserve("bo-reset-vr-split"),150000);
  // Same seed in a second workspace reproduces the same split.
  const split2=await fresh("bo-reset-vr-split-2");const sr2=await sim(split2,"SPLIT_CREDIT","split-1",{seed:"split-seed"});
  assert.deepEqual(sr2.credits.map(k=>k.amountMinor),sr.credits.map(k=>k.amountMinor));
  console.log("PASS VR03 seeded two-credit response, reproducible, matched in one reviewed action");

  // VR02, VR05, VR08, VR10: partial credit, vendor final remittance, dispute, accepted recovery, residual funds, closure.
  async function toDispute(ws,seed){
   const a=await fresh(ws);
   const pr=await sim(a,"PARTIAL_CREDIT","partial-1",{seed});
   assert.ok(pr.responseMinor>0&&pr.responseMinor<150000&&pr.responseMinor%2000===0,"partial is unit aligned and below the claim");
   const m=await match(a);assert.equal(m.verification.residualMinor,150000-pr.responseMinor);
   const sargs={...a,match:m,policy:{allowDispute:true,allowSimulatedAP:true}};
   const hold=await settlement.prepare(pool,sargs);assert.equal(hold.status,"WAIT_PAYMENT_COMPLETION_CONFIRMATION");
   await assert.rejects(sim(a,"FINAL_REMITTANCE","final-bad",{completion:null}),/VR_FINAL_REMITTANCE_SCOPE_REQUIRED/);
   const fin=await sim(a,"FINAL_REMITTANCE","final-1",{completion:{scopeDigest:hold.scopeDigest,residualMinor:hold.residualMinor}});
   assert.equal(fin.kind,"FOLLOW_UP");assert.equal(fin.decision.role,"PAYMENT_COMPLETION");assert.equal(fin.credits.length,0);
   await assert.rejects(sim(a,"FINAL_REMITTANCE","final-2",{completion:{scopeDigest:hold.scopeDigest,residualMinor:hold.residualMinor}}),/VR_FINAL_REMITTANCE_ALREADY_RECORDED/);
   const ready=await settlement.prepare(pool,sargs);assert.equal(ready.status,"READY_FOR_DISPUTE_REVIEW");
   const recovery=await tx(db=>settlement.commit(db,sargs,ready)),check=await tx(db=>settlement.verify(db,sargs,recovery));
   assert.equal(check.status,"VERIFIED_DISPUTE_DRAFT");assert.equal(check.amountMinor,150000-pr.responseMinor);
   assert.equal((await pool.query("SELECT state FROM vd_ops.bo_claim WHERE workspace_id=$1 AND claim_id='CLAIM1'",[ws])).rows[0].state,"OPEN");
   return {a,pr,m,sargs,recovery,check,rargs:{...sargs,policy:{...sargs.policy,allowRecoveryResponse:true,allowRecoveryMatching:true},recovery:{receipt:recovery,verification:check}}};
  }
  const d=await toDispute("bo-reset-vr-partial","partial-seed");
  await assert.rejects(sim((await fresh("bo-reset-vr-norec")),"RECOVERY_ACCEPT","r"),/VR_OPEN_RECOVERY_REQUIRED/);
  assert.equal((await response.prepare(pool,d.rargs)).status,"WAIT_INDEPENDENT_RECOVERY_RESPONSE");
  const acc=await sim(d.a,"RECOVERY_ACCEPT","recovery-1");
  assert.equal(acc.kind,"RECOVERY_RESPONSE");assert.equal(acc.decision.decision,"APPROVED");assert.equal(acc.responseMinor,d.check.amountMinor);
  await assert.rejects(sim(d.a,"RECOVERY_ACCEPT","recovery-2"),/VR_RECOVERY_ALREADY_ANSWERED/);
  const accepted=await response.prepare(pool,d.rargs);assert.equal(accepted.status,"READY_FOR_VENDOR_ACCEPTANCE");
  const ack=await tx(db=>response.commit(db,d.rargs,accepted)),ackV=await tx(db=>response.verify(db,d.rargs,ack));
  assert.equal(ackV.status,"VERIFIED_VENDOR_ACCEPTANCE_AWAITING_FUNDS");
  const fundsArgs={...d.rargs,recoveryResponse:{receipt:ack,verification:ackV}};
  const funds=await response.prepareFunds(pool,fundsArgs);assert.equal(funds.status,"READY_FOR_RECOVERY_MATCH",JSON.stringify(funds.status));
  const fd=await tx(db=>response.commitFunds(db,fundsArgs,funds)),fdv=await tx(db=>response.verifyFunds(db,fundsArgs,fd));
  assert.equal(fdv.status,"VERIFIED_RECOVERY_FUNDS_MATCHED");assert.equal(fdv.aggregate.verification.matchedMinor,150000);assert.equal(fdv.aggregate.verification.residualMinor,0);
  const finalArgs={...d.sargs,match:fdv.aggregate},finalPlan=await settlement.prepare(pool,finalArgs);assert.equal(finalPlan.status,"READY_FOR_SIMULATED_AP");
  const ap=await tx(db=>settlement.commit(db,finalArgs,finalPlan)),apv=await tx(db=>settlement.verify(db,finalArgs,ap));
  assert.equal(apv.status,"VERIFIED_SIMULATED_AP");assert.equal((await tx(db=>settlement.close(db,finalArgs,ap,apv))).status,"CLOSED_SIMULATED");
  assert.equal(await conserve("bo-reset-vr-partial"),150000);
  const simCredits=(await pool.query("SELECT credit_id,allocated_minor::bigint u,unallocated_minor::bigint r FROM vd_ops.bo_fund_balance WHERE workspace_id='bo-reset-vr-partial' AND credit_id LIKE 'VR-%' ORDER BY credit_id")).rows;
  assert.equal(simCredits.length,2);for(const c of simCredits)assert.equal(Number(c.r),0,"every simulated credit fully and only allocated by reviewed actions");
  console.log("PASS VR02/VR05/VR08/VR10 partial credit, final remittance, dispute, accepted recovery credit, conserved closure");

  // Dispute rejected by the vendor: recovery stays in review, no funds, claim open.
  const dr=await toDispute("bo-reset-vr-dispute-reject","reject-seed");
  const rej=await sim(dr.a,"RECOVERY_REJECT","recovery-no");assert.equal(rej.decision.decision,"REJECTED");assert.equal(rej.credits.length,0);
  assert.equal((await response.prepare(pool,dr.rargs)).status,"RECOVERY_REJECTED_REVIEW");
  console.log("PASS VR05 vendor rejection of the dispute held for review, no funds and no closure");

  // VR06 delayed then released; missing response; claim rejection.
  const late=await fresh("bo-reset-vr-delay");
  const dl=await sim(late,"DELAYED_CREDIT","late-1");assert.equal(dl.credits[0].state,"EXPECTED");assert.equal(dl.credits[0].reportStatus,"PENDING");
  const held=await matching.prepare(pool,late);assert.equal(held.status,"REVIEW");assert.ok(held.observed.issues.includes("BO_PAYMENT_EVIDENCE_PENDING"));
  await assert.rejects(sim(late,"FULL_CREDIT","late-full"),/VR_PENDING_RESPONSE_EXISTS/);
  const rel=await sim(late,"RELEASE_DELAYED","late-release");assert.equal(rel.released.length,1);
  assert.equal((await tx(db=>vr.verify(db,{workspace:late.workspace,receipt:rel}))).verified,true);
  await assert.rejects(sim(late,"RELEASE_DELAYED","late-release-2"),/VR_NO_DELAYED_RESPONSE/);
  assert.equal((await match(late)).verification.residualMinor,0);
  const quiet=await fresh("bo-reset-vr-quiet");
  const nr=await sim(quiet,"NO_RESPONSE","none-1");assert.equal(nr.credits.length,0);assert.equal(nr.decision,null);
  assert.equal((await matching.prepare(pool,quiet)).status,"WAIT_PAYMENT_EVIDENCE");
  const vrj=await sim(quiet,"VENDOR_REJECTION","reject-1");assert.equal(vrj.decision.role,"VENDOR_CLAIM_RESPONSE");assert.equal(vrj.decision.decision,"REJECTED");
  assert.equal((await matching.prepare(pool,quiet)).status,"WAIT_PAYMENT_EVIDENCE");
  assert.equal((await pool.query("SELECT state FROM vd_ops.bo_claim WHERE workspace_id='bo-reset-vr-quiet' AND claim_id='CLAIM1'")).rows[0].state,"OPEN");
  console.log("PASS VR06 delayed response held then released, missing response waits, claim rejection recorded without closure");

  // VR07 and overpayment: exception inputs are labelled and routed to review, never matched.
  const wrong=await fresh("bo-reset-vr-wrong");
  const wr=await sim(wrong,"WRONG_REFERENCE","wrong-1");assert.equal(wr.kind,"EXCEPTION_INPUT");assert.deepEqual(wr.exceptions,["UNMATCHED_INVOICE_REFERENCE"]);
  const wp=await matching.prepare(pool,wrong);assert.equal(wp.status,"REVIEW");assert.ok(wp.observed.issues.includes("BO_PAYMENT_SCOPE_OR_LINE_AMBIGUOUS"));
  const over=await fresh("bo-reset-vr-over");
  const ov=await sim(over,"OVERPAYMENT","over-1");assert.equal(ov.kind,"EXCEPTION_INPUT");assert.ok(ov.responseMinor>150000);assert.deepEqual(ov.exceptions,["PAID_ABOVE_CLAIMED_QUANTITY"]);
  assert.equal((await matching.prepare(pool,over)).status,"OVERPAYMENT_REVIEW");
  for(const ws of ["bo-reset-vr-wrong","bo-reset-vr-over"])assert.equal((await pool.query("SELECT count(*)::int n FROM vd_ops.bo_allocation WHERE workspace_id=$1",[ws])).rows[0].n,0);
  console.log("PASS VR07 unmatched reference and overpayment exception inputs routed to review with no allocation");
 }finally{
  if(pool)await pool.end();
  if(created)await admin.query("DROP DATABASE IF EXISTS "+name+" WITH (FORCE)");
  await admin.end();
 }
});
