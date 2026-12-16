"use strict";
// Trusted evidence retrieval only. PDF content must be decoded, not inferred from attachment metadata.
const crypto=require("node:crypto");
const hash=v=>crypto.createHash("sha256").update(v).digest("hex");
async function decodePdf(bytes){
 let pdfjs;try{pdfjs=await import("pdfjs-dist/legacy/build/pdf.mjs");}catch{throw Error("FO_PDF_DECODER_UNAVAILABLE");}
 const doc=await pdfjs.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,useSystemFonts:false,disableFontFace:true}).promise;
 try{
  if(doc.numPages<1||doc.numPages>30)throw Error("FO_PDF_PAGE_LIMIT");
  const pages=[];
  for(let n=1;n<=doc.numPages;n++){
   const page=await doc.getPage(n),content=await page.getTextContent();
   // Preserve PDF coordinates and reconstruct visual rows. Retain page boundary and text.
   const rows=[];
   for(const i of content.items){
    if(typeof i.str!=="string"||!i.str.trim())continue;
    const x=i.transform[4],y=i.transform[5];
    let row=rows.find(r=>Math.abs(r.y-y)<2);
    if(!row){row={y,items:[]};rows.push(row);}
    row.items.push({x,text:i.str});
   }
   rows.sort((a,b)=>b.y-a.y);
   const text=rows.map(r=>r.items.sort((a,b)=>a.x-b.x).map(i=>i.text).join(" ")).join("\n");
   if(text.trim())pages.push({page:n,text});
  }
  if(!pages.length)throw Error("FO_PDF_NO_TEXT_REVIEW_REQUIRED");
  return pages;
 }finally{await doc.destroy();}
}
async function loadIndexedEvidence(db,{workspace,caseId,messageId},{env=process.env,readPdf,decode=decodePdf}={}){
 if(env.VD_LIFECYCLE_INTAKE_MODE!=="PM_GTM_MAIL")throw Error("FO_INTAKE_MODE_REQUIRED");
 if(![workspace,caseId,messageId].every(x=>typeof x==="string"&&x.trim()&&x.length<=250))throw Error("INVALID_FO_SOURCE_REFERENCE");
 const q=await db.query(`SELECT m.subject,m.body,e.payload->>'senderAddress' AS sender
 FROM public.vd_messages m JOIN public.vd_events e ON e.workspace_id=m.workspace_id AND e.case_id=m.case_id AND e.type='EMAIL_INDEXED' AND e.payload->>'messageId'=m.message_id
 WHERE m.workspace_id=$1 AND m.case_id=$2 AND m.message_id=$3 AND m.source='GMAIL'`,[workspace,caseId,messageId]);
 if(q.rows.length!==1)throw Error("FO_SOURCE_NOT_UNAMBIGUOUS");
 const source=q.rows[0],intake=require("./lifecycle-intake");
 if(!intake.authorized(source.sender,{},env))throw Error("FO_SENDER_NOT_AUTHORIZED");
 const a=await db.query("SELECT attachment_id,filename,size_bytes,sha256 FROM public.vd_gmail_attachments WHERE workspace_id=$1 AND case_id=$2 AND source_message_id=$3 AND mime_type='application/pdf' ORDER BY created_at,attachment_id",[workspace,caseId,messageId]);
 // Single-request demo contract: do not arbitrarily choose between multiple approval documents.
 if(a.rows.length!==1)throw Error(a.rows.length?"FO_APPROVAL_DOCUMENT_AMBIGUOUS":"FO_APPROVAL_DOCUMENT_MISSING");
 const meta=a.rows[0],reader=readPdf||require("./gmail-oauth").readPdf;
 const pdf=await reader({mailbox:env.GMAIL_ALLOWED_MAILBOX,messageId,attachmentId:meta.attachment_id},env);
 const bytes=Buffer.from(pdf.data||"","base64");
 if(pdf.mime!=="application/pdf"||bytes.length<5||bytes.length>1000000||bytes.subarray(0,5).toString()!=="%PDF-")throw Error("FO_INVALID_PDF_BYTES");
 const digest=hash(bytes);
 if(meta.sha256&&String(meta.sha256).trim()!==digest)throw Error("FO_PDF_HASH_MISMATCH");
 const pages=await decode(bytes);
 if(!Array.isArray(pages)||!pages.length||pages.length>30||pages.some(p=>!Number.isInteger(p.page)||p.page<1||typeof p.text!=="string"||!p.text.trim())||new Set(pages.map(p=>p.page)).size!==pages.length||pages.reduce((n,p)=>n+p.text.length,0)>160000)throw Error("FO_PDF_CONTENT_REVIEW_REQUIRED");
 const own=String(source.body||"").split(/\r?\n/).filter(x=>!x.trim().startsWith(">")).join("\n").split(/\nOn .{5,200} wrote:/i)[0];
 const emailText="Subject: "+source.subject+"\n"+own;
 if(!own.trim()||emailText.length>40000)throw Error("FO_EMAIL_CONTENT_REVIEW_REQUIRED");
 return {authorizedSender:true,documentContentRead:true,messageId,email:{id:messageId,sha256:hash(emailText),pages:[{page:1,text:emailText}]},document:{id:meta.attachment_id,filename:meta.filename,sha256:digest,pages}};
}
module.exports={decodePdf,loadIndexedEvidence};
