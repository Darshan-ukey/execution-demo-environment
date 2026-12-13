const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path"),vm=require("vm");
const source=fs.readFileSync(path.join(__dirname,"../core/gmail-oauth.js"),"utf8");
const references=vm.runInNewContext("("+source.match(/^function references\([\s\S]*?\n\}/m)[0]+")");
test("a greeting or plain word is never read as a reference",()=>{
 assert.deepStrictEqual({...references("Price support program PRG-AST-501","Hello Vendor Debit team,\nPlease find the claim attached and the invoice below.")},{});
});
test("references with digits are still picked up, even after a plain word",()=>{
 assert.deepStrictEqual({...references("Hello Vendor Debit team","Debit memo DM-20931 against PO 4500012345")},{purchaseOrder:"4500012345",debitRef:"DM-20931"});
});

test("signature images do not push the approval PDF out of the attachments read",async()=>{
 const {attachments}=require("../core/gmail-oauth");
 const part=(filename,mimeType)=>({filename,mimeType,body:{attachmentId:"a-"+filename,size:100}});
 const payload={parts:[{parts:[1,2,3,4].map(n=>part("image00"+n+".png","image/png"))},part("approval.pdf","application/pdf")]};
 const {metadata}=await attachments(payload,"m1","token",async()=>{throw Error("no fetch expected");});
 assert.strictEqual(metadata.length,3);
 assert.strictEqual(metadata[0].name,"approval.pdf");
});
