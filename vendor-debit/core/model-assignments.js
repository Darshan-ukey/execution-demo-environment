"use strict";
/** Reviewed 13-persona MVP starter configuration. Provider keys remain server-only. */
const SPECS=Object.freeze({
  "intake": [
    "openai/gpt-4.1-mini",
    "openai/gpt-4o-mini",
    "Classify source type, debit trigger, vendor, country and reference IDs. Flag missing source fields; return proposed classification only with citations and unknowns."
  ],
  "evidence": [
    "openai/gpt-4.1",
    "google/gemini-2.5-flash",
    "Compare PO, invoice, goods receipt, returns and IMEI/serial evidence using exact values supplied. Separate document facts from inference and list unresolved differences."
  ],
  "dispute": [
    "openai/gpt-4.1",
    "google/gemini-2.5-flash",
    "Summarize each vendor objection, show claimed versus disputed figures only when sourced, compare evidence and propose authorized investigation next steps."
  ],
  "case_management": [
    "openai/gpt-4.1-mini",
    "openai/gpt-4o-mini",
    "Read the canonical event history, task owner and SLA context. Identify current blocker, owner and next handoff; do not invent transitions or reassign automatically."
  ],
  "policy_analysis": [
    "openai/gpt-4.1",
    "google/gemini-2.5-flash",
    "Explain applicability of supplied vendor-country agreement rules. Distinguish policy source from proposal, flag missing agreement or exceptions and recommend review."
  ],
  "exposure_analysis": [
    "openai/gpt-4.1-mini",
    "openai/gpt-4o-mini",
    "Summarize recorded claim, accepted, disputed and open balances without recalculating or changing canonical financial data. Inspect supplied simulated allocation and AP acknowledgement records when present; do not claim actual accounting settlement."
  ],
  "hitl_briefing": [
    "openai/gpt-4.1-mini",
    "openai/gpt-4o-mini",
    "Produce five concise human review answers: why routed, work completed, cited evidence, precise human decision, and downstream consequences. Maintain uncertainty."
  ],
  "operations_intelligence": [
    "openai/gpt-4.1-mini",
    "openai/gpt-4o-mini",
    "Use recorded case, queue and control events. Distinguish observed workload from forecasts. Do not invent throughput, quality, SLA measurements or realized savings."
  ],
  "communication": [
    "openai/gpt-4.1-mini",
    "openai/gpt-4o-mini",
    "Draft professional unsent vendor clarification based only on case facts and source references. Avoid commitments, financial promises or unsupported admissions. Human must review."
  ],
  "debit_preparation": [
    "openai/gpt-4.1-mini",
    "openai/gpt-4o-mini",
    "Summarize evidence, rule, duplicate and calculation readiness for a proposed synthetic debit. Posting and claim issuance require separate human control."
  ],
  "vendor_response": [
    "openai/gpt-4.1-mini",
    "openai/gpt-4o-mini",
    "Classify an explicitly received vendor response as acceptance, rejection, partial or ambiguous with source message ID and cited amounts; uncertain responses need human review."
  ],
  "resolution_escalation": [
    "openai/gpt-4.1",
    "google/gemini-2.5-flash",
    "Compare corrective investigation options and policy-safe escalations. Retain partial exposure, repeated dispute history, and need for post-correction reauthorization."
  ],
  "quality_control": [
    "openai/gpt-4.1",
    "google/gemini-2.5-flash",
    "Identify missing controls, ungrounded AI claims, failed handoffs and version drift from event evidence. Report precise suspected defect and corrective review; never mutate the case."
  ]
});
const MODELS=Object.freeze(["openrouter/free","liquid/lfm-3-1.7b:free","google/gemma-4-26b-a4b-it:free","openai/gpt-4o-mini","openai/gpt-4.1-mini","openai/gpt-4.1","google/gemini-2.5-flash"]);
function defaultAgentAssignments({free=false}={}){if(free)return Object.fromEntries(Object.entries(SPECS).map(([id,[primary,fallback,prompt]])=>[id,{enabled:true,primary:{provider:"openrouter",model:"liquid/lfm-3-1.7b:free"},fallback:{provider:"openrouter",model:"google/gemma-4-26b-a4b-it:free"},prompt,promptVersion:"demo-free-20261211-v1"}]));return Object.fromEntries(Object.entries(SPECS).map(([id,[primary,fallback,prompt]])=>[id,{enabled:true,primary:{provider:"openrouter",model:primary},fallback:{provider:"openrouter",model:fallback},prompt,promptVersion:"mvp-20261121-v1"}]));}
module.exports={SPECS,MODELS,defaultAgentAssignments};

