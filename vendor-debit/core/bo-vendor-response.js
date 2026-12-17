"use strict";
// Dynamic fictional vendor response simulator (VR01-VR11).
// It plays the vendor's side only: it reads the actually submitted claim and records
// fictional credit notes, payment reports, payment lines and vendor decisions as
// independent evidence. It never allocates funds, approves the claim internally,
// resolves a dispute or closes a case. Those remain separate reviewed BO actions.
// Exception scenarios are labelled EXCEPTION_INPUT and are never mixed into normal ones.
const crypto=require("crypto");
const {fingerprint}=require("./fo-operational-actions");
const admission=require("./bo-claim-admission");
const need=(v,c)=>{if(!v)throw Error(c)};
const num=v=>{need(v!==null&&v!==undefined&&v!==""&&typeof v!=="boolean"&&Number.isSafeInteger(Number(v)),"VR_NUMERIC_INVALID");return Number(v)};
const sum=xs=>{const s=xs.reduce((a,b)=>a+b,0);need(Number.isSafeInteger(s),"VR_AMOUNT_OVERFLOW");return s};
const rowsOf=async(db,sql,args)=>(await db.query(sql,args)).rows;
const NORMAL=["FULL_CREDIT","PARTIAL_CREDIT","SPLIT_CREDIT","DELAYED_CREDIT","NO_RESPONSE","VENDOR_REJECTION"];
const FOLLOW_UP=["RELEASE_DELAYED","FINAL_REMITTANCE"];
const RECOVERY=["RECOVERY_ACCEPT","RECOVERY_REJECT"];
const EXCEPTION=["WRONG_REFERENCE","OVERPAYMENT"];
const SCENARIOS=[...NORMAL,...FOLLOW_UP,...RECOVERY,...EXCEPTION];
const kindOf=s=>EXCEPTION.includes(s)?"EXCEPTION_INPUT":RECOVERY.includes(s)?"RECOVERY_RESPONSE":FOLLOW_UP.includes(s)?"FOLLOW_UP":"NORMAL";
// Seeded integer draw in [lo,hi], reproducible from the persisted seed.
const draw=(seed,label,lo,hi)=>{need(Number.isSafeInteger(lo)&&Number.isSafeInteger(hi)&&hi>=lo,"VR_DRAW_RANGE");const h=crypto.createHash("sha256").update(seed+":"+label).digest();return lo+(h.readUInt32BE(0)%(hi-lo+1));};
const isoDate=d=>{need(/^\d{4}-\d{2}-\d{2}$/.test(d||""),"VR_DATE_INVALID");return d;};

// Observed vendor-side position for each claim line, counting every non-reversed simulated
// or registered payment already recorded against the claim's vendor reference.
async function position(db,w,claim){
 const rows=await rowsOf(db,`SELECT l.report_id,l.line_id,l.credit_id,l.invoice_number,l.vpn,l.paid_quantity,l.paid_minor,r.status report_status,c.state credit_state
  FROM vd_ops.bo_payment_line l JOIN vd_ops.bo_payment_report r USING(workspace_id,report_id) LEFT JOIN vd_ops.bo_credit_note c ON (c.workspace_id,c.credit_id)=(l.workspace_id,l.credit_id)
  WHERE l.workspace_id=$1 AND l.vendor_reference=$2 AND r.status<>'FAILED' AND (c.state IS NULL OR c.state NOT IN ('REVERSED')) ORDER BY l.report_id,l.line_id`,[w,claim.claim.vendor_reference]);
 return claim.lines.map(l=>{
  const ps=rows.filter(p=>p.invoice_number===l.invoice&&p.vpn===l.vpn);
  const paidQ=sum(ps.map(p=>p.paid_quantity===null?0:num(p.paid_quantity))),paidM=sum(ps.map(p=>num(p.paid_minor)));
  return {claimLineId:l.claimLineId,invoice:l.invoice,vpn:l.vpn,unitMinor:l.unitMinor,claimQuantity:l.quantity,claimMinor:l.amountMinor,respondedQuantity:paidQ,respondedMinor:paidM,outstandingQuantity:Math.max(0,l.quantity-paidQ),outstandingMinor:Math.max(0,l.amountMinor-paidM),pending:ps.some(p=>p.report_status!=="COMPLETE"||p.credit_state!=="RECEIVED")};
 });
}

