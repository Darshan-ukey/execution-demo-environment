"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const {decodePdf,loadIndexedEvidence}=require("../core/fo-source-evidence");
function pdfBytes(){
 const stream="BT /F1 12 Tf 72 720 Td (Fictional approval) Tj 0 -20 Td (L001 VPN-A 3 100.00 12.50) Tj ET";
 const objs=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>","<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+Buffer.byteLength(stream)+" >>\nstream\n"+stream+"\nendstream"];
 let body="%PDF-1.4\n",offsets=[0];for(let i=0;i<objs.length;i++){offsets.push(Buffer.byteLength(body));body+=(i+1)+" 0 obj\n"+objs[i]+"\nendobj\n";}
 const xref=Buffer.byteLength(body);body+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";return Buffer.from(body);
}
test("actual PDF bytes decode to page text with line identity",async()=>{const pages=await decodePdf(pdfBytes());assert.equal(pages.length,1);assert.equal(pages[0].page,1);assert.match(pages[0].text,/Fictional approval/);assert.match(pages[0].text,/L001 VPN-A 3 100.00 12.50/);});
function sample(){
 const bytes=pdfBytes(),digest=crypto.createHash("sha256").update(bytes).digest("hex");
 const env={VD_LIFECYCLE_INTAKE_MODE:"PM_GTM_MAIL",VD_LIFECYCLE_PM_GTM_SENDER:"authorized@example.test",GMAIL_ALLOWED_MAILBOX:"receiving@example.test"};
 const row={subject:"Fictional request",body:"Please validate the supporting approval.",sender:"authorized@example.test"};
 const attachments=[{attachment_id:"ATT",filename:"approval.pdf",size_bytes:bytes.length,sha256:digest}];
 let reads=0;
 const db={query:async sql=>({rows:sql.includes("vd_messages")?[row]:attachments})};
 const args={workspace:"W",caseId:"CASE",messageId:"MSG"};
 const deps={env,readPdf:async()=>{reads++;return {mime:"application/pdf",data:bytes.toString("base64")};}};
 return {row,attachments,db,args,deps,digest,reads:()=>reads};
}
test("indexed authorized email and actual PDF produce separate source receipts",async()=>{const c=sample(),e=await loadIndexedEvidence(c.db,c.args,c.deps);assert.equal(e.document.sha256,c.digest);assert.equal(e.documentContentRead,true);assert.equal(c.reads(),1);assert.match(e.document.pages[0].text,/L001/);});
test("unauthorized sender blocks before attachment retrieval",async()=>{const c=sample();c.row.sender="unknown@example.test";await assert.rejects(loadIndexedEvidence(c.db,c.args,c.deps),/SENDER_NOT_AUTHORIZED/);assert.equal(c.reads(),0);});
test("ambiguous documents block before attachment retrieval",async()=>{const c=sample();c.attachments.push({...c.attachments[0],attachment_id:"OTHER"});await assert.rejects(loadIndexedEvidence(c.db,c.args,c.deps),/DOCUMENT_AMBIGUOUS/);assert.equal(c.reads(),0);});
test("changed indexed PDF digest blocks",async()=>{const c=sample();c.attachments[0].sha256="a".repeat(64);await assert.rejects(loadIndexedEvidence(c.db,c.args,c.deps),/PDF_HASH_MISMATCH/);});
