# Consolidated Product Architecture v1.0
**Status:** Design baseline for MVP-1; implementation is partial. **Authoritative business source:** [Ingram Vendor Debit PRD v1.1](PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md), frozen at commit `a762fbc1` (blob `fc691a9254066eb94e5acbc6802fc8d85f43f5b5`). No edits to the PRD are authorized by this architecture.

## Product boundary
One reusable agentic operations workbench, instantiated first as **Ingram Vendor Debit**. Reusability is a design constraint, not a second product or a blocker for the Wednesday synthetic demonstration. AP reconciliation, financial settlement, real ERP posting and real vendor transmission are excluded. Atlas certification is a later independent workstream.

## Layer A — shared platform contracts
1. **Case/event backbone:** stable case IDs; append-only ordered events; versioned snapshots; related cases; before/after state; actor, evidence, rule and tool references. All workspaces derive their state from the same event history.
2. **Workflow orchestration:** deterministic, permission-checked transition function; idempotency keys; retry/reopen, partial outcomes, timeout, pending evidence and safe recovery. Independent state dimensions for debit processing, vendor response/dispute, human task, AP handover and external/unconfirmed settlement.
3. **Human work management:** personas, queues, ownership, due dates, reassignment, authority, reviewer rationale and resume.
4. **Agent/tool interface:** bounded structured inputs/outputs, schema validation, provenance, failure fallback and cost/latency metadata. Agents recommend; deterministic policy authorizes and mutates state.
5. **Execution inspector and twins:** case twin replays actual events; process twin aggregates only recorded synthetic runs, with forecasts labeled separately.
6. **Value lab:** segmented manual effort, residual handling, reviews, rework and support; weighted case mix; productivity uplift distinguished from labor-hour reduction.
7. **Presentation/API adapters:** same canonical case/event contract drives control tower, Case 360°, work queue, inspector, productivity, configuration and export.

## Layer B — Ingram Vendor Debit domain package
- **Trade records:** PO, invoice, goods receipt, return, device identifiers, vendor agreement, debit lines and monetary position.
- **Two connected towers:** Debit Operations and Vendor Disputes & Resolution, linked to one case/event history.
- **Policy resolution:** region/country/vendor/claim type/agreement/effective date/currency/threshold, with explicit precedence, missing/conflicting-rule HOLD, provenance and version.
- **Vendor interaction:** mock submission, acknowledgment, acceptance, partial acceptance, rejection, dispute cycles, correction/resubmission and escalation.
- **AP boundary:** draft/export package with accepted/disputed/open amounts, evidence manifest and operational disposition; no AP ledger or settlement.
- **Synthetic scenarios:** S1 shortage, S2 IMEI dispute, S3 partial acceptance, S4 vendor-country variation, S5 duplicate/conflicting-rule negative control.
- **V4 knowledge:** reuse lifecycle and selected definitions as reference only; map selected executable steps to typed contracts; do not infer that V4 executes transactions.

## Data and execution invariants
- No unquantified debit issuance; no duplicate mock memo; no unsupported eligibility; no unauthorized approvals.
- Claim amount reconciles to accepted + rejected/cancelled + open/disputed, accounting explicitly for adjustments and avoiding double count.
- Operational closure, AP handover and financial settlement are distinct; settlement remains EXTERNAL/UNCONFIRMED.
- All changes update case, queue, twin, exposure, inspector and metrics through a single event store; no independent scripted UI state.
- Synthetic facts and rules are marked SYNTHETIC/ASSUMED; no invented Ingram-confirmed policy.
- Offline deterministic replay works without an LLM; hosted model secrets are server-side only.

## Implementation decision
**MVP-1:** seeded synthetic single-user/local-first demo, with reusable JavaScript contracts and optional hosted Gemini-capable adapter. Existing `vendor-debit/core/case-engine.js`, `vendor-debit/demo/index.html`, `api/investigate.js` and tests are **reuse candidates**, not proof of end-to-end PRD compliance. Browser localStorage is non-authoritative demo persistence.

**MVP-2:** authenticated named users, centralized storage, multi-user concurrency, governed rule editing, secure uploads, audited authorization and measured operations. No claim that MVP-1 handles 200 concurrent users.

## Extension contracts (future)
A domain registers `domainId`, `schemaVersion`, `caseTypes`, `eventTypes`, `stateDimensions`, `rules`, `tools`, `views`, `exports`, `scenarioSeeds`, `acceptanceTests`. Atlas knowledge packages may be consumed by adapters later; Atlas owns certification, not this runtime.

## Release gates
G0 requirements reviewed; G1 S1–S5 common-engine positive tests; G2 negative/HITL/authorization and fallback tests; G3 interactive demo rehearsal; G4 site facts and deltas; G5 pilot security and multi-user readiness. **No gate is marked passed without execution evidence.**