// Pure plan: decides credits and payment lines from the claim position. No database access.
function planResponse({scenario,seed,claim,lines,recovery=null,completion=null}){
 need(SCENARIOS.includes(scenario),"VR_SCENARIO_UNKNOWN");
 need(typeof seed==="string"&&seed.length>0&&seed.length<=120,"VR_SEED_REQUIRED");
 const open=lines.filter(l=>l.outstandingQuantity>0),credits=[];let decision=null;
 const line=(l,q,extra={})=>({claimLineId:l.claimLineId,invoice:l.invoice,vpn:l.vpn,paidQuantity:q,paidMinor:q*l.unitMinor,...extra});
 if(["FULL_CREDIT","PARTIAL_CREDIT","SPLIT_CREDIT","DELAYED_CREDIT","WRONG_REFERENCE","OVERPAYMENT"].includes(scenario)){
  need(!lines.some(l=>l.pending),"VR_PENDING_RESPONSE_EXISTS");
  need(open.length>0,"VR_NOTHING_OUTSTANDING");
 }
 if(scenario==="FULL_CREDIT"||scenario==="DELAYED_CREDIT")credits.push({state:scenario==="DELAYED_CREDIT"?"EXPECTED":"RECEIVED",reportStatus:scenario==="DELAYED_CREDIT"?"PENDING":"COMPLETE",lines:open.map(l=>line(l,l.outstandingQuantity))});
 if(scenario==="PARTIAL_CREDIT"){
  const units=sum(open.map(l=>l.outstandingQuantity));
  need(units>=2,"VR_PARTIAL_NEEDS_TWO_OUTSTANDING_UNITS");
  // Withhold between 1 and units-1 units, spread from a seeded starting line.
  let withhold=draw(seed,"partial-withhold",1,units-1);const start=draw(seed,"partial-start",0,open.length-1);
  const qty=Object.fromEntries(open.map(l=>[l.claimLineId,l.outstandingQuantity]));
  for(let i=0;withhold>0;i++){const l=open[(start+i)%open.length];const take=Math.min(withhold,qty[l.claimLineId]);qty[l.claimLineId]-=take;withhold-=take;}
  credits.push({state:"RECEIVED",reportStatus:"COMPLETE",lines:open.map(l=>line(l,qty[l.claimLineId]))});
 }
 if(scenario==="SPLIT_CREDIT"){
  const units=sum(open.map(l=>l.outstandingQuantity));
  need(units>=2,"VR_SPLIT_NEEDS_TWO_OUTSTANDING_UNITS");
  const firstUnits=draw(seed,"split-first",1,units-1);let left=firstUnits;const a=[],b=[];
  for(const l of open){const q1=Math.min(left,l.outstandingQuantity);left-=q1;if(q1>0)a.push(line(l,q1));if(l.outstandingQuantity-q1>0)b.push(line(l,l.outstandingQuantity-q1));}
  credits.push({state:"RECEIVED",reportStatus:"COMPLETE",lines:a},{state:"RECEIVED",reportStatus:"COMPLETE",lines:b});
 }
 if(scenario==="WRONG_REFERENCE"){
  // Exception input: the vendor quotes an invoice number that is not on the claim.
  credits.push({state:"RECEIVED",reportStatus:"COMPLETE",lines:open.map(l=>line(l,l.outstandingQuantity,{invoice:l.invoice+"-UNMATCHED",exception:"UNMATCHED_INVOICE_REFERENCE"}))});
 }
 if(scenario==="OVERPAYMENT"){
  // Exception input: one line is paid for more units than were claimed.
  const pick=open[draw(seed,"over-line",0,open.length-1)],extra=draw(seed,"over-extra",1,3);
  credits.push({state:"RECEIVED",reportStatus:"COMPLETE",lines:open.map(l=>line(l,l.outstandingQuantity+(l===pick?extra:0),l===pick?{exception:"PAID_ABOVE_CLAIMED_QUANTITY"}:{}))});
 }
 if(scenario==="VENDOR_REJECTION")decision={decision:"REJECTED",role:"VENDOR_CLAIM_RESPONSE",amountMinor:0};
 if(scenario==="FINAL_REMITTANCE"){
  // The vendor states its remittance is final: the shortfall will not be paid without a dispute.
  // Scope comes from the reviewed settlement read; the simulator only records the vendor statement.
  need(completion&&/^[a-f0-9]{64}$/.test(completion.scopeDigest||"")&&Number.isSafeInteger(completion.residualMinor)&&completion.residualMinor>0,"VR_FINAL_REMITTANCE_SCOPE_REQUIRED");
  need(completion.residualMinor<=sum(lines.map(l=>l.claimMinor)),"VR_FINAL_REMITTANCE_SCOPE_REQUIRED");
  decision={decision:"APPROVED",role:"PAYMENT_COMPLETION",amountMinor:completion.residualMinor,scopeDigest:completion.scopeDigest,evidenceKind:"APPROVAL"};
 }
 if(scenario==="RECOVERY_ACCEPT"||scenario==="RECOVERY_REJECT"){
  need(recovery,"VR_OPEN_RECOVERY_REQUIRED");
  decision={decision:scenario==="RECOVERY_ACCEPT"?"APPROVED":"REJECTED",role:recovery.kind==="INVOICE_REQUEST"?"ISSUED_INVOICE":"VENDOR_RESPONSE",amountMinor:recovery.amountMinor,scopeDigest:recovery.scopeDigest,recoveryId:recovery.recoveryId};
  if(scenario==="RECOVERY_ACCEPT"){
   const rl=recovery.lines.map(r=>{const l=lines.find(x=>x.claimLineId===r.claimLineId);need(l&&l.unitMinor>0&&r.amountMinor%l.unitMinor===0,"VR_RECOVERY_LINE_NOT_UNIT_ALIGNED");return line(l,r.amountMinor/l.unitMinor);});
   credits.push({state:"RECEIVED",reportStatus:"COMPLETE",lines:rl});
  }
 }
 for(const k of credits){k.lines=k.lines.filter(l=>l.paidQuantity>0||scenario==="PARTIAL_CREDIT");k.amountMinor=sum(k.lines.map(l=>l.paidMinor));}
 const live=credits.filter(k=>k.lines.length&&k.amountMinor>0);
 const totalMinor=sum(live.map(k=>k.amountMinor));
 const claimMinor=sum(lines.map(l=>l.claimMinor)),outstandingMinor=sum(lines.map(l=>l.outstandingMinor));
 if(kindOf(scenario)==="NORMAL")need(totalMinor<=outstandingMinor,"VR_NORMAL_RESPONSE_EXCEEDS_OUTSTANDING");
 if(scenario==="PARTIAL_CREDIT")need(totalMinor>0&&totalMinor<outstandingMinor,"VR_PARTIAL_NOT_PARTIAL");
 return {scenario,kind:kindOf(scenario),seed,currency:claim.currency,claimMinor,outstandingBeforeMinor:outstandingMinor,responseMinor:totalMinor,credits:live,decision,exceptions:[...new Set(live.flatMap(k=>k.lines.map(l=>l.exception).filter(Boolean)))]};
}

