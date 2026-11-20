"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"../..");
const register=fs.readFileSync(path.join(__dirname,"PRD-COMPLETION-REGISTER-20261120.md"),"utf8");
const prd=fs.readFileSync(path.join(root,"PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md"),"utf8");
test("every one of 51 PRD IDs has exactly one row and grounded source/acceptance",()=>{
 const entries=[...register.matchAll(/^\| (VD-\d{2}) \| (SYNTHETIC_PASS|PARTIAL|DEFERRED|OPEN) \| ([^|]+) \| ([^|]+) \|$/gm)];
 assert.equal(entries.length,51);
 for(let id=1;id<=51;id++){
  const label="VD-"+String(id).padStart(2,"0");
  assert.equal(entries.filter(x=>x[1]===label).length,1,label);
  assert.ok(prd.includes(label),"PRD missing "+label);
 }
 for(const e of entries){assert.ok(e[3].trim().length>10);assert.ok(e[4].trim().length>10);}
});
test("state totals in bottom-of-register count all requirements",()=>{
 const lines=[...register.matchAll(/^\| (VD-\d{2}) \| (SYNTHETIC_PASS|PARTIAL|DEFERRED|OPEN) \|/gm)];
 const counters=Object.fromEntries(["SYNTHETIC_PASS","PARTIAL","DEFERRED","OPEN"].map(x=>[x,lines.filter(e=>e[2]===x).length]));
 for(const [status,count] of Object.entries(counters)){const m=register.match(new RegExp("^- "+status+": (\\d+)$","m"));if(m)assert.equal(Number(m[1]),count,status);}
 assert.equal(Object.values(counters).reduce((a,b)=>a+b,0),51);
});
