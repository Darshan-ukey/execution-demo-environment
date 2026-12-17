/* Email intake: reads a program email, checks it against the sample price list,
   calculates each SKU line and opens or updates a case. No prepared answers. */
(function(root){
'use strict';
const model=typeof module!=='undefined'&&module.exports?require('./lifecycle-model'):root.LifecycleModel;
const item=(cost,mrp)=>({cost,mrp});
const DESIGNATED='pm-gtm@example.test';
const VENDORS=Object.freeze({
 AST:{name:'Aster Technologies',country:'SG',currency:'USD',tat:'2h',resellers:['R-AST-01','R-AST-02'],skus:{'AST-TAB-10':item(95,100),'AST-PH-128':item(420,449),'AST-BUD-02':item(38,45),'AST-WCH-44':item(180,199)}},
 NOR:{name:'Northstar Devices',country:'DE',currency:'EUR',tat:'same-day',resellers:['R-NOR-01','R-NOR-02'],skus:{'NOR-LAP-14':item(760,849),'NOR-MON-27':item(210,249),'NOR-DOC-01':item(88,99)}},
 MER:{name:'Meridian Systems',country:'MY',currency:'USD',tat:'24h',resellers:['R-MER-01','R-MER-02'],skus:{'MER-RTR-6E':item(130,149),'MER-SWT-24':item(310,349),'MER-AP-12':item(155,179)}}
});
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const MONTHS=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function isoDate(text){
 let m=String(text).match(/(\d{4})-(\d{2})-(\d{2})/);if(m)return m[0];
 m=String(text).match(/(\d{1,2})(?:st|nd|rd|th)?[\s-]+([A-Za-z]{3,9})[\s,-]+(\d{4})/);if(!m)return null;
 const month=MONTHS.indexOf(m[2].slice(0,3).toLowerCase())+1;return month?`${m[3]}-${String(month).padStart(2,'0')}-${m[1].padStart(2,'0')}`:null;
}
function discount(text){
 const t=String(text||'').trim();let m;
 if((m=t.match(/^(\d+(?:\.\d+)?)\s*%\s*(?:off|on|of)?\s*(?:the\s+)?(mrp|list|srp|cost)/i)))return {type:/cost/i.test(m[2])?'PCT_COST':'PCT_MRP',value:Number(m[1])};
 if((m=t.match(/^(?:new (?:net )?cost|net cost)\D{0,5}(\d+(?:\.\d+)?)/i)))return {type:'NEW_COST',value:Number(m[1])};
 if((m=t.match(/^(?:USD|EUR|\$|€)?\s*(\d+(?:\.\d+)?)\s*(?:USD|EUR)?\s*(?:off(?!\s*\w)|per unit|\/ ?unit|off per unit|flat|fixed)/i)))return {type:'FIXED',value:Number(m[1])};
 return null;
}
const TAT_WORDS=[[/^\s*1\s*h/i,'1h'],[/^\s*2\s*h/i,'2h'],[/same[\s-]*day/i,'same-day'],[/^\s*24\s*h/i,'24h']];
const LABELS={vendorCode:/^(?:vendor|supplier)\s*(?:code|id|number|no\.?)$/i,program:/^(?:program(?:me)?(?:\s*(?:id|ref(?:erence)?|number|no\.?))?)$/i,vendor:/^(?:vendor|supplier|brand)$/i,approval:/^(?:approval(?:\s*(?:ref(?:erence)?|id|number|no\.?))?)$/i,reseller:/^(?:reseller|customer|partner)(?:\s*(?:id|code))?$/i,valid:/^(?:valid(?:ity)?|period|program dates?)$/i,validFrom:/^(?:valid ?from|start(?: date)?|from)$/i,validTo:/^(?:valid ?(?:to|until|till)|end(?: date)?|due date)$/i,tat:/^(?:tat|turnaround|priority)$/i};
/** Turns an email into the fields and SKU lines that are actually written in it. */
function read(subject,body){
 const fields={},lines=[];
 for(const raw of String(body||'').split(/\r?\n/)){
  const row=raw.trim();
  // Quoted history is the earlier mail, not new terms.
  if(/^On .{5,200} wrote:$/i.test(row)||/^-{3,}\s*(original|forwarded) message/i.test(row))break;
  if(row.startsWith('>'))continue;
  if(row.includes('|')){
   const cells=row.replace(/^\||\|$/g,'').split('|').map(x=>x.trim());
   if(cells.length<3||/^sku$/i.test(cells[0])||/^[-: ]+$/.test(cells[0]))continue;
   const qty=Number(cells[1].replace(/[, ]|units?/gi,'')),cost=cells.length>3?Number(cells[2].replace(/[^\d.]/g,'')):null;
   lines.push({sku:cells[0].toUpperCase(),quantity:qty,cost,rule:cells.at(-1)});continue;
  }
  const m=row.match(/^([A-Za-z][A-Za-z .]{1,30}?)\s*[:=]\s*(.+)$/);if(!m)continue;
  const key=Object.keys(LABELS).find(k=>LABELS[k].test(m[1].trim()));if(!key)continue;
  const value=m[2].trim();
  if(key==='valid'){const parts=value.split(/\s+(?:to|until|till|through|-|–)\s+/i);fields.validFrom=isoDate(parts[0]);fields.validTo=isoDate(parts[1]||'');}
  else if(key==='validFrom'||key==='validTo')fields[key]=isoDate(value);
  else if(key==='tat')fields.tat=TAT_WORDS.find(([re])=>re.test(value))?.[1];
  else fields[key]=value;
 }
 const all=String(subject||'')+'\n'+String(body||'');
 if(!fields.program)fields.program=all.match(/\bPRG-[A-Z0-9]+-[A-Z0-9]+\b/i)?.[0];
 if(fields.program)fields.program=fields.program.toUpperCase().replace(/[^A-Z0-9-].*$/,'');
 return {fields,lines};
}
const codeOf=fields=>{const k=String(fields.vendorCode||'').trim().toUpperCase().replace(/^V(?:END(?:OR)?)?-/,'');return VENDORS[k]?k:null;};
const byName=fields=>Object.keys(VENDORS).find(code=>fields.vendor&&VENDORS[code].name.toLowerCase().startsWith(fields.vendor.toLowerCase().split(' ')[0]))||null;
const vendorOf=(fields,lines)=>byName(fields)||(fields.vendor?null:codeOf(fields)||(fields.vendorCode?null:Object.keys(VENDORS).find(code=>lines[0]?.sku.startsWith(code+'-'))))||null;
/** Checks in the order the steps run; the first problem names the step that failed. */
const pdfOf=list=>(list||[]).find(a=>/pdf/i.test(a.mimeType||a.mime_type||'')&&/\.pdf$/i.test(a.filename||'')&&(a.size??a.size_bytes??0)>0);
function check({fields,lines,doubts=[]},{attachments,pdfOptional=false}={}){
 const problem=(stepId,reason)=>({stepId,reason}),code=vendorOf(fields,lines),v=code&&VENDORS[code];
 const calculated=[];
 let issue=null;const flag=(stepId,reason)=>{if(!issue)issue=problem(stepId,reason);};
 if(!fields.program&&!lines.length)flag('classify','This does not read like a program request: no program reference and no SKU lines');
 if(!lines.length)flag('extract','No SKU lines were found in the email');
 const missing=[['program','program reference'],['approval','approval reference'],['reseller','reseller'],['validFrom','start date'],['validTo','end date']].filter(([k])=>!fields[k]).map(x=>x[1]);
 if(missing.length)flag('extract','Missing from the email: '+missing.join(', '));
 if(doubts.length)flag('extract','The AI reader was not confident about: '+doubts.join(', '));
 const asks=[...missing];
 if(!v)flag('completeness',fields.vendor?`Vendor "${fields.vendor}" is not in the vendor list`:fields.vendorCode?`Vendor code ${fields.vendorCode} is not in the vendor master`:'Vendor could not be identified');
 if(v&&fields.vendorCode){const given=codeOf(fields);if(!given)flag('completeness',`Vendor code ${fields.vendorCode} is not in the vendor master`);else if(given!==code)flag('completeness',`Vendor code ${fields.vendorCode} belongs to ${VENDORS[given].name}, not ${v.name}`);}
 if(v&&fields.reseller&&!v.resellers.includes(fields.reseller.toUpperCase()))flag('completeness',`Reseller ${fields.reseller} is not registered with ${v.name}`);
 if(fields.validFrom&&fields.validTo&&fields.validFrom>fields.validTo)flag('completeness','End date is before start date');
 lines.forEach((l,i)=>{
  const listed=v?.skus[l.sku],d=discount(l.rule),n=i+1;
  if(!Number.isSafeInteger(l.quantity)||l.quantity<=0)flag('extract',`Line ${n}: quantity is not a whole number`);
  if(v&&!listed)flag('completeness',`SKU ${l.sku} is not in the ${v.name} price list`);
  if(listed&&l.cost!=null&&round(l.cost)!==listed.cost)flag('completeness',`${l.sku}: cost in email ${l.cost} differs from price list ${listed.cost}`);
  if(!d){flag('calculate',`Line ${n}: discount "${l.rule}" could not be understood`);asks.push('discount for '+l.sku);}
  if(!listed||!d||!(l.quantity>0))return;
  const {cost,mrp}=listed;
  const net=round(d.type==='FIXED'?cost-d.value:d.type==='PCT_COST'?cost*(1-d.value/100):d.type==='PCT_MRP'?mrp*(1-d.value/100):d.value);
  const rate=round(cost-net);
  if(rate<=0||net<0){flag('calculate',`${l.sku}: ${l.rule} gives no vendor funding against cost ${cost}`);return;}
  const label={FIXED:'Fixed amount',PCT_COST:d.value+'% off cost',PCT_MRP:`${d.value}% off MRP (${mrp})`,NEW_COST:'New net cost'}[d.type];
  calculated.push({id:'L'+n,sku:l.sku,reseller:String(fields.reseller||'').toUpperCase(),currency:v.currency,quantity:l.quantity,base:cost,mrp,rate,discountType:d.type,discountValue:d.value,discountLabel:label,rule:l.rule});
 });
 if(!pdfOf(attachments)&&!pdfOptional){flag('completeness','Supporting approval PDF is not attached');asks.push('supporting approval PDF');}
 return {code,vendor:v,lines:calculated,issue,asks};
}
/** Writes what was read back onto the case. Used on arrival, on a reply and after a manual correction. */
function apply(c,parsed){
 const {code,vendor,lines,issue,asks}=check(parsed,{attachments:c.attachments,pdfOptional:!!c.pdfOptional}),f=parsed.fields,pdf=pdfOf(c.attachments),waived=!pdf&&!!c.pdfOptional;
 const quantity=lines.reduce((n,l)=>n+l.quantity,0),sales=lines.map(l=>({...l,quantity:Math.ceil(l.quantity*3/4)}));
 Object.assign(c,{vendor:vendor?.name||f.vendor||'Vendor not identified',vendorCode:code||'UNK',country:vendor?.country||'SG',currency:vendor?.currency||'USD',
  program:f.program||'Reference not found',approval:f.approval||'',reseller:String(f.reseller||'').toUpperCase(),sku:lines[0]?.sku||'',rate:lines[0]?.rate||0,base:lines[0]?.base||0,
  approved:quantity,sold:sales.reduce((n,l)=>n+l.quantity,0),salesLines:sales,payee:'PAY-'+(code||'UNK'),invoice:'INV-'+c.id,debit:'DN-'+c.id,credit:'CN-'+c.id,
  tatType:f.tat||vendor?.tat||'24h',readFields:{...f},readLines:parsed.lines.map(l=>({...l}))});
 delete c.backOffice;
 c.frontOffice={version:1,previousVersion:null,requestType:'NEW',companyCode:'DEMO-'+c.country,requestedLines:lines,preparedLines:lines.map(l=>({...l})),validFrom:f.validFrom||'',validTo:f.validTo||'',loadReceipt:null,
  approvalEvidence:{kind:waived?'NOT_REQUIRED':pdf?.simulated?'SIMULATED_PDF':'PDF_ATTACHMENT',present:!!pdf,waived,name:pdf?.filename||null,documents:pdf&&!pdf.simulated?[pdf]:[],source:waived?'Not required for this demo: details are taken from the email body':!pdf?'No PDF attached':pdf.simulated?'Simulated approval PDF for the demo':'Attached to the email'}};
 c.failure=issue?{stepId:issue.stepId,stage:0,reason:issue.reason,attempts:c.failure?.attempts||1,at:new Date().toISOString()}:null;
 // Ask the requester only for things the requester can supply.
 const before=c.pendingClarification;delete c.pendingClarification;c.clarificationPending=false;
 // Waiting starts only once the request has actually been sent.
 if(issue&&issue.stepId!=='classify'&&asks.length){
  const body='Please provide the following for '+c.program+': '+asks.join(', ')+'. Reply on this thread. Details already received are kept; the program stays on hold until these arrive.';
  c.pendingClarification=before?.body===body?before:{status:'PREPARED_NOT_SENT',recipient:c.sourceEmail.sender,subject:'Information required: '+c.program,body,fields:asks};c.clarificationPending=c.pendingClarification.status!=='PREPARED_NOT_SENT';
 }
 return issue;
}
/** The data as read, in a form a person can correct and submit again. */
function editable(c){
 const f=c.readFields||{};
 return [['Program',f.program],['Vendor',f.vendor||(c.vendorCode!=='UNK'?c.vendor:'')],...(f.vendorCode?[['Vendor code',f.vendorCode]]:[]),['Approval',f.approval],['Reseller',f.reseller],['Valid from',f.validFrom],['Valid to',f.validTo]].map(([k,v])=>k+': '+(v||'')).join('\n')+'\n\nSKU | Qty | Discount\n'+(c.readLines||[]).map(l=>`${l.sku} | ${l.quantity} | ${l.rule}`).join('\n');
}
function log(c,title,detail,actor){model.event(c,title,detail,actor,{channel:'email'});}
function outcome(c,issue){
 if(issue)log(c,model.steps.find(issue.stepId).name+' failed',issue.reason+'. Sent to a person.','Workflow orchestrator');
 else log(c,'Email read, checked and calculated',`${c.frontOffice.requestedLines.length} SKU lines, ${c.approved} units. Waiting for verification.`,'Front Office agents');
}
const bare=text=>String(text||'').replace(/^\s*((re|fw|fwd)\s*:\s*)+/i,'').trim().toLowerCase();
const terms=rule=>{const d=discount(rule);return d?d.type+':'+d.value:String(rule||'').trim().toLowerCase();};
const NAMES={vendor:'Vendor',vendorCode:'Vendor code',approval:'Approval reference',reseller:'Reseller',validFrom:'Valid from',validTo:'Valid to',tat:'TAT'};
/** What a later email would change. Filling a gap is not a change. */
function changes(c,parsed){
 const list=[],old=c.readFields||{};
 for(const [k,name] of Object.entries(NAMES)){const next=parsed.fields[k],prior=old[k];if(!next||!prior)continue;const same=k==='vendor'?vendorOf({vendor:next},[])===vendorOf({vendor:prior},[]):String(next).toUpperCase()===String(prior).toUpperCase();if(!same)list.push({what:name,from:prior,to:next});}
 const priorLines=c.readLines||[];
 if(parsed.lines.length&&priorLines.length){
  for(const l of parsed.lines){const p=priorLines.find(x=>x.sku===l.sku);if(!p){list.push({what:l.sku,from:'not in the case',to:l.quantity+' units, '+l.rule});continue;}if(p.quantity!==l.quantity)list.push({what:l.sku+' quantity',from:String(p.quantity),to:String(l.quantity)});if(terms(p.rule)!==terms(l.rule))list.push({what:l.sku+' discount',from:p.rule,to:l.rule});}
  for(const p of priorLines)if(!parsed.lines.some(l=>l.sku===p.sku))list.push({what:p.sku,from:p.quantity+' units, '+p.rule,to:'not in the reply'});
 }
 return list;
}
const merge=(c,parsed)=>{const fields={...c.readFields};for(const [k,v] of Object.entries(parsed.fields))if(v)fields[k]=v;return {fields,lines:parsed.lines.length?parsed.lines:c.readLines,doubts:parsed.doubts||[]};};
/** Offline demo only: the clarification is marked as sent without using a mailbox. */
function simulateSend(c){const p=c.pendingClarification;if(!p||p.status!=='PREPARED_NOT_SENT'||String(p.recipient).toLowerCase()!==DESIGNATED)return;p.status='SIMULATED_SENT';c.clarificationPending=true;log(c,'Clarification email sent (simulated)',p.body,'Communication agent');}
/** A reply joins its case. A closed case is never reopened. Anything else starts a new case. */
function receive(cases,email){
 const at=email.at||new Date().toISOString(),messageId=email.messageId||'MAIL-'+Date.parse(at);
 const seen=cases.find(c=>(c.messages||[]).some(m=>m.messageId===messageId));if(seen)return {case:seen,result:'duplicate'};
 const parsed=email.parsed||read(email.subject,email.body),message={messageId,sender:email.from,subject:email.subject,body:email.body,at},files=email.attachments||[];
 const isReply=/^\s*(re|fw|fwd)\s*:/i.test(email.subject||''),related=c=>c.origin==='EMAIL'&&((email.caseId&&c.id===email.caseId)||(parsed.fields.program&&c.program===parsed.fields.program)||(email.threadId&&c.threadId===email.threadId)||(isReply&&bare(c.messages[0].subject)===bare(email.subject)));
 const open=cases.find(c=>c.stage<4&&related(c)),closed=!open&&cases.find(c=>c.stage===4&&related(c));
 if(closed){
  closed.messages.push(message);closed.postCloseNotice={messageId,subject:email.subject,body:email.body,at};
  log(closed,'Email received on a closed case','Attached and flagged for a person. The case was not reopened.','Intake agent');
  return {case:closed,result:'flagged'};
 }
 if(open){
  if(email.pdfOptional)open.pdfOptional=true;open.messages.push(message);open.attachments=[...(open.attachments||[]),...files];log(open,'Reply received and linked to this case',email.subject,'Intake agent');
  const diff=changes(open,parsed);
  if(diff.length){
   open.pendingChange={messageId,at,changes:diff,parsed:{fields:parsed.fields,lines:parsed.lines,doubts:parsed.doubts||[]}};
   log(open,'Changed terms held for a person',diff.map(d=>d.what+': '+d.from+' to '+d.to).join('; '),'Intake agent');
   return {case:open,result:'held'};
  }
  if(open.stage===0&&open.failure){outcome(open,apply(open,merge(open,parsed)));if(email.extraction)open.extractionRun=email.extraction;if(email.simulate!==false)simulateSend(open);}
  return {case:open,result:'joined'};
 }
 let n=1;while(cases.some(c=>c.id===`VD-E${String(n).padStart(2,'0')}`))n++;
 const c={id:email.caseId||`VD-E${String(n).padStart(2,'0')}`,origin:'EMAIL',scenario:'EMAIL',name:'Program request by email',story:'Created from an incoming email.',pricingMode:'DELTA',basis:0,percent:0,version:0,
  owner:'Aisha Shah',queue:'Front Office',stage:0,mode:'Assisted',priority:'Normal',age:0,history:[],messages:[message],attachments:files,edits:{},reviewed:false,repaired:false,receivedAt:at,pdfOptional:!!email.pdfOptional,threadId:email.threadId||null,sourceEmail:message,extractionRun:email.extraction||{mode:'RULE_READER'}};
 log(c,'Email received and case opened',email.subject,'Intake agent');
 outcome(c,apply(c,parsed));if(email.simulate!==false)simulateSend(c);cases.push(c);
 return {case:c,result:'new'};
}
/** A person can finish a step by hand, but cannot wave through data that still fails the checks. */
function guardManual(c){
 if(c.origin!=='EMAIL'||c.stage!==0)return;
 const {issue}=check({fields:c.readFields,lines:c.readLines},{attachments:c.attachments,pdfOptional:!!c.pdfOptional});
 if(issue)throw Error(issue.stepId==='completeness'&&/PDF/.test(issue.reason)?'The approval PDF is required. Ask the requester to send it.':'Correct the details first: '+issue.reason);
}
/** A person decides what happens to changed terms. Approved records are never rewritten. */
function resolveChange(c,accept,actor){
 const p=c.pendingChange;if(!p)throw Error('NO_PENDING_CHANGE');
 if(accept&&c.stage!==0)throw Error('Terms can only be changed before the SAP agreement exists. Raise an amendment instead.');
 delete c.pendingChange;c.reviewed=false;
 if(accept){outcome(c,apply(c,merge(c,p.parsed)));}
 log(c,accept?'Changed terms accepted':'Current terms kept',p.changes.map(d=>d.what+': '+d.from+' to '+d.to).join('; '),actor);
 return c;
}
function acknowledge(c,actor){if(!c.postCloseNotice)throw Error('NOTHING_TO_ACKNOWLEDGE');delete c.postCloseNotice;log(c,'Email on closed case reviewed','Case stays closed.',actor);return c;}
function rerun(c){
 if(!c.failure)throw Error('NO_FAILED_STEP');
 if(c.failure.attempts>=3)throw Error('RETRY_LIMIT: correct the details manually');
 const attempts=c.failure.attempts+1,issue=apply(c,{fields:c.readFields,lines:c.readLines});
 if(issue)c.failure.attempts=attempts;
 log(c,issue?'Retry did not clear the problem':'Retry succeeded',issue?issue.reason:'Checks passed.','Workflow orchestrator');
 return issue;
}
function correct(c,text,actor){
 if(c.stage!==0)throw Error('FO_STAGE_REQUIRED');
 const failed=c.failure?.stepId||'verify',issue=apply(c,read('',text));
 (c.manualSteps=c.manualSteps||{})[failed]={by:actor,reason:'Corrected the details read from the email',at:new Date().toISOString()};
 log(c,'Details corrected by hand',issue?'Still failing: '+issue.reason:'Checks passed after correction.',actor);
 return issue;
}
function sample(kind){
 const head=(program,approval,extra='')=>`Hello Vendor Debit team,\n\nAster Technologies has approved the price support program below. Please load it.\n\nProgram: ${program}\nVendor: Aster Technologies\nApproval: ${approval}\n${extra}Valid: 1 Dec 2026 to 31 Dec 2026\n`;
 const table='\nSKU | Qty | Discount\nAST-TAB-10 | 40 | 15% off MRP\nAST-PH-128 | 10 | 12.00 per unit\nAST-BUD-02 | 100 | new cost 31.00\n',sign='\nRegards,\nProduct manager';
 const mail=(subject,body,pdf)=>({from:DESIGNATED,subject,body,attachments:pdf?[{filename:pdf+'.pdf',mimeType:'application/pdf',size:1,simulated:true}]:[]});
 return {
  clean:mail('Price support program PRG-AST-501',head('PRG-AST-501','APP-AST-501','Reseller: R-AST-01\n')+table+sign,'APP-AST-501'),
  missing:mail('Price support program PRG-AST-502',head('PRG-AST-502','APP-AST-502')+table+sign,'APP-AST-502'),
  reply:mail('Re: Price support program PRG-AST-502','Sorry, I left it out.\n\nReseller: R-AST-02\n'+sign),
  unknown:mail('Price support program PRG-AST-503',head('PRG-AST-503','APP-AST-503','Reseller: R-AST-01\n')+'\nSKU | Qty | Discount\nAST-TAB-10 | 25 | 10% off cost\nAST-CAM-09 | 5 | 20.00 per unit\n'+sign,'APP-AST-503'),
  nopdf:mail('Price support program PRG-AST-504',head('PRG-AST-504','APP-AST-504','Reseller: R-AST-01\n')+table+sign),
  pdfreply:mail('Re: Price support program PRG-AST-504','The approval is attached now.\n'+sign,'APP-AST-504'),
  change:mail('Re: Price support program PRG-AST-501','Please note the revised quantity.\n'+table.replace('| 40 |','| 400 |')+sign)
 }[kind];
}
const API={VENDORS,DESIGNATED,guardManual,read,check,discount,isoDate,receive,apply,editable,rerun,correct,sample,changes,resolveChange,acknowledge};
if(typeof module!=='undefined'&&module.exports)module.exports=API;root.LifecycleMail=API;
})(typeof window!=='undefined'?window:globalThis);