async function openRecovery(db,w,claim){
 const recs=await rowsOf(db,"SELECT r.recovery_id,r.kind,r.amount_minor,r.state,e.sha256 FROM vd_ops.bo_recovery r JOIN vd_ops.bo_evidence e ON (e.workspace_id,e.evidence_id)=(r.workspace_id,r.evidence_id) WHERE r.workspace_id=$1 AND r.claim_id=$2 AND r.state IN ('DRAFT','WAIT_EVIDENCE') AND r.kind IN ('DISPUTE','INVOICE_REQUEST') ORDER BY r.recovery_id",[w,claim.claim.claim_id]);
 if(recs.length===0)return null;
 need(recs.length===1,"VR_RECOVERY_AMBIGUOUS");
 const r=recs[0];
 const decided=await rowsOf(db,"SELECT approval_id FROM vd_ops.bo_approval WHERE workspace_id=$1 AND recovery_id=$2 AND role_code IN ('VENDOR_RESPONSE','ISSUED_INVOICE')",[w,r.recovery_id]);
 need(decided.length===0,"VR_RECOVERY_ALREADY_ANSWERED");
 const lines=(await rowsOf(db,"SELECT claim_line_id,amount_minor FROM vd_ops.bo_recovery_line WHERE workspace_id=$1 AND recovery_id=$2 AND claim_id=$3 ORDER BY claim_line_id",[w,r.recovery_id,claim.claim.claim_id])).map(l=>({claimLineId:l.claim_line_id,amountMinor:num(l.amount_minor)})).sort((a,b)=>a.claimLineId.localeCompare(b.claimLineId));
 const amountMinor=num(r.amount_minor);
 need(lines.length>0&&sum(lines.map(l=>l.amountMinor))===amountMinor,"VR_RECOVERY_LINES_INVALID");
 // Same scope the reviewed recovery acknowledgement recomputes independently.
 const scopeDigest=fingerprint({recoveryId:r.recovery_id,claimId:claim.claim.claim_id,draftDigest:r.sha256,kind:r.kind,currency:claim.currency,amountMinor,lines});
 return {recoveryId:r.recovery_id,kind:r.kind,amountMinor,lines,scopeDigest};
}

