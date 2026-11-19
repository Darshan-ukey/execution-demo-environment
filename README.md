# Execution Demo Environment
**Priority 1: Ingram Vendor Debit agentic demonstration (site visit next week).**
**Priority 2: reusable independent execution-readiness test environment for Atlas.**
Status: **v0.1 mock workbench committed; not yet browser-tested.** No LLM runtime, external integration, or certification implemented.\n\n## First working artifact\nOpen `vendor-debit/demo/index.html` locally in a browser. It is a single-file, offline, synthetic Vendor Debit demo with three cases, six simulated agent roles, deterministic rules, HITL approve/reject, case state, audit trace and JSON export. No model calls, ERP connections, document parsing or production actions. This is a functional mock orchestration prototype, **not yet an agentic LLM implementation**.

## Mission
Build a lightweight, reusable, licence-conscious agentic demonstration environment. First design and then build a Vendor Debit workflow demonstration with mock ERP, simulated documents, rule validation, agent roles, human approval and auditable traces. Later consume Atlas execution-ready knowledge packages to certify compatibility with selected tool classes. **Atlas defines work; this external environment tests/executes simulated work.** Atlas does not evaluate live transactions, detect transactional exceptions, or determine live next actions.

## Verified baseline
As of 2026-11-19, **no Vendor Debit agentic prototype, runtime, integrations, test scenarios or validation have been built**. Prior discussions established the approach only. Any prior learning-studio HTML is not evidence of an agentic implementation and must be assessed separately if used.

## Delivery strategy
1. Ingram demo first: reuse Vendor Debit learning studio V3/V4 and the three agreed deliverables: (A) Process Understanding Model, (B) Execution-Ready Knowledge Model, (C) Site Validation Pack. The model is one logical Vendor Debit end-to-end spine; cross-reference APQC, SCOR DS and finance processes; APQC 9.0 is not the primary hierarchy.
2. Keep demo credible: synthetic data, explicit assumptions, human-in-the-loop, mocked interfaces, deterministic business rules, optional LLM reasoning, audit trail. No production enterprise integrations or real transactions.
3. Preserve extension points for Atlas without delaying Ingram: neutral process contract, versioned adapters, per-tool readiness evidence.
4. Atlas product development and Wave 3 universal database architecture remain in their own repository/workstream. No changes to Atlas main/live.

## Product boundaries
- Atlas: process/knowledge structure, activity decomposition, rules, controls, variations, dependencies, role definitions, execution-handoff specifications, and tool-compatibility certification.
- External execution demo: mock transaction context, agent orchestration, simulated decisions/exceptions/escalations, workflow state, HITL and traces.
- Do not mistake a mocked demonstration for production readiness.

## Candidate technology (not selected)
- Web app and API backend; deployment option Vercel.
- Model access via OpenRouter or an existing permitted open-model endpoint; credentials only in server-side environment variables. No API key in Git.
- Deterministic rule engine for business-critical checks; LLM for bounded interpretation/explanation.
- Mock ERP/data connectors; optional desktop automation specifications.
- Later: BPMN validation/open-source BPM, RPA desktop bots, digital-twin simulation. Evaluate free licences before committing.

## Workstreams
- **Vendor Debit**: site-validation questions, reference process, scenarios, mock data, agent roles, UI and demo runbook.
- **Shared runtime**: neutral contract, orchestration, adapter registry, audit/trace and tests.
- **Atlas compatibility (later)**: readiness levels, tool-specific profiles, evidence and mock handoff.

See PROJECT-NOTES.md, CHECKLIST.md, DECISIONS.md, ROADMAP.md and SITE-VALIDATION.md.
