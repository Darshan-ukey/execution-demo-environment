"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const access=require("../core/demo-role-access");
const ledger=require("../../api/case-ledger");
const env={DATABASE_URL:"postgresql://example.invalid/demo",DEMO_OPERATOR_TOKEN:"OLD_LEGACY_TOKEN_VALUE_123",VD_ACCESS_MODE:"role_tokens",
 VD_ROLE_OPERATOR_TOKEN:"OPERATOR_TOKEN_VALUE_123",VD_ROLE_SPECIALIST_TOKEN:"SPECIALIST_TOKEN_VALUE_123",
 VD_ROLE_SUPERVISOR_TOKEN:"SUPERVISOR_TOKEN_VALUE_123",VD_ROLE_MANAGER_TOKEN:"MANAGER_TOKEN_VALUE_123",VD_ROLE_ADMIN_TOKEN:"ADMIN_TOKEN_VALUE_123",
 VD_FINANCE_REVIEWER_TOKEN:"INDEPENDENT_FINANCE_TOKEN"};
function req(token){return {headers:{"x-demo-operator-token":token}};}
function response(){return {statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v;return this;},status(n){this.statusCode=n;return this;},json(v){this.data=v;return this;}};}
const handler=ledger.createHandler({env,storeFactory:()=>({listCases:async()=>({cases:[]}),persistSyntheticReplay:async()=>({replayRevision:1})})});
test("role tokens are distinct, validated and legacy token rejected in strict mode",()=>{
 assert.equal(access.principal(req(env.DEMO_OPERATOR_TOKEN),env),null);
 assert.equal(access.principal(req(env.VD_ROLE_MANAGER_TOKEN),env).role,"manager");
 assert.equal(access.principal(req(env.VD_ROLE_OPERATOR_TOKEN),env).role,"operator");
 assert.equal(access.principal(req("wrong"),env),null);
 assert.equal(access.principal(req(env.VD_ROLE_MANAGER_TOKEN),{...env,VD_ROLE_ADMIN_TOKEN:env.VD_ROLE_MANAGER_TOKEN}),null,"ambiguous credentials fail closed");
});
test("manager has read-only access, operator case mutation permitted",async()=>{
 const manager=req(env.VD_ROLE_MANAGER_TOKEN);let res=response();
 await handler({...manager,method:"GET",query:{view:"identity"}},res);
 assert.equal(res.statusCode,200);assert.equal(res.data.role,"manager");assert.equal(res.data.namedIdentity,false);
 res=response();await handler({...manager,method:"POST",body:{type:"SYNTHETIC_REPLAY",key:"S1",actions:[],expectedRevision:0}},res);
 assert.equal(res.statusCode,403);assert.equal(res.data.error,"ROLE_PERMISSION_DENIED");
 res=response();await handler({...req(env.VD_ROLE_OPERATOR_TOKEN),method:"POST",body:{type:"SYNTHETIC_REPLAY",key:"S1",actions:[],expectedRevision:0}},res);
 assert.equal(res.statusCode,200);assert.equal(res.data.replayRevision,1);
});
test("admin cannot approve or commit a mock financial action",async()=>{
 for(const role of ["VD_ROLE_ADMIN_TOKEN","VD_ROLE_MANAGER_TOKEN"]){
  for(const type of ["AUTHORIZE_POSTING","COMMIT_MOCK_POSTING"]){
   const res=response();await handler({...req(env[role]),method:"POST",body:{type,caseId:"CASE-01",expectedRevision:1}},res);
   assert.equal(res.statusCode,403);assert.equal(res.data.error,"ROLE_PERMISSION_DENIED");
  }
 }
});
test("legacy setup remains compatible only when strict access mode is disabled",()=>{
 const legacy={DATABASE_URL:env.DATABASE_URL,DEMO_OPERATOR_TOKEN:env.DEMO_OPERATOR_TOKEN};
 assert.equal(access.principal(req(env.DEMO_OPERATOR_TOKEN),legacy).role,"demo_legacy");
 assert.equal(access.permitted(access.principal(req(env.DEMO_OPERATOR_TOKEN),legacy),"replay"),true);
});
test("role capabilities never imply SSO named identity",()=>{
 for(const role of access.ROLES){
  const p=access.principal(req(env[access.ENV_NAMES[role]]),env);
  assert.equal(p.namedIdentity,false);
  assert.equal(access.permitted(p,"read"),true);
  if(role==="manager")assert.equal(access.permitted(p,"feedback"),false);
  if(role==="admin")assert.equal(access.permitted(p,"posting"),false);
 }
});
