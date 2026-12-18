/* What each workbench step produced on this case, shown when a person clicks the step's tile.
   Reads only what the case already records: the source email, the Front Office record, SAP and AP receipts,
   the claim, the debit note, the vendor's reply, agent results and the history. */
(function(root){
'use strict';
const arr=v=>Array.isArray(v)?v:[];
const when=at=>{if(!at)return '';const d=new Date(at);return isNaN(d)?String(at):d.toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});};
// Agent results are stored by their own step names; these are the workbench steps they belong to.
const TASK_FOR={quality:'program-validation',claimqa:'claim-preparation',response:'collection-review',reconcile:'reconciliation',postqa:'closure-quality'};
// History entries that belong to each step, for cases run by hand as well as on autopilot.
const HISTORY={
 receive:/^Email received|^Reply received/,classify:/^Source authority|^Request classified/,extract:/^Fields prepared|^Email read/,completeness:/^Completeness checked/,
 calculate:/^Funding calculated/,quality:/policy_analysis|^Commercial validation/,verify:/^Verified/,sap:/^ERP adapter|^ERP load rejected|^Create SAP agreement/,
 readback:/^Read back from SAP|^Execution acknowledgement|^Program loaded|^Return source context/,
 sales:/^Eligible sales pulled|^Commercial simulation|^Commercial activity|^Sales and claim/,claim:/^Claim built|^Sales and claim/,claimqa:/debit_preparation/,approve:/^Debit approved/,
 issue:/^Debit documents|^Debit issued|^Debit note emailed/,send:/emailed to vendor|^Follow-up/,response:/^Vendor (credit|reply|dispute)|vendor_response|^No vendor reply/,
 match:/^Recovery matched/,confirm:/^Recovery confirmed/,route:/^AP instruction|^AP action/,reconcile:/exposure_analysis|^Recovery matched/,
 postqa:/quality_control/,post:/^AP posting/,clear:/^Clearing|^Ledger cleared/,close:/^Case closed/};

function tasks(c){return arr(c.agentWorkflow?.tasks);}
function agentResult(c,stepId,entries){
 const ids=new Set(entries.map(e=>e.taskId).filter(Boolean));
 const list=tasks(c).filter(t=>ids.has(t.taskId)||t.stepId===TASK_FOR[stepId]);
 return list.at(-1)||null;
}
/** Master data checks the intake agent runs: vendor, vendor code against vendor name, reseller, SKUs on the price list. */
function masterChecks(c){const V=root.LifecycleMail?.VENDORS;if(!V)return [];const read=c.readFields||{},code=String(c.vendorCode||'').toUpperCase(),v=V[code],out=[];
 out.push(['Vendor is in the vendor master',!!v,v?v.name+' · '+code:(read.vendor||c.vendor||'not found')]);
 if(read.vendorCode||code){const given=String(read.vendorCode||code).toUpperCase(),owner=Object.keys(V).find(k=>given===k||given.endsWith('-'+k)||given.startsWith(k+'-')||given.includes(k));out.push(['Vendor code matches the vendor name',!!v&&owner===code,(read.vendorCode||code)+' → '+(owner?V[owner].name:'unknown code')+(read.vendor&&v&&read.vendor!==v.name?' (email says '+read.vendor+')':'')]);}
 const res=String(c.reseller||'').toUpperCase();if(v&&res)out.push(['Reseller is registered with '+v.name,v.resellers.includes(res),res]);
 if(v&&c.origin==='EMAIL'){const skus=arr(c.readLines).map(l=>l.sku).filter(Boolean);if(skus.length){const off=skus.filter(k=>!v.skus[k]);out.push(['Every SKU is on the '+v.name+' price list',!off.length,off.length?'Not listed: '+off.join(', '):skus.join(', ')]);}}
 return out;}
function stepList(c,stage,h){
 if(c.autopilot&&root.LifecycleAutopilot)return root.LifecycleAutopilot.view(c,stage);
 return h.steps.view(c,stage,{}).map(s=>({...s,entries:[]}));
}
/** The step to show when nobody has picked one: the latest finished step, else the one being worked on. */
function defaultStep(list){
 const stuck=list.find(s=>s.status==='failed'||s.status==='waiting'||s.status==='current');
 const done=list.filter(s=>s.status==='done');
 return (stuck&&!done.length?stuck:done.at(-1)||stuck||list[0])||null;
}

