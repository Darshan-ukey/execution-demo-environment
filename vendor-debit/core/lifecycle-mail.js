/* Email intake: reads a program email, checks it against the sample price list,
   calculates each SKU line and opens or updates a case. No prepared answers. */
(function(root){
'use strict';
const model=typeof module!=='undefined'&&module.exports?require('./lifecycle-model'):root.LifecycleModel;
const item=(cost,mrp)=>({cost,mrp});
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
const LABELS={program:/^(?:program(?:me)?(?:\s*(?:id|ref(?:erence)?|number|no\.?))?)$/i,vendor:/^(?:vendor|supplier|brand)$/i,approval:/^(?:approval(?:\s*(?:ref(?:erence)?|id|number|no\.?))?)$/i,reseller:/^(?:reseller|customer|partner)(?:\s*(?:id|code))?$/i,valid:/^(?:valid(?:ity)?|period|program dates?)$/i,validFrom:/^(?:valid ?from|start(?: date)?|from)$/i,validTo:/^(?:valid ?(?:to|until|till)|end(?: date)?|due date)$/i,tat:/^(?:tat|turnaround|priority)$/i};
/** Turns an email into the fields and SKU lines that are actually written in it. */
function read(subject,body){
 const fields={},lines=[];
 for(const raw of String(body||'').split(/\r?\n/)){
  const row=raw.trim();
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
const vendorOf=(fields,lines)=>Object.keys(VENDORS).find(code=>fields.vendor&&VENDORS[code].name.toLowerCase().startsWith(fields.vendor.toLowerCase().split(' ')[0]))||(fields.vendor?null:Object.keys(VENDORS).find(code=>lines[0]?.sku.startsWith(code+'-')))||null;
/** Checks in the order the steps run; the first problem names the step that failed. */
function check({fields,lines}){
 const problem=(stepId,reason)=>({stepId,reason}),code=vendorOf(fields,lines),v=code&&VENDORS[code];
 const calculated=[];
 let issue=null;const flag=(stepId,reason)=>{if(!issue)issue=problem(stepId,reason);};
 if(!fields.program&&!lines.length)flag('classify','This does not read like a program request: no program reference and no SKU lines');
 if(!lines.length)flag('extract','No SKU lines were found in the email');
 const missing=[['program','program reference'],['approval','approval reference'],['reseller','reseller'],['validFrom','start date'],['validTo','end date']].filter(([k])=>!fields[k]).map(x=>x[1]);
 if(missing.length)flag('extract','Missing from the email: '+missing.join(', '));
 if(!v)flag('completeness',fields.vendor?`Vendor "${fields.vendor}" is not in the vendor list`:'Vendor could not be identified');
 if(v&&fields.reseller&&!v.resellers.includes(fields.reseller.toUpperCase()))flag('completeness',`Reseller ${fields.reseller} is not registered with ${v.name}`);
 if(fields.validFrom&&fields.validTo&&fields.validFrom>fields.validTo)flag('completeness','End date is before start date');
 lines.forEach((l,i)=>{
  const listed=v?.skus[l.sku],d=discount(l.rule),n=i+1;
  if(!Number.isSafeInteger(l.quantity)||l.quantity<=0)flag('extract',`Line ${n}: quantity is not a whole number`);
  if(v&&!listed)flag('completeness',`SKU ${l.sku} is not in the ${v.name} price list`);
  if(listed&&l.cost!=null&&round(l.cost)!==listed.cost)flag('completeness',`${l.sku}: cost in email ${l.cost} differs from price list ${listed.cost}`);
  if(!d)flag('calculate',`Line ${n}: discount "${l.rule}" could not be understood`);
  if(!listed||!d||!(l.quantity>0))return;
  const {cost,mrp}=listed;
  const net=round(d.type==='FIXED'?cost-d.value:d.type==='PCT_COST'?cost*(1-d.value/100):d.type==='PCT_MRP'?mrp*(1-d.value/100):d.value);
  const rate=round(cost-net);
  if(rate<=0||net<0){flag('calculate',`${l.sku}: ${l.rule} gives no vendor funding against cost ${cost}`);return;}
  const label={FIXED:'Fixed amount',PCT_COST:d.value+'% off cost',PCT_MRP:`${d.value}% off MRP (${mrp})`,NEW_COST:'New net cost'}[d.type];
  calculated.push({id:'L'+n,sku:l.sku,reseller:String(fields.reseller||'').toUpperCase(),currency:v.currency,quantity:l.quantity,base:cost,mrp,rate,discountType:d.type,discountValue:d.value,discountLabel:label,rule:l.rule});
 });
 return {code,vendor:v,lines:calculated,issue};
}
/** Writes what was read back onto the case. Used on arrival, on a reply and after a manual correction. */
function apply(c,parsed){
 const {code,vendor,lines,issue}=check(parsed),f=parsed.fields;
 const quantity=lines.reduce((n,l)=>n+l.quantity,0),sales=lines.map(l=>({...l,quantity:Math.ceil(l.quantity/2)}));
 Object.assign(c,{vendor:vendor?.name||f.vendor||'Vendor not identified',vendorCode:code||'UNK',country:vendor?.country||'SG',currency:vendor?.currency||'USD',
  program:f.program||'Reference not found',approval:f.approval||'',reseller:String(f.reseller||'').toUpperCase(),sku:lines[0]?.sku||'',rate:lines[0]?.rate||0,base:lines[0]?.base||0,
  approved:quantity,sold:sales.reduce((n,l)=>n+l.quantity,0),salesLines:sales,payee:'PAY-'+(code||'UNK'),invoice:'INV-'+c.id,debit:'DN-'+c.id,credit:'CN-'+c.id,
  tatType:f.tat||vendor?.tat||'24h',readFields:{...f},readLines:parsed.lines.map(l=>({...l}))});
 delete c.backOffice;
 c.frontOffice={version:1,previousVersion:null,requestType:'NEW',companyCode:'DEMO-'+c.country,requestedLines:lines,preparedLines:lines.map(l=>({...l})),validFrom:f.validFrom||'',validTo:f.validTo||'',loadReceipt:null,
  approvalEvidence:{kind:'ILLUSTRATIVE_PDF',name:(f.approval||c.id)+'.pdf',present:true,source:'Attached to the email'}};
 c.failure=issue?{stepId:issue.stepId,stage:0,reason:issue.reason,attempts:c.failure?.attempts||1,at:new Date().toISOString()}:null;
 return issue;
}
/** The data as read, in a form a person can correct and submit again. */
function editable(c){
 const f=c.readFields||{};
 return [['Program',f.program],['Vendor',f.vendor||(c.vendorCode!=='UNK'?c.vendor:'')],['Approval',f.approval],['Reseller',f.reseller],['Valid from',f.validFrom],['Valid to',f.validTo]].map(([k,v])=>k+': '+(v||'')).join('\n')+'\n\nSKU | Qty | Discount\n'+(c.readLines||[]).map(l=>`${l.sku} | ${l.quantity} | ${l.rule}`).join('\n');
}
function log(c,title,detail,actor){model.event(c,title,detail,actor,{channel:'email'});}
function outcome(c,issue){
 if(issue)log(c,model.steps.find(issue.stepId).name+' failed',issue.reason+'. Sent to a person.','Workflow orchestrator');
 else log(c,'Email read, checked and calculated',`${c.frontOffice.requestedLines.length} SKU lines, ${c.approved} units. Waiting for verification.`,'Front Office agents');
}
/** A reply joins the open case it belongs to; anything else starts a new case. */
function receive(cases,email){
 const at=email.at||new Date().toISOString(),messageId=email.messageId||'MAIL-'+Date.parse(at);
 const seen=cases.find(c=>(c.messages||[]).some(m=>m.messageId===messageId));if(seen)return {case:seen,result:'duplicate'};
 const parsed=read(email.subject,email.body),message={messageId,sender:email.from,subject:email.subject,body:email.body,at};
 const subject=String(email.subject||'').replace(/^\s*((re|fw|fwd)\s*:\s*)+/i,'').trim().toLowerCase(),isReply=/^\s*(re|fw|fwd)\s*:/i.test(email.subject||'');
 const open=cases.find(c=>c.origin==='EMAIL'&&c.stage<4&&((parsed.fields.program&&c.program===parsed.fields.program)||(email.threadId&&c.threadId===email.threadId)||(isReply&&c.messages[0].subject.replace(/^\s*((re|fw|fwd)\s*:\s*)+/i,'').trim().toLowerCase()===subject)));
 if(open){
  open.messages.push(message);log(open,'Reply received and linked to this case',email.subject,'Intake agent');
  if(open.stage===0&&open.failure){
   const merged={fields:{...open.readFields},lines:parsed.lines.length?parsed.lines:open.readLines};
   for(const [k,v] of Object.entries(parsed.fields))if(v)merged.fields[k]=v;
   outcome(open,apply(open,merged));
  }
  return {case:open,result:'joined'};
 }
 let n=1;while(cases.some(c=>c.id===`VD-E${String(n).padStart(2,'0')}`))n++;
 const c={id:email.caseId||`VD-E${String(n).padStart(2,'0')}`,origin:'EMAIL',scenario:'EMAIL',name:'Program request by email',story:'Created from an incoming email.',pricingMode:'DELTA',basis:0,percent:0,version:0,
  owner:'Aisha Shah',queue:'Front Office',stage:0,mode:'Assisted',priority:'Normal',age:0,history:[],messages:[message],edits:{},reviewed:false,repaired:false,receivedAt:at,threadId:email.threadId||null,sourceEmail:message};
 log(c,'Email received and case opened',email.subject,'Intake agent');
 outcome(c,apply(c,parsed));cases.push(c);
 return {case:c,result:'new'};
}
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
 const mail=(subject,body)=>({from:'pm-gtm@example.test',subject,body});
 return {
  clean:mail('Price support program PRG-AST-501',head('PRG-AST-501','APP-AST-501','Reseller: R-AST-01\n')+table+sign),
  missing:mail('Price support program PRG-AST-502',head('PRG-AST-502','APP-AST-502')+table+sign),
  reply:mail('Re: Price support program PRG-AST-502','Sorry, I left it out.\n\nReseller: R-AST-02\n'+sign),
  unknown:mail('Price support program PRG-AST-503',head('PRG-AST-503','APP-AST-503','Reseller: R-AST-01\n')+'\nSKU | Qty | Discount\nAST-TAB-10 | 25 | 10% off cost\nAST-CAM-09 | 5 | 20.00 per unit\n'+sign)
 }[kind];
}
const API={VENDORS,read,check,discount,isoDate,receive,apply,editable,rerun,correct,sample};
if(typeof module!=='undefined'&&module.exports)module.exports=API;root.LifecycleMail=API;
})(typeof window!=='undefined'?window:globalThis);