const ids=(w,claimId,key)=>{const id="VR-"+fingerprint(["VENDOR_RESPONSE",w,claimId,key]).slice(0,24);return {id,ref:"VENDOR-RESPONSE:"+id};};

async function simulate(db,{workspace:w,claimId,reportingRequired,routePolicy=null,scenario,key,seed,today,actor,completion=null}){
 need(typeof key==="string"&&key.length>0&&key.length<=100,"VR_KEY_REQUIRED");
 need(typeof actor==="string"&&actor.trim(),"VR_OPERATOR_REQUIRED");
 need(SCENARIOS.includes(scenario),"VR_SCENARIO_UNKNOWN");
 const day=isoDate(today||new Date().toISOString().slice(0,10));
 await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",["VD:VENDOR_RESPONSE:"+w+":"+claimId]);
 const {id,ref}=ids(w,claimId,key);
 const prior=await rowsOf(db,"SELECT evidence_id,sha256 FROM vd_ops.bo_evidence WHERE workspace_id=$1 AND kind='OTHER' AND source_ref=$2 AND source_revision=1",[w,ref]);
 if(prior.length)return {replay:true,id,evidenceId:prior[0].evidence_id,digest:prior[0].sha256};
 const claim=await admission.loadClaim(db,{workspace:w,claimId,reportingRequired,routePolicy});
 need(claim.claim.state==="OPEN"&&claim.claim.vendor_reference,"VR_CLAIM_NOT_SUBMITTED");
 const lines=await position(db,w,claim);
 if(scenario==="RELEASE_DELAYED")return release(db,{w,claim,lines,id,ref,day,actor,key});
 const recovery=RECOVERY.includes(scenario)?await openRecovery(db,w,claim):null;
 if(scenario==="FINAL_REMITTANCE"){const dup=await rowsOf(db,"SELECT approval_id FROM vd_ops.bo_approval WHERE workspace_id=$1 AND claim_id=$2 AND recovery_id IS NULL AND role_code='PAYMENT_COMPLETION' AND scope_digest=$3",[w,claimId,completion?.scopeDigest||""]);need(dup.length===0,"VR_FINAL_REMITTANCE_ALREADY_RECORDED");}
 const s=seed||fingerprint([w,claimId,scenario,key]).slice(0,16);
 const plan=planResponse({scenario,seed:s,claim,lines,recovery,completion});
 const respEv=id+"-EV",respDigest=fingerprint({id,claimId,plan});
 await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'OTHER',$3,1,$4,now())",[w,respEv,ref,respDigest]);
 const created=[];
 for(const [i,k] of plan.credits.entries()){
  const n=i+1,creditId=id+"-CN"+n,reportId=id+"-PR"+n,cev=creditId+"-EV",rev=reportId+"-EV";
  await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'CREDIT_NOTE',$3,1,$4,now()),($1,$5,'PAYMENT_REPORT',$6,1,$7,now())",[w,cev,ref+":CN"+n,fingerprint({creditId,k}),rev,ref+":PR"+n,fingerprint({reportId,k})]);
  await db.query("INSERT INTO vd_ops.bo_credit_note(workspace_id,credit_id,vendor_id,entity_id,credit_reference,vendor_reference,credit_date,currency,amount_minor,source_evidence_id,state) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",[w,creditId,claim.vendorId,claim.claim.entity_id,creditId,claim.claim.vendor_reference,day,claim.currency,k.amountMinor,cev,k.state]);
  await db.query("INSERT INTO vd_ops.bo_payment_report(workspace_id,report_id,vendor_id,entity_id,period_start,period_end,source_evidence_id,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[w,reportId,claim.vendorId,claim.claim.entity_id,day.slice(0,8)+"01",day,rev,k.reportStatus]);
  for(const [j,l] of k.lines.entries())await db.query("INSERT INTO vd_ops.bo_payment_line(workspace_id,report_id,line_id,credit_id,vendor_reference,invoice_number,vpn,paid_quantity,currency,paid_minor) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",[w,reportId,"L"+(j+1),creditId,claim.claim.vendor_reference,l.invoice,l.vpn,l.paidQuantity,claim.currency,l.paidMinor]);
  created.push({creditId,reportId,state:k.state,reportStatus:k.reportStatus,amountMinor:k.amountMinor,lines:k.lines});
 }
 let decision=null;
 if(plan.decision){
  const d=plan.decision,approvalId=id+"-DECISION";
  let evId=respEv;
  const evKind=d.role==="ISSUED_INVOICE"?"INVOICE":d.evidenceKind||null;
  if(evKind){evId=id+"-"+evKind+"-EV";await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,$3,$4,1,$5,now())",[w,evId,evKind,ref+":"+evKind,fingerprint({approvalId,d})]);}
  const scope=d.scopeDigest||fingerprint({claimId,vendorReference:claim.claim.vendor_reference,decision:d.decision,claimMinor:plan.claimMinor});
  await db.query("INSERT INTO vd_ops.bo_approval(workspace_id,approval_id,claim_id,recovery_id,role_code,decision,approved_minor,scope_digest,evidence_id,decided_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,now())",[w,approvalId,claimId,d.recoveryId||null,d.role,d.decision,d.amountMinor,scope,evId]);
  decision={approvalId,role:d.role,decision:d.decision,recoveryId:d.recoveryId||null,amountMinor:d.amountMinor,evidenceId:evId};
 }
 const receipt={id,evidenceId:respEv,claimId,vendorReference:claim.claim.vendor_reference,scenario,kind:plan.kind,seed:s,currency:claim.currency,claimMinor:plan.claimMinor,outstandingBeforeMinor:plan.outstandingBeforeMinor,responseMinor:plan.responseMinor,credits:created,decision,exceptions:plan.exceptions,lines,actor,at:new Date().toISOString(),canAllocate:false,canApprove:false,canClose:false};
 return {...receipt,digest:respDigest};
}

