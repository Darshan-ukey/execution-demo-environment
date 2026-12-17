'use strict';
/** Demo intake: PM/GTM senders supply body facts and, unless waived for the demo, a supporting PDF.
 * Senders: the one configured address (VD_LIFECYCLE_PM_GTM_SENDER) and, when set, any address at a
 * domain listed in VD_LIFECYCLE_PM_GTM_DOMAINS (comma separated, exact domain, no subdomains). */
function simple(env){return env.VD_LIFECYCLE_INTAKE_MODE==='PM_GTM_MAIL';}
function requester(env){if(env.VD_LIFECYCLE_PM_GTM_SENDER)return String(env.VD_LIFECYCLE_PM_GTM_SENDER).trim().toLowerCase();let rows=[];try{rows=JSON.parse(env.VD_LIFECYCLE_CONTACTS_JSON||'[]');}catch{}const senders=[...new Set((Array.isArray(rows)?rows:[]).map(x=>x.email?.trim().toLowerCase()).filter(Boolean))];return senders.length===1?senders[0]:null;}
function domains(env){return [...new Set(String(env.VD_LIFECYCLE_PM_GTM_DOMAINS||'').split(',').map(d=>d.trim().toLowerCase().replace(/^@/,'')).filter(d=>/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)))];}
function address(sender){const raw=String(sender||''),a=(raw.match(/<([^<>]+)>\s*$/)?.[1]||raw).trim().toLowerCase();return /^[^@\s<>"]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(a)?a:null;}
function simpleSender(sender,env){const a=address(sender);if(!a)return false;if(requester(env)===a)return true;return domains(env).includes(a.slice(a.lastIndexOf('@')+1));}
/** Gmail search for the inbox pull: the configured sender and each allowed domain. */
function senderQuery(env){if(!simple(env))return '';const parts=[...(requester(env)?[requester(env)]:[]),...domains(env).map(d=>'@'+d)];if(!parts.length)return '';return parts.length===1?' from:'+parts[0]:' {'+parts.map(p=>'from:'+p).join(' ')+'}';}
function authorized(sender,c,env){if(simple(env))return simpleSender(sender,env);let rows=[];try{rows=JSON.parse(env.VD_LIFECYCLE_CONTACTS_JSON||'[]');}catch{}return Array.isArray(rows)&&rows.some(x=>x.email?.toLowerCase()===sender?.toLowerCase()&&x.vendorCode===c.vendorCode&&x.country===c.country&&x.role==='PROGRAM_MANAGER');}
/** Demo switch: when true the approval PDF is recorded as not required; facts still come from the email body. */
function pdfOptional(env){return env.VD_LIFECYCLE_PDF_OPTIONAL==='true';}
function clarification(c,result){const fields=Object.entries(result.fields).filter(([k,f])=>['MISSING','FAIL'].includes(f.status)).map(([k])=>k);if(simpleEvidenceMissing(c))fields.push('approvalPdf');return fields.length?{status:'PREPARED_NOT_SENT',recipient:c.sourceEmail.sender,subject:'Information required: '+c.program,body:'Please provide or correct the following loading information for '+c.program+': '+fields.join(', ')+'. Reply on this thread. Previously supplied details are retained; the program will remain on hold until the required information is complete.',fields}:null;}
function simpleEvidenceMissing(c){return c.frontOffice?.intakeMode==='PM_GTM_MAIL'&&!c.frontOffice.approvalEvidence?.present&&!c.frontOffice.approvalEvidence?.waived;}
module.exports={simple,requester,domains,senderQuery,authorized,pdfOptional,clarification,simpleEvidenceMissing};
