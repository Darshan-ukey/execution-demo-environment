"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {withTransaction}=require("../core/gmail-oauth");
function fake(error){
 const steps=[],pool={async connect(){return {async query(sql){steps.push(sql);if(error&&sql==="operation")throw Error("SYNTHETIC_FAIL");return {rows:[]};},release(){steps.push("release");}}}};
 return {pool,steps};
}
test("Gmail audit transaction commits exactly once and releases client",async()=>{
 const {pool,steps}=fake(false);
 await withTransaction(pool,client=>client.query("operation"));
 assert.deepEqual(steps,["BEGIN","operation","COMMIT","release"]);
});
test("Gmail audit transaction rolls back on event failure",async()=>{
 const {pool,steps}=fake(true);
 await assert.rejects(withTransaction(pool,client=>client.query("operation")),/SYNTHETIC_FAIL/);
 assert.deepEqual(steps,["BEGIN","operation","ROLLBACK","release"]);
});