// Follow-up on a delayed response: the vendor's expected credit and pending report arrive.
async function release(db,{w,claim,lines,id,ref,day,actor,key}){
 const pend=await rowsOf(db,"SELECT DISTINCT c.credit_id,r.report_id FROM vd_ops.bo_payment_line l JOIN vd_ops.bo_payment_report r USING(workspace_id,report_id) JOIN vd_ops.bo_credit_note c ON (c.workspace_id,c.credit_id)=(l.workspace_id,l.credit_id) WHERE l.workspace_id=$1 AND l.vendor_reference=$2 AND c.state='EXPECTED' AND r.status='PENDING' ORDER BY c.credit_id",[w,claim.claim.vendor_reference]);
 need(pend.length>0,"VR_NO_DELAYED_RESPONSE");
 const digest=fingerprint({id,claimId:claim.claim.claim_id,released:pend});
 await db.query("INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,sha256,observed_at) VALUES($1,$2,'OTHER',$3,1,$4,now())",[w,id+"-EV",ref,digest]);
 for(const p of pend){
  const c=await db.query("UPDATE vd_ops.bo_credit_note SET state='RECEIVED',credit_date=$3 WHERE workspace_id=$1 AND credit_id=$2 AND state='EXPECTED' RETURNING credit_id",[w,p.credit_id,day]);
  const r=await db.query("UPDATE vd_ops.bo_payment_report SET status='COMPLETE' WHERE workspace_id=$1 AND report_id=$2 AND status='PENDING' RETURNING report_id",[w,p.report_id]);
  need(c.rows.length===1&&r.rows.length===1,"VR_RELEASE_RACE");
 }
 const receipt={id,evidenceId:id+"-EV",claimId:claim.claim.claim_id,vendorReference:claim.claim.vendor_reference,scenario:"RELEASE_DELAYED",kind:"FOLLOW_UP",currency:claim.currency,released:pend.map(p=>({creditId:p.credit_id,reportId:p.report_id})),credits:[],decision:null,exceptions:[],lines,actor,at:new Date().toISOString(),canAllocate:false,canApprove:false,canClose:false};
 return {...receipt,digest};
}

