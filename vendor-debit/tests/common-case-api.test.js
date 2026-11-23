"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const api=require("../../api/case-ledger");
const env={DATABASE_URL:"postgres://unit-test.invalid/vd",DEMO_OPERATOR_TOKEN:"unit-operator-secret-01",
 VD_FINANCE_REVIEWER_TOKEN:"independent-finance-unit-secret-02"};
function run(body,headers={},sourceStore){
 let code=200,payload=null;
 const res={setHeader(){return this;},status(n){code=n;return this;},json(v){payload=v;return this;}};
 const req={method:"POST",headers,body,query:{}};
 const calls=[];
 const store=sourceStore||{
  async startCaseProcessing(data){calls.push({type:"create",data});return {caseId:data.caseId,stage:"EVIDENCE_HOLD"};},
  async advanceCaseProcessing(id,data){calls.push({type:"advance",id,data});return {caseId:id,stage:data.type==="AUTHORIZE_MOCK_POSTING"?"AWAIT_VENDOR":"POSTING_HUMAN_REQUIRED"};}
 };
 const handler=api.createHandler({env,storeFactory:()=>store});
 return handler(req,res).then(()=>({code,payload,calls}));
}
const header={"x-demo-operator-token":env.DEMO_OPERATOR_TOKEN};
test("Manual and Excel intake is authenticated and cannot use the Gmail-only channel",async()=>{
 const unauthorized=await run({type:"CREATE_CASE",channel:"MANUAL",caseId:"VD-CASE-111"});
 assert.equal(unauthorized.code,401);
 for(const channel of ["MANUAL","EXCEL"]){
  const out=await run({type:"CREATE_CASE",channel,caseId:"VD-CASE-111",sourceId:"source-111",
   batch:{caseId:"VD-CASE-111"},verifiedSourceRefs:[]},header);
  assert.equal(out.code,200);
  assert.equal(out.calls[0].data.channel,channel);
  assert.equal(out.calls[0].data.actor,"Authorized Demo Operator");
 }
 const bad=await run({type:"CREATE_CASE",channel:"EMAIL",caseId:"VD-CASE-111"},header);
 assert.equal(bad.code,422);
});
test("Financial posting cannot be approved by an agent or operator bearer token alone",async()=>{
 const body={type:"ADVANCE_CASE",caseId:"VD-CASE-111",
  action:{type:"AUTHORIZE_MOCK_POSTING",expectedVersion:0,key:"unit-finance-1",rationale:"Human rationale supporting this posting"}};
 const denied=await run(body,header);
 assert.equal(denied.code,403);
 assert.equal(denied.payload.error,"FINANCE_REVIEWER_AUTH_REQUIRED");
 const permitted=await run(body,{...header,"x-demo-finance-token":env.VD_FINANCE_REVIEWER_TOKEN});
 assert.equal(permitted.code,200);
 assert.equal(permitted.calls[0].data.role,"financial_processor");
 assert.equal(permitted.calls[0].data.actor,"Authorized Demo Finance Reviewer");
 const normal=await run({type:"ADVANCE_CASE",caseId:"VD-CASE-111",
  action:{type:"REQUEST_EVIDENCE",role:"financial_processor",actor:"malicious-role-claim",rationale:"Please provide verified PO"}},
  header);
 assert.equal(normal.code,200);
 assert.equal(normal.calls[0].data.role,"processor");
 assert.equal(normal.calls[0].data.actor,"Authorized Demo Operator");
});
test("Independent finance token must not equal the operator credential",async()=>{
 const wrong={...env,VD_FINANCE_REVIEWER_TOKEN:env.DEMO_OPERATOR_TOKEN};
 const res={code:200,payload:null,setHeader(){return this;},status(x){this.code=x;return this;},
  json(v){this.payload=v;return this;}};
 const handler=api.createHandler({env:wrong,storeFactory:()=>({})});
 await handler({method:"POST",headers:{"x-demo-operator-token":wrong.DEMO_OPERATOR_TOKEN},
  body:{type:"ADVANCE_CASE",action:{type:"AUTHORIZE_MOCK_POSTING"}}},res);
 assert.equal(res.code,503);
 assert.equal(res.payload.error,"INDEPENDENT_FINANCE_REVIEWER_NOT_CONFIGURED");
});
