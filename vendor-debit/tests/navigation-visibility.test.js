"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync("vendor-debit/demo/workbench.html","utf8");
const js=fs.readFileSync("vendor-debit/demo/workbench.js","utf8");
test("all platform destinations remain in the workspace navigation",()=>{
 for(const label of ["Debit Operations","Dispute Resolution","Case 360°","Communications Intelligence","Exception work","Process twin","AP outputs"])
  assert.ok(html.includes(label),"missing navigation: "+label);
});
test("persona initialization cannot hide navigation items",()=>{
 const body=js.slice(js.indexOf("function updateRoleNav(){"),js.indexOf("\nfunction setHeading()"));
 assert.ok(body.includes("el.hidden=false"),"navigation must remain visible");
 assert.ok(!body.includes("el.hidden=!allowed.includes"),"role menu must not hide navigation");
 assert.ok(!body.includes("email.hidden="),"communications must not disappear after load");
});
