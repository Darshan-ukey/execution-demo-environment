'use strict';
// Back office variations from the DTP, negative intake emails, the domain allow-list and the optional approval PDF.
const test=require('node:test'),assert=require('node:assert/strict'),m=require('../core/lifecycle-model');
const {applyAction}=require('../core/lifecycle-store');
const mail=require('../core/lifecycle-mail'),intake=require('../core/lifecycle-intake');
function toCollection(id='LC-S01',vendor){const c=m.makeCases().find(c=>c.scenario===id&&(!vendor||c.vendorCode===vendor));if(c.stage===0){if(c.frontOffice.fieldReviews?.reseller?.status==='REVIEW')m.reviewFoField(c,'reseller','QA','Source independently verified');if(c.clarificationPending)m.reply(c);m.submitFo(c);}if(c.stage===1)m.submitBo(c);return c;}
function finish(c){m.submitRecovery(c);m.acknowledgeAP(c,'Finance QA');m.submitRecovery(c);assert.equal(c.stage,4);assert.equal(m.totals(c).residual,0);}
const act=(c,type,extra={})=>applyAction(c,{type,...extra},{actor:'QA'});

test('every vendor reply scenario has a label',()=>{for(const k of m.VENDOR_REPLIES)assert.ok(m.VENDOR_REPLY_LABELS[k],k);});
test('partial credit leaves a short payment that the vendor pays after a reminder',()=>{
 const c=toCollection('LC-S01');act(c,'VENDOR_REPLY',{scenario:'PARTIAL_CREDIT'});const r=c.recovery;
 assert.equal(r.shortPayment.state,'OPEN');assert.ok(m.totals(c).residual>0);
 assert.throws(()=>act(c,'BALANCE_CREDIT'),/reminder/);
 act(c,'FOLLOW_UP');act(c,'BALANCE_CREDIT');assert.equal(m.totals(c).residual,0);finish(c);
});
test('a refused balance becomes a dispute that a supervisor can write off',()=>{
 const c=toCollection('LC-S01');act(c,'VENDOR_REPLY',{scenario:'PARTIAL_CREDIT'});act(c,'FOLLOW_UP');act(c,'BALANCE_REFUSED');
 assert.equal(c.queue,'Disputes');assert.throws(()=>act(c,'DISPUTE_WRITE_OFF',{reason:'Below recovery threshold'}),/Investigate/);
 act(c,'INVESTIGATE');assert.throws(()=>act(c,'DISPUTE_WRITE_OFF',{reason:''}));
 act(c,'DISPUTE_WRITE_OFF',{reason:'Below recovery threshold, approved by supervisor'});
 assert.equal(c.recovery.dispute.state,'RESOLVED_WRITE_OFF');assert.equal(m.totals(c).residual,0);finish(c);
});
test('one debit note settled by two credit notes closes without matching',()=>{const c=toCollection('LC-S01');act(c,'VENDOR_REPLY',{scenario:'SPLIT_CREDIT'});assert.equal(c.recovery.credits.length,2);assert.equal(m.totals(c).residual,0);finish(c);});
test('an overpayment leaves an excess credit that is refunded before close',()=>{
 const c=toCollection('LC-S01');act(c,'VENDOR_REPLY',{scenario:'OVERPAYMENT'});const x=c.recovery.credits.find(x=>x.overpayment);
 assert.ok(x&&!x.matched);assert.throws(()=>m.submitRecovery(c));act(c,'RESOLVE_UNMATCHED');assert.ok(x.resolution);finish(c);
});
test('a credit quoting the wrong reference is matched by Collections on amount and programme',()=>{
 const c=toCollection('LC-S01');act(c,'VENDOR_REPLY',{scenario:'WRONG_REFERENCE'});const x=c.recovery.credits[0];
 assert.equal(x.wrongRef,true);assert.equal(x.matched,false);assert.throws(()=>act(c,'RESOLVE_UNMATCHED'));
 act(c,'MATCH_CREDIT');assert.equal(x.matched,true);finish(c);
});
test('a rejected claim goes to Disputes and closes after resubmission and the extra credit',()=>{
 const c=toCollection('LC-S01');act(c,'VENDOR_REPLY',{scenario:'REJECTED'});assert.equal(c.queue,'Disputes');assert.equal(c.recovery.dispute.rejected,true);
 act(c,'INVESTIGATE');act(c,'RESUBMIT',{reason:'SAP sales lines support every unit claimed'});m.receiveCredit(c,{supplement:true});
 assert.equal(c.recovery.dispute.state,'RESOLVED_CREDIT');finish(c);
});
test('no response is chased and then paid',()=>{
 const c=toCollection('LC-S01');act(c,'VENDOR_REPLY',{scenario:'NO_RESPONSE'});assert.ok(c.recovery.noResponse);assert.equal(m.totals(c).credit,0);
 act(c,'FOLLOW_UP');m.receiveCredit(c);assert.equal(m.totals(c).residual,0);finish(c);
});

