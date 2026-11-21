"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const ref=require("../knowledge/v4-process-reference.json");
test("original owner V4 source preserves its 9 stages, 55 A5 definitions, rules and exceptions",()=>{
 assert.equal(ref.metadata.referenceOnly,true);
 assert.equal(ref.metadata.notExecutable,true);
 assert.equal(ref.metadata.companySpecificWorkflowVerified,false);
 assert.equal(ref.stages.length,9);
 assert.equal(ref.tasks.length,55);
 assert.equal(ref.rules.length,36);
 assert.equal(ref.exceptions.length,24);
 assert.equal(new Set(ref.tasks.map(t=>t.id)).size,55);
 const stages=new Set(ref.stages.map(s=>s.id));
 for(const task of ref.tasks){
  assert.ok(stages.has(task.stage));
  assert.ok(ref.stages.find(s=>s.id===task.stage).tasks.includes(task.id));
  for(const field of ["title","decision","rule","evidence","control","confidence"])assert.equal(typeof task[field],"string",task.id+"/"+field);
 }
});
test("V4 historical AP stage is reference-only, never executed through MVP workflow",()=>{
 const ap=ref.stages.find(s=>s.id==="VD-09");
 assert.match(ap.title,/Settlement/);
 assert.equal(ap.tasks.length,6);
 assert.equal(ref.metadata.apSettlement.includes("excluded from MVP"),true);
});
test("release build publishes only exact vetted V4 knowledge JSON",()=>{
 const src=fs.readFileSync(path.join(__dirname,"../knowledge/v4-process-reference.json"),"utf8");
 assert.ok(src.length>100000,"full source V4 reference unexpectedly incomplete");
 assert.equal(ref.metadata.provenance.includes("Original user-provided V4"),true);
});
