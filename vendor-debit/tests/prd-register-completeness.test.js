"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const path=require("node:path");
test("PRD completion register covers exactly VD-01 through VD-51 once",()=>{
 const text=fs.readFileSync(path.join(__dirname,"PRD-COMPLETION-REGISTER-20261120.md"),"utf8");
 const rows=text.split("\n").filter(x=>/^\| VD-\d{2} \|/.test(x));
 assert.equal(rows.length,51);
 const ids=rows.map(x=>x.split("|")[1].trim());
 assert.equal(new Set(ids).size,51);
 for(let n=1;n<=51;n++)assert.ok(ids.includes("VD-"+String(n).padStart(2,"0")));
 for(const x of rows)assert.match(x,/\| (SYNTHETIC_PASS|PARTIAL|DEFERRED|OPEN) \|/);
 const prd=fs.readFileSync(path.join(__dirname,"../../PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md"),"utf8");
 for(const id of ids)assert.ok(prd.includes(id),"Missing source PRD "+id);
});
