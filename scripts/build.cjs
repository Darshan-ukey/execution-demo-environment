"use strict";
/** CI build gate for the existing static-HTML + serverless Node application. */
const {execFileSync}=require("node:child_process");
const fs=require("node:fs");
const path=require("node:path");
const dirs=["api","vendor-debit/core","vendor-debit/neon","vendor-debit/demo","admin"];
let count=0;
for(const d of dirs){
 if(!fs.existsSync(d))continue;
 for(const name of fs.readdirSync(d)){
  if(!/\.js$/.test(name))continue;
  const p=path.join(d,name);
  if(!fs.statSync(p).isFile())continue;
  execFileSync(process.execPath,["--check",p],{stdio:"pipe"});
  count++;
 }
}
for(const p of ["vendor-debit/demo/workbench.html","vendor-debit/demo/communications.html","vendor-debit/demo/agent-workforce.html"]){
 if(!fs.readFileSync(p,"utf8").startsWith("<!doctype html>"))throw Error("INVALID_HTML_ENTRY:"+p);
}
execFileSync(path.resolve("node_modules/.bin/tsc"),["--noEmit","-p","tsconfig.neon.json"],{stdio:"inherit"});
// Publish only browser assets. Never expose API, core logic, migrations, or env files.
const output=path.resolve("public");
fs.mkdirSync(output,{recursive:true});
let staticAssetCount=0;
for(const folder of ["vendor-debit/demo","admin"]){
 const dest=path.join(output,folder);
 fs.mkdirSync(dest,{recursive:true});
 for(const name of fs.readdirSync(folder)){
  if(![".html",".css",".js"].includes(path.extname(name)))continue;
  const source=path.join(folder,name);
  if(fs.statSync(source).isFile()){
   fs.copyFileSync(source,path.join(dest,name));
   staticAssetCount++;
  }
 }
}
if(staticAssetCount<11)throw Error("STATIC_ASSET_COPY_INCOMPLETE:"+staticAssetCount);
for(const file of ["vendor-debit/demo/workbench.html","vendor-debit/demo/workbench.js","vendor-debit/demo/workbench.css","vendor-debit/demo/communications.html","vendor-debit/demo/agent-workforce.html"]){
 if(!fs.existsSync(path.join(output,file)))throw Error("MISSING_STATIC_ASSET:"+file);
}
execFileSync(process.execPath,["--check","vendor-debit/scripts/verify-neon-live.cjs"],{stdio:"pipe"});
console.log("STATIC OUTPUT PASS: "+staticAssetCount+" browser assets copied");
console.log("BUILD PASS: "+count+" server/client JS modules syntax checked, 3 HTML entries validated, Neon TypeScript config/function checked");
