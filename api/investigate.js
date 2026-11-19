// Vercel serverless function. No model credentials are sent to the browser.
// Model API is optional; deterministic controls always remain authoritative.
const allowedOrigins=(process.env.ALLOWED_ORIGINS||"").split(",").map(s=>s.trim()).filter(Boolean);
function send(res,code,obj){res.statusCode=code;res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(obj))}
function validate(x){if(!x||typeof x!=="object"||Array.isArray(x))return "Missing case";if(!/^[\w-]{1,48}$/.test(String(x.id||"")))return "Invalid case ID";for(const k of ["invoiced","received","unitPrice"]){if(typeof x[k]!=="number"||!Number.isFinite(x[k])||x[k]<0||x[k]>10000000)return "Invalid "+k}if(typeof x.serialMatch!=="boolean")return "Invalid identifier evidence";if(!["APAC","EMEA"].includes(x.region))return "Invalid region";return null}
function control(c,threshold){const delta=c.invoiced-c.received,amount=Math.max(0,delta)*c.unitPrice;const findings=[];if(delta<0)findings.push("NEGATIVE_VARIANCE");if(delta===0&&c.serialMatch)findings.push("NO_DEBIT_BASIS");if(!c.serialMatch)findings.push("IDENTIFIER_MISMATCH");if(amount>threshold)findings.push("APPROVAL_THRESHOLD");return {delta,amount,findings,requiresReview:findings.length>0,hardStop:findings.some(x=>["NEGATIVE_VARIANCE","NO_DEBIT_BASIS"].includes(x))}}
function clean(s){return String(s||"").replace(/[<>\x00-\x1f]/g," ").slice(0,800)}
function fallback(c,ctrl){return {mode:"deterministic",summary:"Reference investigation: "+(ctrl.findings.join(", ")||"No flagged controls"),hypotheses:ctrl.findings.includes("IDENTIFIER_MISMATCH")?["Check serial/IMEI evidence against goods receipt and vendor records"]:ctrl.findings.includes("APPROVAL_THRESHOLD")?["Validate approval authority and source evidence"]:["Reconcile invoice and receiving quantities"],requestedEvidence:["Purchase order","Invoice","Goods receipt","Vendor terms"],recommendedAction:ctrl.hardStop?"HOLD":ctrl.requiresReview?"HUMAN_REVIEW":"PREPARE_DRAFT",confidence:"not_assessed"}}
async function handler(req,res){
 if(req.method!=="POST")return send(res,405,{error:"POST required"});
 const origin=req.headers?.origin;if(origin&&allowedOrigins.length&&!allowedOrigins.includes(origin))return send(res,403,{error:"Origin not allowed"});
 let body=req.body;if(typeof body==="string"){try{body=JSON.parse(body)}catch{return send(res,400,{error:"Invalid JSON"})}}
 if(JSON.stringify(body||{}).length>12000)return send(res,413,{error:"Payload too large"});
 const c=body?.case;const error=validate(c);if(error)return send(res,400,{error});
 const threshold=body?.threshold;if(typeof threshold!=="number"||!Number.isFinite(threshold)||threshold<0||threshold>10000000)return send(res,400,{error:"Invalid threshold"});
 const ctrl=control(c,threshold),base=fallback(c,ctrl);
 const key=process.env.OPENROUTER_API_KEY,model=process.env.OPENROUTER_MODEL;
 if(!key||!model)return send(res,200,{...base,controls:ctrl,warning:"Model not configured; deterministic fallback used"});
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch("https://openrouter.ai/api/v1/chat/completions",{method:"POST",signal:controller.signal,headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model,temperature:0,max_tokens:450,messages:[{role:"system",content:"You are a vendor debit investigation assistant. This is synthetic reference data. Return ONLY valid JSON with keys summary (string), hypotheses (array of strings), requestedEvidence (array of strings), recommendedAction (HOLD|HUMAN_REVIEW|PREPARE_DRAFT). Do not invent facts or change deterministic control findings. No actual financial action."},{role:"user",content:JSON.stringify({case:{id:c.id,region:c.region,invoiced:c.invoiced,received:c.received,unitPrice:c.unitPrice,serialMatch:c.serialMatch,reason:clean(c.reason)},controls:ctrl})}]})});
  if(!response.ok)throw Error("Provider unavailable");
  const data=await response.json();let raw=data?.choices?.[0]?.message?.content||"";raw=raw.replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g,"");let parsed=JSON.parse(raw);
  if(!parsed||typeof parsed.summary!=="string"||!Array.isArray(parsed.hypotheses)||!Array.isArray(parsed.requestedEvidence)||!["HOLD","HUMAN_REVIEW","PREPARE_DRAFT"].includes(parsed.recommendedAction))throw Error("Invalid model schema");
  const safeAction=ctrl.hardStop?"HOLD":ctrl.requiresReview?"HUMAN_REVIEW":parsed.recommendedAction;
  return send(res,200,{mode:"llm",summary:clean(parsed.summary),hypotheses:parsed.hypotheses.slice(0,5).map(clean),requestedEvidence:parsed.requestedEvidence.slice(0,8).map(clean),recommendedAction:safeAction,controls:ctrl,warning:safeAction!==parsed.recommendedAction?"Model recommendation overridden by deterministic controls":null});
 }catch{return send(res,200,{...base,controls:ctrl,warning:"Model failed or returned invalid output; deterministic fallback used"})}finally{clearTimeout(timeout)}
}
module.exports=handler;module.exports.control=control;module.exports.validate=validate;
