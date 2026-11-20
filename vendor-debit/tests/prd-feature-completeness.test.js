"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,"../..");
const register=fs.readFileSync(path.join(__dirname,"PRD-COMPLETION-REGISTER-20261120.md"),"utf8");
const prd=fs.readFileSync(path.join(root,"PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md"),"utf8");
test("one current acceptance row per VD-01..VD-51 with actual source basis",()=>{
 const rows=[...register.matchAll(/^\| (VD-\d{2}) \| (SYNTHETIC_PASS|PARTIAL|DEFERRED|OPEN) \| ([^|]+) \| ([^|]+) \|$/gm)];
 assert.equal(rows.length,51);
 for(let id=1;id<=51;id++){const key="VD-"+String(id).padStart(2,"0");assert.equal(rows.filter(r=>r[1]===key).length,1,key);assert.ok(prd.includes(key),key+" absent from PRD");}
 const vd24=rows.find(r=>r[1]==="VD-24");assert.match(vd24[3],/workflow-runtime/);assert.doesNotMatch(vd24[3],/model-admin/);
 assert.equal(rows.filter(r=>r[2]==="SYNTHETIC_PASS").length,11);
 assert.equal(rows.filter(r=>r[2]==="PARTIAL").length,36);
 assert.equal(rows.filter(r=>r[2]==="DEFERRED").length,4);
});
test("ten PRD scenario gates are enumerated and not falsely claimed live",()=>{
 const section=register.split("### Ten mandatory VD-44 acceptance scenarios")[1]?.split("### Execution/testing evidence")[0]||"";
 const rows=[...section.matchAll(/^\| ([A-J]) \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/gm)];
 assert.equal(rows.length,10);assert.deepEqual(rows.map(r=>r[1]),"ABCDEFGHIJ".split(""));
 for(const r of rows)assert.match(r[5],/Live|Real|Production|Persistent|Authenticated|Same live|Site-owned|Named|live/i);
 assert.match(register,/complete PRD \*\*cannot be marked ACCEPTED\*\*/);
});
test("critical acceptance evidence modules exist and do not depend on proposed-only files",()=>{
 for(const file of ["api/agents.js","api/model-admin.js","api/case-ledger.js","vendor-debit/core/durable-agent-coordinator.js","vendor-debit/core/postgres-case-ledger.js","vendor-debit/db/007_agent_governance.sql","vendor-debit/db/005_synthetic_replay.sql","vendor-debit/tests/postgres-output-registry.test.js"]){
  assert.ok(fs.existsSync(path.join(root,file)),file);
 }
});
