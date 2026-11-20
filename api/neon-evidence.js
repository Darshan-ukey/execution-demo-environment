"use strict";
const {storageRoundTrip}=require("../vendor-debit/neon/service-adapters");
const {authorized}=require("./case-ledger");
/** Storage verification only; no vendor evidence uploads outside an authenticated workflow. */
module.exports=async function handler(req,res){
 res.setHeader("Cache-Control","no-store");
 if(!process.env.DEMO_OPERATOR_TOKEN||!authorized(req,process.env.DEMO_OPERATOR_TOKEN))return res.status(401).json({error:"DEMO_ACCESS_REQUIRED"});
 if(req.method!=="POST")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});
 // Probe content is fixed. No arbitrary client-supplied filename or object key.
 if(req.body?.operation!=="HEALTH_PROBE")return res.status(422).json({error:"UNSUPPORTED_STORAGE_OPERATION"});
 try{return res.status(200).json(await storageRoundTrip(Buffer.from("Vendor debit private storage probe: no case data")));}
 catch{return res.status(503).json({error:"NEON_STORAGE_UNAVAILABLE"});}
};