// Independent read-back of what the simulator recorded, from the database alone.
async function verify(db,{workspace:w,receipt}){
 need(receipt?.id&&receipt.claimId,"VR_RECEIPT_REQUIRED");
 const ev=await rowsOf(db,"SELECT evidence_id,sha256 FROM vd_ops.bo_evidence WHERE workspace_id=$1 AND kind='OTHER' AND source_ref=$2 AND source_revision=1",[w,"VENDOR-RESPONSE:"+receipt.id]);
 const issues=[];
 if(ev.length!==1||ev[0].sha256!==receipt.digest)issues.push("VR_RESPONSE_EVIDENCE_MISMATCH");
 for(const k of receipt.credits||[]){
  const c=await rowsOf(db,"SELECT c.amount_minor,c.state,r.status,(SELECT COALESCE(sum(l.paid_minor),0) FROM vd_ops.bo_payment_line l WHERE l.workspace_id=c.workspace_id AND l.credit_id=c.credit_id) paid FROM vd_ops.bo_credit_note c JOIN vd_ops.bo_payment_report r ON r.workspace_id=c.workspace_id AND r.report_id=$3 WHERE c.workspace_id=$1 AND c.credit_id=$2",[w,k.creditId,k.reportId]);
  if(c.length!==1||num(c[0].amount_minor)!==k.amountMinor||num(c[0].paid)!==k.amountMinor)issues.push("VR_CREDIT_READBACK_MISMATCH");
 }
 for(const r of receipt.released||[]){
  const c=await rowsOf(db,"SELECT c.state,r.status FROM vd_ops.bo_credit_note c,vd_ops.bo_payment_report r WHERE c.workspace_id=$1 AND r.workspace_id=$1 AND c.credit_id=$2 AND r.report_id=$3",[w,r.creditId,r.reportId]);
  if(c.length!==1||c[0].state!=="RECEIVED"||c[0].status!=="COMPLETE")issues.push("VR_RELEASE_READBACK_MISMATCH");
 }
 if(receipt.decision){
  const a=await rowsOf(db,"SELECT decision,role_code,approved_minor FROM vd_ops.bo_approval WHERE workspace_id=$1 AND approval_id=$2 AND claim_id=$3",[w,receipt.decision.approvalId,receipt.claimId]);
  if(a.length!==1||a[0].decision!==receipt.decision.decision||a[0].role_code!==receipt.decision.role||num(a[0].approved_minor)!==receipt.decision.amountMinor)issues.push("VR_DECISION_READBACK_MISMATCH");
 }
 // The simulator must never have produced allocations, postings or closures of its own.
 const alloc=await rowsOf(db,"SELECT count(*)::int n FROM vd_ops.bo_allocation WHERE workspace_id=$1 AND credit_id LIKE $2",[w,receipt.id+"-%"]);
 const claim=await rowsOf(db,"SELECT state FROM vd_ops.bo_claim WHERE workspace_id=$1 AND claim_id=$2",[w,receipt.claimId]);
 const at=new Date().toISOString();
 return {id:receipt.id,claimId:receipt.claimId,scenario:receipt.scenario,kind:receipt.kind,verified:issues.length===0,status:issues.length?"VENDOR_RESPONSE_READBACK_FAILED":"VERIFIED_VENDOR_RESPONSE",issues,allocationsBySimulator:alloc[0].n,claimState:claim[0]?.state||null,at};
}

module.exports={SCENARIOS,NORMAL,EXCEPTION,RECOVERY,kindOf,planResponse,position,simulate,verify};