// Intake: which senders are accepted.
const env={VD_LIFECYCLE_INTAKE_MODE:'PM_GTM_MAIL',VD_LIFECYCLE_PM_GTM_SENDER:'pm.owner@wns.com',VD_LIFECYCLE_PM_GTM_DOMAINS:'wns.com, capgemini.com'};
test('anyone at an allowed domain is accepted, look-alike domains are not',()=>{
 for(const s of ['pm.owner@wns.com','Other Person <other.person@WNS.com>','someone@capgemini.com'])assert.equal(intake.authorized(s,{},env),true,s);
 for(const s of ['x@notwns.com','x@wns.com.evil.test','x@mail.capgemini.com','x@example.test'])assert.equal(intake.authorized(s,{},env),false,s);
 assert.equal(intake.authorized('other@wns.com',{},{...env,VD_LIFECYCLE_PM_GTM_DOMAINS:''}),false);
 assert.match(intake.senderQuery(env),/from:pm\.owner@wns\.com/);assert.match(intake.senderQuery(env),/from:@capgemini\.com/);
});

// Intake: negative emails.
const body=(extra='')=>`Program: PRG-AST-777\nVendor: Aster Technologies\n${extra}Approval: APP-AST-777\nReseller: R-AST-01\nValid: 2026-12-01 to 2026-12-31\n\nSKU | Qty | Discount\nAST-TAB-10 | 100 | 10 USD off per unit\n`;
const reason=(b,opts)=>mail.check(mail.read('Price support',b),opts).issue?.reason||'';
test('the approval PDF is required unless the demo switch is on',()=>{
 assert.match(reason(body(),{attachments:[]}),/PDF is not attached/);
 assert.equal(reason(body(),{attachments:[],pdfOptional:true}),'');
 assert.equal(intake.pdfOptional({VD_LIFECYCLE_PDF_OPTIONAL:'true'}),true);assert.equal(intake.pdfOptional({}),false);
});
test('vendor code is checked against the vendor master',()=>{
 const o={attachments:[],pdfOptional:true};
 assert.equal(reason(body('Vendor code: AST\n'),o),'');
 assert.match(reason(body('Vendor code: NOR\n'),o),/belongs to Northstar Devices, not Aster Technologies/);
 assert.match(reason(body('Vendor code: ZZZ\n'),o),/ZZZ is not in the vendor master/);
 assert.match(reason(body().replace('Aster Technologies','Acme Gadgets'),o),/"Acme Gadgets" is not in the vendor list/);
 assert.equal(reason(body('Vendor code: AST\n').replace('Vendor: Aster Technologies\n',''),o),'');
});
test('missing details and bad lines are named for the requester',()=>{
 const o={attachments:[],pdfOptional:true};
 assert.match(reason(body().replace('Approval: APP-AST-777\n','').replace('Reseller: R-AST-01\n',''),o),/Missing from the email: approval reference, reseller/);
 assert.match(reason(body().replace('AST-TAB-10','AST-XYZ-99'),o),/AST-XYZ-99 is not in the Aster Technologies price list/);
 assert.match(reason(body().replace('R-AST-01','R-NOR-01'),o),/Reseller R-NOR-01 is not registered/);
 assert.match(reason(body().replace('10 USD off per unit','new cost 120'),o),/gives no vendor funding/);
});
test('a waived PDF case opens with the evidence marked not required and asks nothing about it',()=>{
 const {case:c}=mail.receive([],{from:'pm@wns.com',subject:'Price support PRG-AST-777',body:body(),attachments:[],pdfOptional:true,simulate:false});
 assert.equal(c.failure,null);assert.equal(c.frontOffice.approvalEvidence.waived,true);assert.equal(c.pendingClarification,undefined);
 const {case:d}=mail.receive([],{from:'pm@wns.com',subject:'Price support PRG-AST-778',body:body().replace(/777/g,'778'),attachments:[],simulate:false});
 assert.match(d.failure.reason,/PDF/);assert.equal(d.pendingClarification.recipient,'pm@wns.com');
});

// Swapping the AI provider with env vars alone.
test('LIFECYCLE_AI_PROVIDER=gemini sends the intake read to Gemini with the default model',async()=>{
 const {callModel}=require('../core/lifecycle-extraction');let url,headers;
 const fetchImpl=async(u,o)=>{url=u;headers=o.headers;return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{"fields":{},"lines":[]}'}]}}]})};};
 const r=await callModel({prompt:'p',body:'b'},{env:{AI_ENABLED:'true',LIFECYCLE_AI_PROVIDER:'gemini',GEMINI_API_KEY:'test',OPENROUTER_API_KEY:'old',OPENROUTER_MODEL:'openai/gpt-4o-mini'},fetchImpl});
 assert.equal(r.provider,'gemini');assert.equal(r.requestedModel,'gemini-2.5-flash');assert.match(url,/generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-2\.5-flash:generateContent/);assert.equal(headers['x-goog-api-key'],'test');
 await assert.rejects(callModel({prompt:'p',body:'b'},{env:{AI_ENABLED:'true',LIFECYCLE_AI_PROVIDER:'gemini'},fetchImpl}),/PROVIDER_NOT_CONFIGURED/);
});
