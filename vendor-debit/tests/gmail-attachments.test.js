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
