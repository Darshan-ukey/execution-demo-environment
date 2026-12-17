'use strict';
// Simple claim-to-cash flow: SAP sales, AI-drafted debit note, email to every vendor, simulated vendor reply.
const test=require('node:test'),assert=require('node:assert/strict'),m=require('../core/lifecycle-model');
const {applyAction}=require('../core/lifecycle-store');
function toCollection(id='LC-S01',vendor){const c=m.makeCases().find(c=>c.scenario===id&&(!vendor||c.vendorCode===vendor));if(c.stage===0){if(c.frontOffice.fieldReviews?.reseller?.status==='REVIEW')m.reviewFoField(c,'reseller','QA','Source independently verified');if(c.clarificationPending)m.reply(c);m.submitFo(c);}if(c.stage===1)m.submitBo(c);return c;}
function finish(c){m.submitRecovery(c);m.acknowledgeAP(c,'Finance QA');m.submitRecovery(c);assert.equal(c.stage,4);assert.equal(m.totals(c).residual,0);}
test('every vendor gets the debit note email with programme, units and claimable amount',()=>{
 for(const code of ['AST','NOR','MER']){
  const c=toCollection('LC-S01',code),mail=c.debitNoteEmail;
  assert.equal(c.stage,2);assert.equal(mail.sentBy,'Email agent');assert.equal(mail.to,'claims@'+code.toLowerCase()+'.example.test');
  assert.match(mail.body,new RegExp('programme '+c.program));assert.match(mail.body,new RegExp(c.sold+' units against '+c.approved+' approved'));
  assert.equal(mail.amount,m.totals(c).claim);assert.deepEqual(mail.debitRefs,m.recovery(c).documents.map(d=>d.id));
  assert.equal(mail.channel,code==='NOR'?'SYSTEM_AND_EMAIL':'EMAIL');
  assert.ok(c.history.some(h=>h.title==='Debit note emailed to vendor · simulated'&&h.actor==='Email agent'));
 }
});
test('claim covers sold units only: 75 sold of 100 approved',()=>{const c=toCollection('LC-S01');assert.equal(c.approved,100);assert.equal(c.sold,75);assert.equal(m.totals(c).claim,750);assert.equal(c.debitNoteEmail.units,75);});
test('plain credit note goes straight to matching and closes',()=>{const c=toCollection('LC-S01');m.vendorReply(c,'CREDIT_NOTE');assert.equal(m.totals(c).residual,0);finish(c);});
test('one credit note across two debit notes waits for Collections to match it line by line',()=>{
 const c=toCollection('LC-S09');assert.equal(c.debitNotes.length,2);
 m.vendorReply(c,'CLUBBED_CREDIT_NOTE');const cr=c.recovery.credits[0];
 assert.equal(cr.clubbed,true);assert.equal(cr.matched,false);assert.equal(cr.lines.length,2);
 assert.throws(()=>m.submitRecovery(c),/allocate|Unmatched|residual/);
 assert.throws(()=>m.vendorReply(c,'DISPUTE'),/already replied/);
 m.matchCredit(c,'Collections QA');
 assert.equal(cr.matched,true);assert.deepEqual(cr.debitRefs.sort(),c.debitNotes.map(d=>d.id).sort());
 assert.equal(c.recovery.allocations.length,2);finish(c);
});
test('part dispute goes to Disputes, is contested and closes after the extra credit',()=>{
 const c=toCollection('LC-S01');m.vendorReply(c,'DISPUTE');const r=c.recovery;
 assert.equal(c.queue,'Disputes');assert.equal(r.dispute.disputedUnits,15);assert.equal(r.dispute.amount,150);assert.equal(m.totals(c).credit,600);
 assert.throws(()=>m.submitRecovery(c));
 m.investigateDispute(c,'Disputes QA');assert.equal(r.dispute.findings.proposedCorrection,0);
 m.resubmitDispute(c,'Disputes QA','SAP sales lines support all 75 units sold');
 m.receiveCredit(c,{supplement:true});assert.equal(r.dispute.state,'RESOLVED_CREDIT');assert.equal(c.queue,'Collection');finish(c);
});
test('short-credit scenario keeps its Front Office correction path',()=>{const c=toCollection('LC-S08');m.vendorReply(c,'DISPUTE');assert.equal(c.recovery.dispute.generic,undefined);m.approveAdjustment(c,'Finance QA','Approved source supports funding correction');finish(c);});
test('vendor reply and matching run through the shared action path',()=>{
 const c=toCollection('LC-S09');applyAction(c,{type:'VENDOR_REPLY',scenario:'CLUBBED_CREDIT_NOTE'},{actor:'QA'});applyAction(c,{type:'MATCH_CREDIT'},{actor:'QA'});assert.equal(c.recovery.credits[0].matched,true);
 assert.throws(()=>applyAction(toCollection(),{type:'VENDOR_REPLY',scenario:'PAY_TWICE'},{actor:'QA'}),/Unknown vendor reply/);
});
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),file=path.join(__dirname,'../demo/lifecycle/lifecycle.js');
function browserHarness(saved){const nodes=new Map(),listeners={},store=new Map(saved?[[ 'executionlab-lifecycle-v1',saved ]]:[]);function node(id){if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',style:{},focus(){},setSelectionRange(){},showModal(){},close(){}});return nodes.get(id);}const context={document:{getElementById:node,addEventListener:(k,fn)=>listeners[k]=fn},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},window:null,console,Intl,Date,setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},Blob,URL};context.window=context;context.scrollTo=()=>{};vm.createContext(context);for(const f of ['../core/lifecycle-steps.js','../core/lifecycle-model.js','../core/lifecycle-mail.js','../demo/lifecycle/lifecycle-screens.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),context);vm.runInContext(fs.readFileSync(file,'utf8'),context);return {context,nodes,store,click(data){listeners.click({target:{closest:()=>({dataset:data})}});},change(target){listeners.change({target});}};}
test('UI shows the sent debit note email and plays each vendor reply from the demo controls',()=>{
 let h=browserHarness();h.context.LifecycleDemo.openCase('VD-013');let html=h.nodes.get('app').innerHTML;
 assert.match(html,/Sent by the email agent/);assert.match(html,/Vendor debit note DN-MER-1/);assert.match(html,/Awaiting vendor reply/);
 for(const label of ['Receive vendor credit','Vendor sends one credit note for all lines','Vendor disputes part of the claim'])assert.match(html,new RegExp(label));
 h.click({act:'vrclub'});html=h.nodes.get('app').innerHTML;assert.match(html,/Credit note to match/);assert.match(html,/Match credit note to debit notes/);assert.doesNotMatch(html,/Investigate unmatched credit/);
 h.click({act:'matchcredit'});const c=h.context.LifecycleDemo.getCases().find(c=>c.id==='VD-013');assert.equal(c.recovery.credits[0].matched,true);assert.equal(m.totals(c).residual,0);
 h=browserHarness();h.context.LifecycleDemo.openCase('VD-013');h.click({act:'vrdispute'});html=h.nodes.get('app').innerHTML;
 assert.match(html,/Dispute · simulated/);assert.match(html,/Investigate the dispute/);assert.match(html,/Contest the dispute/);assert.doesNotMatch(html,/Review FO correction/);
});
test('Back Office shows sales pulled from SAP and the AI-drafted debit note',()=>{const h=browserHarness();h.context.LifecycleDemo.openCase('VD-012');const html=h.nodes.get('app').innerHTML;assert.match(html,/Sales pulled from SAP/);assert.match(html,/Debit note drafted by AI agent/);assert.match(html,/Sold \(SAP\)/);assert.match(html,/SAP sales pulled/);});