// Each section: {title, rows:[[label,value]], table:{head,rows}, text, pre, list}
function facts(c,stepId,h){
 const m=h.model,e=v=>v==null||v===''?'—':String(v),money=v=>h.money(c,v||0),S=[];
 const fo=c.frontOffice||{},lines=arr(fo.requestedLines).length?arr(fo.requestedLines):arr(c.readLines);
 const msg=c.sourceEmail||arr(c.messages)[0]||null,bo=c.backOffice||{},r=c.recovery||{},ap=r.ap||{};
 const lineTable=(list,withFunding)=>({head:['SKU','Reseller','Qty','Cost','Discount','Funding'].slice(0,withFunding?6:5),rows:list.map(l=>[e(l.sku),e(l.reseller),e(l.quantity),l.base==null?'—':money(l.base),l.discountLabel||l.rule||(l.rate!=null?money(l.rate)+' / unit':'—'),...(withFunding?[l.rate!=null&&l.quantity!=null?money(l.quantity*l.rate):'—']:[])])});
 const checks=list=>({list:arr(list).map(x=>({ok:x.status?x.status==='VALID':!!x.ok,na:x.status==='NOT_APPLICABLE'||x.status==='NA',text:x.reason||x.label||x.text||x.key||x.id}))});
 switch(stepId){
  case 'receive':
   S.push({title:'Case opened',rows:[['Case number',c.id],['Opened',when(c.receivedAt||c.history?.[0]?.at)],['Came in through',/^DEMO-INBOX-/.test(msg?.messageId||'')?'Demo inbox':msg?'Intake mailbox':'Scenario library']]});
   if(msg)S.push({title:'Email received',rows:[['From',msg.sender||msg.from],['Subject',msg.subject],['Received',when(msg.at||msg.receivedAt)],['Message',msg.messageId||msg.id],['Attachments',arr(c.attachments).map(a=>a.filename||a.name).join(', ')||'None']],pre:msg.body?String(msg.body).slice(0,1500):''});
   else S.push({text:'This case was loaded from the scenario library, so there is no email. The programme request came with the case: '+e(c.program)+' for '+e(c.vendor)+'.'});
   break;
  case 'classify':
   {const ex=c.extraction?.fields||{},conf=k=>ex[k]?.confidence!=null?' ('+Math.round(ex[k].confidence*100)+'% sure)':'',plain=v=>v==null||v===''?'—':String(v).replace(/_/g,' ').toLowerCase().replace(/^./,x=>x.toUpperCase());
   S.push({title:'How the request was classified',table:{head:['Field','Classified as'],rows:[['Request type',plain(fo.requestType||(c.version>1?'AMENDMENT':'NEW_PROGRAM'))+conf('requestType')],['Change type',fo.amendmentIntent?plain(fo.amendmentIntent):'Not an amendment'],['Pricing mode',plain(fo.pricingMode||c.pricingMode)+conf('pricingMode')],['Claim family',plain(c.issue||'standard')],['Vendor',e(c.vendor)+(c.vendorCode?' · '+c.vendorCode:'')],['Country and currency',e(c.country)+' / '+e(c.currency)],['Turnaround',e(c.tatType||'24h')],['Sender accepted as PM/GTM',msg?'Yes · '+e(msg.sender||msg.from):'Scenario library case']]}});}
   break;
  case 'extract':{
   const read=c.readFields||{};
   S.push({title:'Programme details read',rows:[['Programme',c.program],['Vendor',read.vendor||c.vendor],['Approval',read.approval||c.approval],['Valid from',read.validFrom||fo.validFrom],['Valid to',read.validTo||fo.validTo],['Pricing mode',fo.pricingMode||c.pricingMode],['Company code',fo.companyCode],['Read by',c.extractionRun?.mode==='LIVE_MODEL'?'AI model '+e(c.extractionRun.model):c.extractionRun?.mode==='RULE_READER'?'Rules reader':c.extractionRun?.mode||'Prepared with the case']]});
   if(lines.length)S.push({title:'SKU lines read · '+lines.length,table:{head:['SKU','Reseller','Qty','Cost','Discount','Quote in the email','Confidence'],rows:lines.map(l=>[e(l.sku),e(l.reseller),e(l.quantity),l.base==null?'—':money(l.base),l.discountLabel||l.rule||(l.rate!=null?money(l.rate)+' / unit':'—'),e(l.source?.quote||l.quote),l.confidence!=null?Math.round(l.confidence*100)+'%':'—'])}});
   const ex=c.extraction?.fields;if(ex&&typeof ex==='object')S.push({title:'Where each value came from',table:{head:['Field','Value','Quote in the email','Confidence'],rows:Object.entries(ex).map(([k,v])=>[k,e(v?.value),e(v?.source?.quote||v?.quote),v?.confidence!=null?Math.round(v.confidence*100)+'%':'—'])}});
   break;}
  case 'completeness':{
   const all=(m.foChecks?m.foChecks(c):[]).filter(x=>x.key!=='pricing'),res=x=>x.status==='VALID'?'Pass':x.status==='NA'||x.status==='NOT_APPLICABLE'?'Not needed':x.status==='REVIEW'?'Check':'Fail',show=v=>v==null||v===''?'—':Array.isArray(v)?v.join(' to '):String(v);
   const master=masterChecks(c),rows=[...master.map(x=>[x[0],x[1]?'Pass':'Fail',x[2]]),...all.map(x=>[x.reason||x.key,res(x),show(x.actual)])],passed=master.filter(x=>x[1]).length+all.filter(x=>x.status==='VALID').length;
   S.push({title:'Completeness checks · '+passed+' of '+rows.length+' pass',table:{head:['Check','Result','Found on the case'],rows}});
   if(c.failure)S.push({text:'Still missing: '+e(c.failure.reason||c.failure.code)});
   break;}
  case 'calculate':{
   const t=h.totals(c);
   const calc=arr(fo.preparedLines).length?arr(fo.preparedLines):lines,pct=l=>l.base&&l.rate!=null?' ('+Math.round(l.rate/l.base*1000)/10+'% of cost)':'';
   if(calc.length)S.push({title:'Discount maths per line',table:{head:['SKU','Qty','Cost','Funding per unit','How','Line funding'],rows:calc.map(l=>[e(l.sku),e(l.quantity),l.base==null?'—':money(l.base),l.rate==null?'—':money(l.rate)+pct(l),l.discountLabel||l.rule||(fo.pricingMode?String(fo.pricingMode).replace(/_/g,' ').toLowerCase():'—'),l.rate!=null&&l.quantity!=null?e(l.quantity)+' × '+money(l.rate)+' = '+money(l.quantity*l.rate):'—'])}});
   S.push({rows:[['Units approved',e(c.approved)],['Total funding',money(t.authorized)]]});
   const p=(m.foChecks?m.foChecks(c):[]).find(x=>x.key==='pricing');if(p)S.push({...checks([p])});
   break;}
  case 'verify':S.push({rows:[['Programme',c.program],['Total funding',money(h.totals(c).authorized)],['Requested by',msg?(msg.sender||msg.from):'Scenario library'],['Approval evidence',fo.approvalEvidence?.name||arr(c.attachments)[0]?.filename||'—']]});break;
  case 'quality':{
   const all=m.foChecks?m.foChecks(c):[];
   S.push({title:'What this step does',text:'Before anything goes to SAP, the Commercial validation agent checks the programme against the commercial rules: the references, currency and dates, the approved quantity against what is already used, any amendment, every authorised line once, and the funding against the pricing formula. The rules decide pass or fail. The AI explains any finding in plain words for the reviewer at Verify. If the AI does not answer within 20 seconds, the step passes on the rule results and says so, so it never stops a case on its own. (DTP step F17.)'});
   if(all.length)S.push({title:'Rule check results the agent explained · '+all.filter(x=>x.status==='VALID').length+' of '+all.length+' pass',...checks(all)});
   break;}
  case 'readback':{
   const rb=fo.readBack||(c.stage===0&&c.erp?.receipt&&m.readBack?m.readBack(c):null);
   if(rb)S.push({title:'Agreement read back from SAP'+(rb.id?' · '+rb.id:''),table:{head:['Field','Approved','In SAP','Match'],rows:arr(rb.checks).map(x=>[x.label,e(x.expected),e(x.found),x.ok?'Yes':'No'])}});
   else S.push({text:'Nothing read back yet. The verification agent reads the agreement back after it is created in SAP.'});
   break;}
  case 'sap':{
   const rec=c.erp?.receipt||fo.loadReceipt;
   if(rec)S.push({title:'SAP agreement',rows:[['Receipt',rec.id],['Agreement',rec.agreement+(rec.version?' · v'+rec.version:'')],['Status',rec.status],['Lines',e(rec.lineCount)],['Units',e(rec.quantity)],['Authorised',money(rec.authorizedValue)],['Mode',rec.mode==='SIMULATED_ERP'?'Simulated SAP':rec.mode]]});
   const tries=arr(c.erp?.attempts);if(tries.length)S.push({title:'Attempts',table:{head:['Try','Status','By','Error'],rows:tries.map(a=>[e(a.attempt),e(a.status),e(a.actor),e(a.error)])}});
   if(!rec)S.push({text:'No SAP receipt on this case yet.'});
   break;}
  case 'sales':{
   S.push({title:'What this step does',text:'After the programme is loaded, resellers sell the products under it. This step plays that commercial activity: the SAP connector pulls the sales made against the programme (simulated here) and marks which are eligible. Only units actually sold can be claimed from the vendor. The next step builds the claim from these sales.'});
   const src=arr(bo.sourceLines);
   if(src.length)S.push({title:'Sales pulled from SAP (simulated) · '+src.reduce((n,l)=>n+(l.quantity||0),0)+' units',table:{head:['Invoice','SKU','Reseller','Date','Qty','Eligible'],rows:src.map(l=>[e(l.invoice),e(l.sku),e(l.reseller),e(l.date),e(l.quantity),l.eligible===false?'No'+(l.reason?' · '+l.reason:''):'Yes'])}});
   S.push({rows:[['Approved in the programme',e(c.approved)+' units'],['Sold against it',e(c.sold)+' units'],['Not sold, not claimed',Math.max(0,(c.approved||0)-(c.sold||0))+' units']]});
   break;}
  case 'claim':{
   const prep=arr(bo.preparedLines),t=h.totals(c),by={};
   for(const l of prep){const k=l.sku+'|'+l.rate;by[k]=by[k]||{sku:l.sku,rate:l.rate,qty:0};by[k].qty+=l.quantity||0;}
   S.push({title:'What this step does',text:'The Claim agent turns the eligible sales from step 1 into the claim and checks it can be admitted: entitlement left on the programme, units claimed before, no second claim for the same sales, the payee and the claim lines. The sales themselves are on step 1.'});
   S.push({rows:[['Claim amount',money(t.claim)],['Built from',prep.length+' eligible sales line'+(prep.length===1?'':'s')+' (step 1)'],['Claimed before',e(bo.previouslyClaimed)],['Returns netted',e(bo.returns)],['Excluded lines',e(arr(bo.excluded).length)],['Payee',bo.payee||c.payee]]});
   const rows=Object.values(by);if(rows.length)S.push({title:'Claim by SKU',table:{head:['SKU','Units claimed','Funding per unit','Amount'],rows:rows.map(x=>[e(x.sku),e(x.qty),money(x.rate),money(x.qty*(x.rate||0))])}});
   if(m.boChecks){const list=m.boChecks(c);if(list.length)S.push({title:'Admission checks · '+list.filter(x=>x.ok).length+' of '+list.length+' pass',...checks(list)});}
   break;}
  case 'approve':S.push({rows:[['Claim amount',money(h.totals(c).claim)],['Vendor',c.vendor],['Payee',bo.payee||c.payee]]});break;
  case 'issue':{
   const notes=arr(c.debitNotes).length?arr(c.debitNotes):arr(r.documents);
   if(notes.length)S.push({title:'Debit notes',table:{head:['Debit note','Units','Amount','Status'],rows:notes.map(d=>[e(d.id),e(d.quantity),money(d.amount),e(d.status)])}});
   const claimLines=notes.flatMap(d=>arr(d.lines).filter(l=>l.eligible!==false).map(l=>[e(d.id),e(l.sku),e(l.invoice),e(l.quantity),money(l.rate),money(Math.round(l.quantity*l.rate*100)/100)]));
   if(claimLines.length)S.push({title:'Claim lines',table:{head:['Debit note','SKU','Invoice','Units','Rate','Line amount'],rows:claimLines}});
   if(!notes.length)S.push({text:'No debit note issued yet.'});
   const sent=c.debitNoteEmail;if(sent?.body)S.push({title:'Debit note email',rows:[['To',sent.to],['Subject',sent.subject]],pre:String(sent.body).slice(0,4000)});
   break;}
  case 'send':{
   const mail=c.debitNoteEmail;
   if(mail)S.push({title:'Email to the vendor',rows:[['From',mail.from],['To',mail.to],['Subject',mail.subject],['Status',mail.status==='SENT_SIMULATED'?'Sent (simulated)':mail.status]],pre:String(mail.body||'').slice(0,4000)});
   const f=arr(r.followups);if(f.length)S.push({title:'Follow-ups',table:{head:['When','Note'],rows:f.map(x=>[when(x.at),e(x.note||x.reason||x.id)])}});
   if(!mail&&!f.length)S.push({text:'Nothing sent to the vendor yet.'});
   break;}
  case 'response':case 'match':{
   const cr=arr(r.credits);
   // The vendor's reply itself, in the working pane: the simulated email if one was written, otherwise what the vendor sent.
   if(stepId==='response'){const sim=arr(c.history).filter(x=>x.simulatedReply&&/^Vendor reply/.test(x.title||'')).at(-1)?.simulatedReply;
    const vendorAddr='claims@'+String(c.vendorCode||'vendor').toLowerCase()+'.example.test';
    if(sim)S.push({title:'Vendor reply email',rows:[['From',sim.from||vendorAddr],['Subject',sim.subject],['Written by',sim.writtenBy]],pre:String(sim.body||'').slice(0,4000)});
    else if(cr.length||r.dispute){const refs=arr(r.documents).map(d=>d.id).join(', ');
     const lines=[...cr.map(x=>'Credit note '+x.id+' for '+money(x.amount)+' ('+e(x.quantity)+' units), quoting debit note '+(arr(x.debitRefs).join(', ')||x.quotedRef||refs)+'.'+(arr(x.lines).length?'\n'+x.lines.map(l=>'  '+l.sku+': '+l.quantity+' units, '+money(l.amount)).join('\n'):'')),...(r.dispute?['We dispute '+e(r.dispute.disputedUnits)+' units ('+money(r.dispute.amount)+'). Reason: '+e(r.dispute.reason)]:[])];
     S.push({title:'Vendor reply',rows:[['From',vendorAddr],['Subject','Re: Vendor debit note '+refs]],pre:'Dear Vendor Debit team,\n\n'+lines.join('\n\n')+'\n\nRegards,\n'+(c.vendor||'The vendor')+' claims team'});}}
   if(cr.length)S.push({title:'Vendor credit notes',table:{head:['Credit note','Quotes debit note','Units','Amount','Matched'],rows:cr.map(x=>[e(x.id),e(arr(x.debitRefs).join(', ')||x.quotedRef),e(x.quantity),money(x.amount),x.matched?'Yes':'No'])}});
   if(r.dispute)S.push({title:'Vendor dispute',rows:[['Dispute',r.dispute.id],['Units disputed',e(r.dispute.disputedUnits)],['Amount',money(r.dispute.amount)],['Reason',r.dispute.reason]]});
   if(r.noResponse)S.push({text:'The vendor has not replied.'});
   if(stepId==='match'&&arr(r.allocations).length)S.push({title:'Credit matched to debit',table:{head:['Credit','Debit','Amount'],rows:r.allocations.map(a=>[e(a.creditId),e(a.debitId),money(a.amount)])}});
   if(!cr.length&&!r.dispute&&!r.noResponse)S.push({text:'No reply from the vendor yet.'});
   break;}
  case 'confirm':case 'reconcile':{
   const t=h.totals(c);S.push({rows:[['Claimed',money(t.claim)],['Credited',money(t.credit)],['Adjustment',money(t.adjustment)],['Open balance',money(t.residual)]]});
   if(m.recoveryChecks){const list=m.recoveryChecks(c);if(list.length)S.push({title:'Checks · '+list.filter(x=>x.ok).length+' of '+list.length+' pass',...checks(list)});}
   break;}
  case 'route':case 'postqa':{
   const i=ap.instruction;if(i)S.push({title:'AP instruction',rows:[['Instruction',i.id],['Route',i.route],['Payee',i.payee],['Original claim',money(i.originalClaim)],['Credit',money(i.credit)],['Adjustment',money(i.adjustment)],['Debit notes',arr(i.debitRefs).join(', ')],['Mapping',i.mapping]]});
   else S.push({text:'No AP instruction yet.'});
   break;}
  case 'post':{const a=ap.ack;S.push(a?{title:'AP posting',rows:[['Posting',a.id],['For instruction',a.instructionId],['Company code',a.companyCode],['Status',a.status||'Acknowledged (simulated)']]}:{text:'Not posted yet.'});break;}
  case 'clear':{const k=ap.clearing||r.clearing;S.push({rows:[['Cleared',c.cleared?'Yes':'No'],['Clearing receipt',k?.id||'—'],['Open balance',money(h.totals(c).residual)]]});break;}
  case 'close':S.push({rows:[['Closed',c.stage===4?'Yes':'Not yet'],['Closed at',when(arr(c.history).filter(x=>/Case closed/.test(x.title)).at(-1)?.at)],['History entries',e(arr(c.history).length)]]});break;
 }
 return S;
}

