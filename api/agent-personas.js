"use strict";
/** Public, immutable metadata only. No credentials, prompts or case data. */
const {manifest}=require("../vendor-debit/core/agent-personas");
const {manifest:contractManifest}=require("../vendor-debit/core/agent-contracts");
module.exports=function handler(req,res){res.setHeader("Cache-Control","public, max-age=300");if(req.method!=="GET")return res.status(405).json({error:"METHOD_NOT_ALLOWED"});return res.status(200).json({version:"synthetic-mvp-1",agents:manifest(),contracts:contractManifest(),financialAuthority:"DETERMINISTIC_WORKFLOW_ONLY",synthetic:true});};
