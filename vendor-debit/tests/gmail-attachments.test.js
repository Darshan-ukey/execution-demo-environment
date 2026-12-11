"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),crypto=require("node:crypto");
const gmail=require("../core/gmail-oauth");
test("Gmail small CSV attachment produces a hash and only unverified reference text",async()=>{
 const data=Buffer.from("type,ref,quantity\nINVOICE,INV-93820,4\nPO,PO-18320,4");
 const payload={mimeType:"multipart/mixed",parts:[{filename:"refs.csv",mimeType:"text/csv",body:{size:data.length,data:data.toString("base64url")}}]};
 const result=await gmail.attachments(payload,"gmail-abc","synthetic",async()=>{throw Error("SHOULD_NOT_FETCH")});
 assert.equal(result.metadata.length,1);
 assert.equal(result.metadata[0].hash,crypto.createHash("sha256").update(data).digest("hex"));
 assert.match(result.referenceText,/INV-93820/);
 assert.equal(result.metadata[0].status,"HASHED");
});
test("malicious file type is never fetched or treated as parsed evidence",async()=>{
 const result=await gmail.attachments({parts:[{filename:"script.js",mimeType:"application/javascript",body:{size:5,attachmentId:"x"}}]},"gmail-msg","synthetic",async()=>{throw Error("UNAUTHORIZED_FETCH")});
 assert.equal(result.metadata[0].status,"UNSUPPORTED");
 assert.equal(result.metadata[0].hash,null);
});

test('PDF viewer fetches only a case-authorized Gmail part and never claims vendor authorization',async()=>{const messageId='gmail-pdf-1',filename='vendor-approval.pdf',partId='part-1',id=crypto.createHash('sha256').update(messageId+':'+partId).digest('hex').slice(0,32),data=Buffer.from('%PDF-1.4\nDemo approval evidence\n%%EOF');let calls=0;
 const result=await gmail.readPdf({mailbox:'inbox@example.test',messageId,attachmentId:id},{GMAIL_ALLOWED_MAILBOX:'inbox@example.test'},{tokenProvider:async()=> 'test-only',fetcher:async url=>{calls++;return {ok:true,json:async()=>url.includes('/attachments/')?{data:data.toString('base64url')}:{payload:{parts:[{filename,mimeType:'application/pdf',body:{size:data.length,attachmentId:partId}}]}}};}});assert.equal(result.mime,'application/pdf');assert.equal(Buffer.from(result.data,'base64').toString(),data.toString());assert.equal(calls,2);await assert.rejects(gmail.readPdf({mailbox:'other@example.test',messageId,attachmentId:id},{GMAIL_ALLOWED_MAILBOX:'inbox@example.test'}),/MAILBOX_NOT_ALLOWED/);
});