function render(sections,h){
 const e=h.esc;
 return sections.map(s=>`<section class="so-sec">${s.title?`<h4>${e(s.title)}</h4>`:''}${s.text?`<p>${e(s.text)}</p>`:''}`
  +(s.rows?`<dl class="so-rows">${s.rows.filter(([,v])=>v!==undefined&&v!==null&&v!=='').map(([k,v])=>`<div><dt>${e(k)}</dt><dd>${e(v)}</dd></div>`).join('')}</dl>`:'')
  +(s.table&&s.table.rows.length?`<div class="table-scroll"><table class="so-table"><thead><tr>${s.table.head.map(x=>`<th>${e(x)}</th>`).join('')}</tr></thead><tbody>${s.table.rows.map(r=>`<tr>${r.map(x=>`<td>${e(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'')
  +(s.list?`<ul class="so-checks">${s.list.map(x=>`<li class="${x.ok?'ok':x.na?'na':'bad'}"><i>${x.ok?'✓':x.na?'–':'✕'}</i>${e(x.text)}</li>`).join('')}</ul>`:'')
  +(s.pre?`<pre class="so-pre">${e(s.pre)}</pre>`:'')+'</section>').join('');
}

/** The panel under the step tiles: what the chosen step did on this case. */
function panel(c,stage,h,focus){
 const list=stepList(c,stage,h);if(!list.length)return '';
 const picked=(focus&&list.find(s=>s.id===focus))||defaultStep(list);if(!picked)return '';
 const i=list.indexOf(picked),entries=arr(picked.entries),last=entries.at(-1),e=h.esc;
 const STATUS={done:'Done',current:'Working on it',waiting:'Waiting',failed:'Failed',pending:'Not started'};
 const hist=arr(c.history).filter(x=>HISTORY[picked.id]?.test((x.title||'')+' '+(x.detail||'')));
 const task=agentResult(c,picked.id,entries);
 let body='';
 if(picked.status==='pending')body=`<p class="so-empty">This step has not run yet. ${e(h.steps.OWNER?.[picked.id]||'The team')} does it after ${e(list[i-1]?.name||'the case opens')}.</p>`;
 else{
  const top=[];if(last?.detail)top.push(`<p class="so-said">${e(last.detail)}</p>`);
  if(task?.output){const o=task.output;top.push(`<section class="so-sec so-agent"><h4>${e(h.steps.agentName?h.steps.agentName(task.agentId):task.agentId)} · result</h4><p>${e(o.summary||'')}</p>${arr(o.findings).length?`<h5>Findings</h5><ul>${o.findings.map(f=>`<li>${e(f)}</li>`).join('')}</ul>`:''}${arr(o.nextActions).length?`<h5>Suggested next</h5><ul>${o.nextActions.map(f=>`<li>${e(f)}</li>`).join('')}</ul>`:''}<small>${e(task.execution?.mode==='SIMULATED_AGENT'?'Simulated agent in this demo':task.execution?.mode==='RULES_FALLBACK'?(task.stepId==='program-validation'?'AI explanation unavailable, passed on rule checks':'Checked by rules: the AI service was unavailable')+(task.diagnostic?.httpStatus?' (HTTP '+task.diagnostic.httpStatus+')':task.diagnostic?.failure==='TIMEOUT'?' (no answer in time)':''):[task.execution?.provider,task.execution?.model].filter(Boolean).join(' · ')||task.execution?.mode||'')}${task.finishedAt?' · '+e(when(task.finishedAt)):''}${task.attempt>1?' · try '+task.attempt:''}</small></section>`);}
  const U=root.LifecycleAutopilotUI,vals=U?.stepValues&&picked.status==='done'?U.stepValues(c,picked.id,h):'';
  if(vals)top.push(`<section class="so-sec so-values"><h4>Step values</h4>${vals}</section>`);
  if(U?.stepValues&&c.control==='HUMAN'&&['current','waiting','failed'].includes(picked.status))top.push(`<section class="so-sec so-values"><h4>Step values · you hold the case</h4>${U.stepValues(c,picked.id,h)}<button class="small primary" data-act="stepbyhand">Fill in and mark complete</button></section>`);
  body=top.join('')+render(facts(c,picked.id,h),h);
  if(hist.length)body+=`<details class="so-hist"><summary>Recorded on the case · ${hist.length}</summary><ul>${hist.map(x=>`<li><strong>${e(x.title)}</strong> ${e(x.detail||'')} <small>${e(x.actor||'')} · ${e(when(x.at))}</small></li>`).join('')}</ul></details>`;
 }
 const AP=root.LifecycleAutopilot,waits=AP?.simWaits&&stage===c.stage&&picked.status!=='done'&&!h.viewingRun?AP.simWaits(c).filter(w=>w.stepId===picked.id&&(h.remote||!w.email)):[];
 // Step 9 ends the Front Office: a clear green result says the programme in SAP matches what was approved.
 if(picked.id==='readback'&&picked.status==='done'&&h.model?.readBack){let rb=null;try{rb=c.frontOffice?.readBack||h.model.readBack(c);}catch{}
  const all=arr(rb?.checks),ok=all.filter(x=>x.ok).length;
  if(all.length)body=(ok===all.length?`<section class="so-sec so-validated" role="status"><h4>✓ Validated: programme ${e(c.program)} matches SAP</h4><p>${ok} of ${all.length} fields match the approved programme${rb.id?' · agreement '+e(rb.id):''}. The Front Office is complete.${(()=>{try{const n=root.LifecycleAutopilot?.nextMove?.(c);return n?.kind==='HANDOVER'&&n.to==='Back Office'?' Press Start Back Office to go on.':'';}catch{return '';}})()}</p></section>`
   :`<section class="so-sec so-mismatch" role="status"><h4>✕ SAP does not match the approved programme</h4><p>${ok} of ${all.length} fields match. Check the rows marked No below.</p></section>`)+body;}
 if(waits.length)body=`<section class="so-sec so-sim"><h4>Waiting on ${e(waits[0].who)}</h4>${waits.map(w=>`<button class="primary" data-act="simreply" data-kind="${e(w.kind)}">${e(w.label)}</button>`).join(' ')}<small>An agent writes a fresh reply within this programme\u2019s rules.</small></section>`+body;
 const by=last?.by||picked.by||'',at=last?.at||task?.finishedAt||hist.at(-1)?.at;
 return `<div class="step-output" data-step-output="${e(picked.id)}"><div class="so-head"><div><span class="eyebrow">${e(h.STAGES[stage])} · step ${i+1} of ${list.length}</span><h3>${e(picked.name)}</h3><small>${e(STATUS[picked.status]||picked.status)}${by?' · '+e(by):''}${at?' · '+e(when(at)):''}</small></div>`
  +`<div class="so-nav">${i>0?`<button class="small" data-stepout="${e(list[i-1].id)}">← Step ${i}</button>`:''}${i<list.length-1?`<button class="small" data-stepout="${e(list[i+1].id)}">Step ${i+2} →</button>`:''}${focus?`<button class="small" data-stepout="">Follow the latest step</button>`:'<span class="so-follow">Following the latest step</span>'}</div></div>${body}</div>`;
}
const API={panel,facts,defaultStep,stepList,TASK_FOR};
if(typeof module!=='undefined'&&module.exports)module.exports=API;root.LifecycleStepOutput=API;
})(typeof window!=='undefined'?window:globalThis);
