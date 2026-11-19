const test=require("node:test"),assert=require("node:assert/strict");const handler=require("../../api/investigate.js");
function call(body,method="POST"){return new Promise(resolve=>{const res={headers:{},setHeader(k,v){this.headers[k]=v},end(s){resolve({status:this.statusCode,body:JSON.parse(s)})}};Promise.resolve(handler({method,body,headers:{}},res)).catch(e=>resolve({error:e.message}))})}
test("normal shortage deterministic fallback",async()=>{const r=await call({case:{id:"A",region:"APAC",invoiced:10,received:8,unitPrice:50,serialMatch:true},threshold:2000});assert.equal(r.status,200);assert.equal(r.body.mode,"deterministic");assert.equal(r.body.controls.amount,100);assert.equal(r.body.recommendedAction,"PREPARE_DRAFT")});
test("unquantified identifier mismatch blocks debit",async()=>{const r=await call({case:{id:"A",region:"EMEA",invoiced:10,received:10,unitPrice:50,serialMatch:false},threshold:2000});assert.equal(r.body.recommendedAction,"HOLD");assert.ok(r.body.controls.findings.includes("IDENTIFIER_MISMATCH"))});
test("high value forces HITL",async()=>{const r=await call({case:{id:"A",region:"EMEA",invoiced:100,received:50,unitPrice:100,serialMatch:true},threshold:2000});assert.equal(r.body.recommendedAction,"HUMAN_REVIEW")});
test("no debit basis hard stop",async()=>{const r=await call({case:{id:"A",region:"APAC",invoiced:10,received:10,unitPrice:50,serialMatch:true},threshold:2000});assert.equal(r.body.recommendedAction,"HOLD")});
test("negative variance hard stop",async()=>{const r=await call({case:{id:"A",region:"APAC",invoiced:8,received:10,unitPrice:50,serialMatch:true},threshold:2000});assert.equal(r.body.recommendedAction,"HOLD")});
test("reject invalid fields",async()=>{const r=await call({case:{id:"A",region:"APAC",invoiced:-1,received:0,unitPrice:10,serialMatch:true},threshold:2000});assert.equal(r.status,400)});
test("reject invalid threshold",async()=>{const r=await call({case:{id:"A",region:"APAC",invoiced:1,received:0,unitPrice:10,serialMatch:true},threshold:-1});assert.equal(r.status,400)});
test("reject GET",async()=>{const r=await call({}, "GET");assert.equal(r.status,405)});
test("reject oversized payload",async()=>{const r=await call({case:{id:"A",region:"APAC",invoiced:1,received:0,unitPrice:10,serialMatch:true},threshold:10,pad:"x".repeat(13000)});assert.equal(r.status,413)});

test("quantified identifier mismatch forces HITL",async()=>{const r=await call({case:{id:"A",region:"EMEA",invoiced:10,received:9,unitPrice:50,serialMatch:false},threshold:2000});assert.equal(r.body.recommendedAction,"HUMAN_REVIEW")});
