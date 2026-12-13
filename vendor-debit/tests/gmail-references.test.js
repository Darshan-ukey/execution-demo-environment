const test=require("node:test"),assert=require("node:assert"),fs=require("fs"),path=require("path"),vm=require("vm");
const source=fs.readFileSync(path.join(__dirname,"../core/gmail-oauth.js"),"utf8");
const references=vm.runInNewContext("("+source.match(/^function references\([\s\S]*?\n\}/m)[0]+")");
test("a greeting or plain word is never read as a reference",()=>{
 assert.deepStrictEqual({...references("Price support program PRG-AST-501","Hello Vendor Debit team,\nPlease find the claim attached and the invoice below.")},{});
});
test("references with digits are still picked up, even after a plain word",()=>{
 assert.deepStrictEqual({...references("Hello Vendor Debit team","Debit memo DM-20931 against PO 4500012345")},{purchaseOrder:"4500012345",debitRef:"DM-20931"});
});
