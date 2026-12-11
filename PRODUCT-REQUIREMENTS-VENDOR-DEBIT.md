# Product Requirements — Vendor Debit Agentic Execution Platform (Ingram Demonstration Configuration)
Version: 1.4 | 2026-12-10 | Status: ACTIVE — EXPANDED LIFECYCLE DEMO PLANNED; IMPLEMENTATION/ACCEPTANCE OPEN
Owner intent: demonstrate an existing generic Vendor Debit agentic execution product, configured with representative vendor, geography and claim examples for an Ingram-relevant demonstration. Do not portray the product as bespoke to Ingram.

## Current delivery authority — 10 December 2026

The current expanded lifecycle is tracked in [vendor-debit/CAPABILITY-REGISTER-20261210.md](vendor-debit/CAPABILITY-REGISTER-20261210.md), [scenario contracts](vendor-debit/LIFECYCLE-SCENARIOS-20261210.md) and [three-day demo plan](vendor-debit/DEMO-PLAN-20261210.md).
These documents supersede older AP-excluded scope, PDF-as-authorization interpretation and human-only simulated posting policy for this demo. Historical test/deployment claims below remain dated evidence, not current new-scope completion.

## 1. Objective and success
Demonstrate whether Capgemini-managed Vendor Debit operations can be automated fully or partly using deterministic controls, bounded AI assistance, workflow orchestration and human-in-the-loop (HITL). Measure potential productivity against the discussed **52% productivity-improvement target**, without claiming validated savings. The product is an executable demonstration, not a learning-only HTML model or production ERP integration.

## 2. Scope and boundary
IN: (1) identify debit trigger/opportunity, (2) validate eligibility and supporting records, (3) calculate/create simulated debit claim, (4) submit/track vendor response, (5) investigate dispute, correct/resubmit/escalate, (6) operationally resolve or leave open with reason, (7) generate AP-ready handover.
OUT: AP invoice reconciliation, AP ledger clearing, payment/offset execution, actual settlement, production ERP posting, production certification. AP is a downstream consumer and may send acknowledgment/status, but its work is not executed in this demo.
Operational closure and financial settlement are separate states. A case can be handed over to AP while still financially unsettled.

## 3. Representative demonstration configuration (internal specification)
- Ingram buys technology products from OEMs and distributes to channel partners. Debit triggers may include shortage, pricing, return/defect, commercial program and other contract-eligible events.
- Team is described as APAC + EMEA, approximately **200 people total**. EMEA reportedly receives more disputes; whether this means count or rate is UNKNOWN.
- Assignment can be by geography/country or by vendor; ownership precedence and cross-border vendor coverage UNKNOWN.
- Debit rules, evidence and escalation can vary by vendor, geography, claim type and agreement.
- IMEI mismatch is a known discussion example, but the exact source-of-truth hierarchy and OEM policies are UNKNOWN.
Keep configuration provenance and policy versions internally for governance and execution; do not display discovery disclaimers, unverified-policy warnings or site-validation language in the demo UI. Show a functioning generic Vendor Debit product with sample data, while retaining clear MOCK labels for simulated external financial actions.

## 4. Core operating model
Shared case ID and transaction history across two work towers:
A. Vendor Debit Operations: detect → validate → calculate → prepare/approve → create/post (simulated) → submit → track.
B. Vendor Dispute & Resolution: ingest vendor response → classify → investigate → match evidence → decide → HITL or correct/resubmit → record vendor outcome.
Boundary output: AP handover package with claim/debit reference, OEM, country, currency, original/accepted/disputed amounts, response status, evidence manifest, operational disposition, open balance and handover timestamp. No AP reconciliation logic.
The workflow must support parallel work, partial acceptance, multiple dispute cycles, reopen, timeout and pending evidence; not only a linear happy path.

## 5. Functional requirements (priority P0=demo essential; P1=next)
| ID | Priority | Capability | Acceptance criterion |
|---|---|---|---|
| VD-01 | P0 | Operations cockpit | Filter backlog by APAC/EMEA, country, vendor, claim type, owner, state, aging and value |
| VD-02 | P0 | Intake | Load synthetic PO/invoice/receipt/return/claim and vendor response; normalize case fields |
| VD-03 | P0 | Trigger detection | Identify shortage, eligible return or pricing discrepancy from configured sample data; show trigger evidence |
| VD-04 | P0 | Eligibility & calculation | Validate mandatory evidence, duplicates, quantities, identifiers, agreement eligibility and claim value deterministically |
| VD-05 | P0 | Debit preparation | Create versioned simulated debit memo, status and reference; prevent duplicate issuance |
| VD-06 | P0 | Vendor interaction | Simulate submission, acknowledgment, acceptance, partial acceptance, rejection, and response ingestion |
| VD-07 | P0 | Dispute investigation | Reconcile IMEI/serial/SKU, PO, invoice, goods receipt, return and vendor references; show mismatches and missing evidence |
| VD-08 | P0 | Resolution options | Support correct/resubmit, uphold claim, request evidence, escalate, reverse/cancel if authorized, and leave open |
| VD-09 | P0 | Human review | Pause on insufficient evidence, conflicting identifiers, material adjustment or restricted action; record reviewer decision |
| VD-10 | P0 | AP handover | Produce exportable AP-ready package and mark handover state; never simulate AP clearing as Vendor Debit work |
| VD-11 | P0 | Multi-region/vendor configuration | Maintain APAC/EMEA, countries, vendors, claim types, agreements and effective-dated rule versions |
| VD-12 | P0 | Rule resolution | Determine applicable rule by country, vendor, claim type, agreement and effective date; detect conflicting/missing rules and escalate |
| VD-13 | P0 | Assignment/routing | Support country-owned and vendor-owned queues with explicit precedence, override and reassignment trace |
| VD-14 | P0 | Workflow/state engine | Validated state transitions, retries, reopen, partial approvals, idempotency and exception handling |
| VD-15 | P0 | Agent/tool trace | Show model/tool, rule, inputs, outputs, evidence, confidence/uncertainty, actor and state transition per step |
| VD-16 | P0 | Productivity measurement | Capture case type, manual baseline, automated processing, human effort, rework and weighted case mix; regional and total view |
| VD-17 | P0 | Secure AI gateway | Server-side optional OpenRouter integration; strict structured outputs, bounded prompts and offline deterministic fallback |
| VD-18 | P0 | Demo control | Reset/replay synthetic cases; stable scripted and interactive modes, clear simulation banner |
| VD-19 | P1 | Vendor performance | Analyze dispute incidence, aging, resolution and repeat causes by vendor/region |
| VD-20 | P1 | Rule administration | UI to edit/test draft rules and approvals without code changes, with versioning |
| VD-21 | P0 (pilot minimum) | Basic identity and role-aware actions | Named users, investigator/vendor specialist/supervisor/admin roles, ownership and approval authorization; enterprise SSO deferred. Demo may use labeled synthetic personas |
| VD-22 | P1 | Advanced multi-model routing | Per-agent provider/model configuration and fallbacks; demo P0 uses one centrally configured Gemini-compatible adapter, with ability to add providers later |
| VD-23 | P1 | Integration adapters | Export/import API contract for future ERP/vendor portal/AP, not live integration |

## 6. Rule architecture and control requirements
Rule resolution dimensions: region, country, vendor/OEM, claim/debit type, agreement, transaction/effective date, currency, threshold and exception type. Define precedence explicitly; never assume a simple region→vendor hierarchy. Unknown or contradictory policy blocks automated approval.
Rules cover eligibility, evidence completeness, duplicate detection, IMEI matching, shortage quantity, price/tolerance, time limits, financial thresholds, vendor response deadlines, authority, assignment and escalation.
Critical calculations and matching are deterministic. LLM may classify unstructured communications, summarize evidence, propose root causes and draft replies, but may not invent source records, decide unsupported monetary entitlements or bypass approval.
All actions require provenance and immutable audit history; simulated posting must be labeled MOCK. Idempotency keys prevent duplicate simulated debit creation. Keep credentials server-side only; synthetic/anonymized data only.

## 7. Required demo screens
1. Operations cockpit: region/country/vendor backlog, volumes, dispute rates, aging and owner queues.
2. Case 360°: linked trade documents, transaction, claim, vendor response, evidence and financial exposure.
3. Debit processing: trigger, eligibility checks, calculation, memo creation and vendor submission.
4. Dispute workbench: mismatch investigation, reason codes, evidence, recommendation and response.
5. HITL & routing: assigned country/vendor queue, approval, override, resume and escalation.
6. Execution inspector: workflow timeline, state before/after, rules, tools/agents and evidence.
7. AP handover: accepted/disputed/open amounts, package export and handover status (no AP work).
8. Productivity simulator: case mix, baseline AHT, residual manual time, automation rate and 52% improvement sensitivity.
9. Configuration (minimal P0 read-only; editing P1): region/vendor/country/rule matrix and precedence.

## 8. Demo scenarios — all run on the same engine
S1 — Straight-through shortage debit: ordered/invoiced 100, received 95; evidence verified; claim calculated and submitted; vendor accepts; operational closure and AP handover. No AP reconciliation.
S2 — IMEI dispute: return-related debit rejected for IMEI mismatch; retrieve device and return evidence, identify conflicting identifier, route to reviewer if unresolved, correct/resubmit or retain open; vendor outcome and AP handover.
S3 — Partial acceptance: vendor accepts part of claim; record accepted and disputed amounts, keep residual open, issue partial AP handover without falsely closing outstanding value.
S4 — Vendor/country variation: same underlying debit under two synthetic vendor/country configurations yields different required evidence, assignment and approvals; explain applied rule versions.
S5 — Negative control: duplicate debit or missing/conflicting agreement blocks creation; demonstrate audit and safe recovery.
Scenarios are illustrative, not verified OEM policies.

## 9. Productivity and economic logic
Primary population: Vendor Debit team work only (exclude AP labor). Segmentation: APAC/EMEA → country/vendor → debit type → straight-through/disputed/exception → effort and volume.
Capture manual AHT per stage, number of touches, rework, dispute cycle count, automated compute time, residual human effort, review rate and error rate.
Show baseline hours = Σ(volume × baseline manual effort); future hours = Σ(volume × residual human effort + applicable support/rework effort). Productivity gain = (baseline output/hour to future output/hour) − 1. A 52% productivity increase corresponds to ~34.2% labor-hour reduction at unchanged throughput/mix; these are not interchangeable metrics.
No validated 52% claim without actual volume/effort, quality and case-mix data. Distinguish EMEA higher dispute *count* from higher dispute *rate*.

## 10. Data entities
Region, Country, Vendor, VendorAgreement, RuleSet/RuleVersion, ClaimType, TradeTransaction, PO, Invoice, GoodsReceipt, Return, DeviceIdentifier/IMEI, DebitClaim, DebitLine, VendorResponse, Dispute, Evidence, Assignment, Approval, CaseEvent, SimulatedERPAction, APHandover, EffortObservation.
Each case must have stable IDs, currency, timestamps, source provenance, status, and explicit UNKNOWN where applicable.

## 11. Nonfunctional requirements
Deployable lightweight web application (candidate Vercel); optional server-side OpenRouter API; no local OpenRouter install. Deterministic demo fallback if model/API/network unavailable. Do not commit secrets. Repeatable seeded synthetic data, reset function, tests for happy path and negative paths. No real external posting. UI visibly distinguishes simulated records from actual Ingram facts.

## 12. Site-validation gates
Confirm actual scope/ownership; team headcount and APAC/EMEA split; country/vendor assignment model and override; vendor-country rule precedence; top debit types and dispute reasons; EMEA dispute count vs rate; source-of-truth systems for IMEI and receipt; vendor approval/partial settlement paths; exact AP handover fields; manual volume/AHT by stage; data access and demonstration permissions. Update configurations only after evidence is supplied.
Gate A: requirement baseline agreed. Gate B: synthetic end-to-end tests pass. Gate C: site facts validated and deltas documented. Gate D: demonstration approved. None are claimed passed in this document.

## 13. Delivery priority
Build order: shared data/state and rule model → S1 debit creation → S2 dispute/HITL → S3 partial outcome/AP handover → S4 regional/vendor rule variation → dashboards/productivity → S5 negative controls → tests/rehearsal.
Explicitly defer real ERP/AP integration, enterprise BPM/RPA, full contract ingestion and Atlas certification. Atlas compatibility remains a later independent workstream.

## 14. MVP product vision and operating personas (2026-11-19 refinement)
**Product positioning:** Case-centric Vendor Debit Operations Control Tower for a managed-service provider. Target operating scale is 200+ users across APAC and EMEA; the 200+ figure is a planning premise, not a verified active-user count or a claim that the demo supports production concurrency.

The application must function as a single operating workspace for the full Vendor Debit lifecycle, not a disconnected process explorer, chatbot, simulated transaction screen, or dispute-only tool. Each case, including disputes, retains one stable case ID and event/evidence history. Separate operational towers remain identifiable: **Debit Operations** and **Vendor Disputes & Resolution**. AP receives output, but AP reconciliation and settlement remain out of scope.

**Personas:** analyst / debit processor; vendor specialist / dispute investigator; country or vendor queue owner; supervisor / approver; operations manager; product/demo administrator. Maintain explicit originator, current owner, queue, next action, due date and authorization. For the demo, persona-switching is synthetic and clearly labeled; for a controlled multi-user pilot, authenticate named users and enforce action-level role authorization.

## 15. MVP information architecture and product experience
Six primary workspaces plus preserved V4 process knowledge:
1. **Operations Control Tower** — regional and vendor views; backlog count/value, aging, SLA risk, dispute incidence, open financial exposure, owner capacity, exception causes, straight-through processing and automation/HITL health. Filters: APAC/EMEA → country, vendor, claim type, assigned owner, queue, status, age and value. Distinguish EMEA higher dispute count from an unverified dispute rate.
2. **Case 360° / Execution Workbench** — the primary working screen. Unified case header and money position; transaction and line items; linked PO, invoice, receipt, return and agreement references; source/provenance; timeline; debit preparation; vendor response; dispute investigation; operational disposition; handover. Tabs: Overview, Documents, Execution, Disputes, Decisions, Audit. Every action updates the same underlying case and downstream dashboards.
3. **My Work & HITL** — persona-specific queues and next-best-action cards; tasks needing human evidence, correction, approval, escalation or vendor follow-up; assignment by country/vendor with explicit precedence; reassignment and supervisor override trace; resume after decision; deadline, aging and due-date awareness.
4. **Digital Twin & Execution Inspector** — both **case execution twin** (actual events/state transitions executed by this prototype, including rule version, model/tool, evidence, reviewer, exception, retries, duration and recovery) and **process twin** (aggregated route/branch frequencies, queue and dwell time, bottlenecks, rework loops and what-if scenarios). Do not depict scripted animations as observed executions.
5. **Productivity & Value Lab** — by-stage baseline AHT, manual touches, exception/rework/cycle counts, human residual effort, automation coverage, model cost, error/quality and volumes by segment. Weighted APAC/EMEA, vendor, claim-type and case-mix scenarios. Show baseline output per labor hour, future output per labor hour, productivity uplift and its distinct equivalent labor-hour reduction; preserve 52% uplift target without claiming a validated business case.
6. **Configuration & Governance** — synthetic vendor/country/claim/agreement rule matrix, effective dates and precedence; assignment and escalation policies; agent permissions/model registry; rule status/version; demo scenario reset; data/assumption provenance. P0: view + seeded configuration and bounded scenario switches; P1: governed editing/testing/promotion of rules.
7. **Process Knowledge (V4 reuse, not rebuilt)** — retain Vendor Debit lifecycle, 55 A5 definitions, narrative rules/exceptions, concepts and site-validation library as reference knowledge. Derive only the executable subset needed for the five demo scenarios. The knowledge explorer is not itself the transaction engine.

**Usability requirements:** case details must always surface *current state, owner, next permitted action, blocker/reason, deadline and claim/accepted/disputed/open balance*. Supervisor drill-down from KPIs to real synthetic cases is required. UI must clearly label MOCK transactions, SYNTHETIC rules and AI suggestions.

## 16. Shared case/event backbone (non-negotiable)
All modules read the same canonical case store and append-only event journal. A debit action in the engine must change Case 360°, queues, process twin, case twin, financial exposure, AP handover eligibility and productivity measures consistently. No separate pre-scripted state for the visual twin.

Minimum entities and relationships: Case/TradeTransaction, Claim and ClaimLine, VendorResponse, DisputeCycle, SupportingDocument/Evidence, RuleResolution and RuleVersion, Assignment/Queue, HumanTask/Approval, ExecutionStep/AgentCall, CaseEvent, MockERPAction, APHandover and EffortObservation. Link parent/child and related cases where applicable; support case reopen and partial acceptance. Use stable IDs, version/time stamps and explicit UNKNOWN for unresolved facts.

Minimum state dimensions: debit-processing state; vendor-response/dispute state; human-task state; AP-handover state; financial settlement state as **EXTERNAL/UNCONFIRMED** only. Do not collapse operational closure, AP handover and financial settlement into one CLOSED flag. Store monetary fields with currency and preserve claim = accepted + rejected/cancelled + open/disputed (subject to explicit adjustments and version history) using non-double-counting semantics.

**State-machine controls:** permissible event transitions, preconditions, evidence checks, idempotent simulated issuance, retries, partial outcomes, reopen, timeout, pending evidence, unauthorized-action rejection and safe recovery must be tested. The same engine must execute S1–S5.

## 17. Bounded agentic operating design
P0 logical roles:
- **Intake/Classification Agent:** interpret supplied synthetic vendor communications and documents; extract structured candidate fields, classify debit or response type; identify missing fields and uncertainty.
- **Evidence/Matching Assistant:** find available case evidence and summarize document/identifier inconsistencies; deterministic matching remains authoritative.
- **Dispute Investigation Agent:** investigate vendor rejection or IMEI mismatch against supplied evidence, identify plausible cause and propose action with citations to case records.
- **Communication Agent:** draft vendor clarifications, evidence requests and resubmission text; messages are not actually transmitted by the MVP.

**Orchestration contract:** workflow state and applicable rules determine which task to execute, whether an agent may be called, what evidence it can read, allowed tools and output schema, who can authorize an action, and the success/failure transition. Agents do not own transitions or finances. LLM outputs must be parsed/validated before use; unsupported assertions and low confidence route to HITL. Deterministic engines own money calculations, agreement effective-date eligibility, document/IMEI equality, duplicate detection, rule precedence, thresholds and action permissions. Failed LLM calls cannot silently change state; deterministic offline replay must work.

**Provider configuration:** initial Gemini-capable adapter permitted if credentials available; OpenRouter and OmniRoute remain optional provider adapters. Locally opened HTML may demonstrate deterministic execution and experimental browser-key AI only with explicitly acknowledged security limitations. For Vercel, LLM calls and secrets remain server-side. P0 requires one working AI-assisted case path *when access is available* and reliable fallback; it does not require four different models, four separate services or a commercial agent framework. Trace provider/model, input references, schema validity, latency, tool use, cost where available and resulting human decision.

## 18. Digital twin, visibility and productivity acceptance
**Case twin:** for any scenario, inspectors can view a replayable, event-sourced path with event → before-state → rule/control → execution actor/tool → evidence → action → after-state → outcome. Rule failures, retries and HITL pauses visibly alter the path. Log the actual simulated execution rather than a hardcoded flow.

**Process twin:** aggregate *only recorded synthetic-run data*; compare baseline/manual, hybrid and high-automation designs using configurable transaction mix, work times, rule-failure rates, dispute incidence, human review rates, automation-success rates and escalation/rework. Mark forecast inputs vs measurements. Support region/vendor comparison and explain causes of queue and value exposure.

**Productivity definition:** baseline hours = sum by segment and task of transactions × manual effort. Future hours = residual human handling + reviews + rework + supervision/support in scope. Productivity uplift at fixed throughput = baseline hours / future hours − 1. At 52% uplift, equivalent effort reduction = 1 − 1/1.52 ≈ 34.2%. Do not use the 52% target as 52% hours saved. AP effort is excluded.

## 19. Two-stage MVP release and explicit acceptance
**MVP-1 — Wednesday synthetic demonstration (scope-limited):** one locally runnable demo with realistic seeded synthetic transactions and deterministic execution; optional Gemini agent calls through secure hosted API when enabled; five scenarios S1–S5 working against one engine; Case 360°, operator/HITL actions, simulated debit posting, vendor responses and AP handover, visible event trace, reset/replay, and weighted productivity simulator. No assertion of concurrent 200-user readiness, real vendor email transmission or actual ERP operations. If hosting is selected, the same UI and engine contracts should support Vercel without reworking business logic.

**MVP-2 — Controlled operational pilot:** named-user authentication and role-gated actions, centrally persisted cases/evidence, simultaneous users, basic audit integrity, upload security, approved de-identified operational samples, governed rule changes, queue performance and measured task timings. Enterprise SSO, full integrations, formal resiliency/scale/security certification and production posting are later gates.

**Minimum demonstrations / acceptance tests:**
- S1 shortage: 100 invoiced, 95 received → verified rule → calculated claim → mock debit → simulated vendor acceptance → AP-ready package.
- S2 IMEI dispute: vendor rejection → evidence-based mismatch → pending HITL when unresolved → authorized correct/resubmit or leave open; complete trace.
- S3 partial acceptance: accepted and disputed/open amounts accurate, partial AP handover, no false financial closure.
- S4 variation: same transaction under different vendor/country/agreement effective-date rules yields justified differences in evidence, owner queue or approval path, with rule version shown.
- S5 negative control: duplicate or missing/conflicting agreement blocks memo creation; retry cannot create a duplicate; safe corrective action recorded.
- Human routing and authorization: rule-based queue, approval/rejection/escalation/reassignment, reviewer, rationale and resumption; unauthorized action blocked in pilot.
- Agent failure: invalid output, model outage or unsupported inference triggers retry/fallback or HITL; no invented financial decisions or skipped control.
- Shared state: every action updates case, queue, execution trace, financial exposure and relevant KPI/twin views.
- Productivity: demonstrable weighted case-mix model distinguishing uplift vs effort reduction, assumptions vs measured data and AP exclusion.
- Audit: stable transaction IDs, source/evidence references, rule/agent versions, before/after state and actor for all state-changing events.

## 20. Development boundaries and readiness gates
Use V4 as a reference knowledge source; do not claim V4 already implements agent execution. Reuse its lifecycle/stage/task semantics, rule catalogue and exception terminology only after mapping each selected executable task to a typed contract. Preserve source-native versus Atlas crosswalk distinctions.

P0 should not be blocked by full enterprise integrations, BPM/RPA tools, 55 independently executable A5 tasks, all-vendor agreement ingestion, advanced workforce scheduling or Atlas certification. Maintain tool-neutral adapter contracts for later handover to the technology team. No real Ingram policy claims without SITE_CONFIRMED evidence, no sensitive data in cloud LLMs without approval, and no production-readiness claim from simulation.

**Release gates:** G0 requirements reviewed; G1 synthetic common-engine scenario tests; G2 negative and HITL controls; G3 demonstration review; G4 site validation / deltas; G5 controlled-pilot security and multi-user readiness. No gate is considered passed by this requirements document.

## 21. P0 AI Model Administration — runtime agent model control (2026-11-19 amendment)
**Priority:** P0 for hosted AI-enabled demo; frozen v1.1 historical baseline remains unchanged above. **ID:** VD-24.

An administrator must be able to inspect Intake, Evidence, Dispute and Communication agent assignments and publish a primary and fallback provider/model per agent without editing code or redeploying. Models may be Gemini or OpenRouter; provider credentials remain server-side. A disabled model cannot receive requests. When primary fails (timeout, HTTP error, malformed JSON or invalid schema), the gateway may attempt one configured fallback, then return a deterministic no-action result and require human review. Financial, debit, vendor and AP actions remain exclusively governed by the deterministic workflow.

**Admin UI:** agent list, primary/fallback provider and model IDs, enabled flag, configuration revision, test model with synthetic input, publish with change rationale, read-only health/status, and change history. All admin API reads/writes must be authenticated and authorized server-side; a hidden UI or browser-stored password is insufficient. Runtime configuration must use shared durable storage with atomic version checks to avoid lost concurrent edits. No secrets, real IMEIs or vendor commercial records in test prompts, logs or browser output. Missing storage/credentials must fail closed for writes, while the deterministic demo remains usable.

**VD24 acceptance:** (1) unauthorized read/write/test rejected; (2) valid publish persists across requests and instances; (3) stale revision rejected; (4) primary failure invokes configured fallback once, then deterministic no-action fallback; (5) disabled agents cannot invoke a model; (6) model tests never mutate a case; (7) audit actor/time/reason/revision and model metadata retained; (8) model health counters/latency visible without sensitive prompt logging; (9) current S1–S5 browser paths and monetary invariants remain unchanged; (10) deployment instructions include Vercel environment setup and safe rollback. **Gates:** implemented, native tests, browser tests, live deployment/auth/storage smoke test, owner sign-off tracked separately.

## 22. MVP-1 implementation acceptance addendum — VD-17 / VD-01 / VD-15
**Date:** 2026-11-19. These controls supplement, rather than replace, the source-native lifecycle and agents in §§17–19.

**VD-17 / Case 360 agent assistance (P0):** A synthetic-case operator can invoke an enabled Intake, Evidence, Dispute or Communication agent, see provider/model provenance, bounded findings and proposed next actions alongside case evidence references, and explicitly acknowledge/reject guidance with a rationale. Guidance must be marked stale after material case event/revision changes, rendered as untrusted text, and never silently change rule evaluation, monetary balances, debit issuance, vendor or AP state. Local-file demo and model outage return deterministic no-action fallback. Synthetic browser tests must cover XSS-like payload text and HITL non-bypass; live LLM and real case custody are separate acceptance gates.

**VD-01 / multi-region operations cockpit (P0):** Derive each case queue entry, owner, current status, next action, age, synthetic target date and open monetary exposure from the active case engine (no independent hardcoded dashboard state). Allow intersecting region/country/vendor/owner/status/minimum-age/minimum-exposure filters. Display visible count and aggregate open exposure; changing routing, evidence or review state updates these projections without duplicating records. Regional/vendor case mix remains synthetic until Ingram-specific validation.

**VD-15 / replayable Case and Process Twin (P0):** Provide case event playback including step number, event, actor, evidence refs, revision and before/after state snapshot; support previous/next and event-row selection. Process Twin counts must derive from the actual recorded synthetic events across cases, not scenario scripts. If only the current rule ID is known, label it current context, not a historical rule snapshot. Historical financial balances must not be fabricated where events did not record them.

**Acceptance status convention:** Native and mocked Chromium tests may close the deterministic MVP implementation subgate only. Hosted SSO/credentials, Upstash atomic persistence, real Gemini/OpenRouter inference, human identity enforcement, 200-user resilience and any external Ingram policy claims require independent live or site-validation evidence. A Vercel deployment marked READY is build readiness, not end-to-end readiness.


## 23. Functional closure — headless execution engine and named agents (2026-11-19)
**Owner direction:** Finish and test business capabilities without modifying UI, Case 360, cockpit, admin screen, HTML/CSS or twin visuals. Visual redesign is postponed. Multi-user persistence and load testing are deferred.

**VD-02 — Synthetic source-record intake:** The new core/transaction-intake.js validates structured JSON purchase orders, invoices, receipts, returns, IMEI identifiers and vendor confirmations with concrete source references. It rejects duplicates, invalid money/quantities, missing required records and contradictory transactions. This is **not binary file upload, PDF/OCR extraction, ERP ingest or a new browser UI**.

**VD-03/04 — Debit triggers and eligibility:** core/debit-triggers.js performs integer-minor-unit shortage, pricing-variance, return and IMEI/return-basis calculations, with two new synthetic vendor/country rules in domain-rules.js. All calculations use the existing shared orchestrator and rule/evidence gates. Missing/conflicting policies, nonpositive amounts and overflow stay blocked.

**VD-06/08/09/10/14 — Exception-led orchestration:** core/workflow-runtime.js automatically progresses eligible routine cases through mock issuance and mock vendor submission; it waits for an explicit synthetic vendor response reference. Rejection opens a work item but does not itself force approval. IMEI conflicts, synthetic approval thresholds and repeat rejection trigger HITL. Authorized corrections require a real data change and revalidation. Full or partial vendor acceptance prepares mock AP handover while external settlement remains unconfirmed. No real vendor, ERP or AP transactions occur.

**VD-15 — Execution twin foundation:** The event journal now records rule holds, evidence corrections, ownership changes, reviewer reasons and source references; before/after snapshots and evidence-reference arrays are frozen. This adds actual history, not an invented process animation. The UI twin remains unchanged by instruction.

**VD-16 — Weighted productivity:** core/weighted-productivity.js projects synthetic APAC/EMEA and vendor/claim/stage workload, manual time, residual time, reviews and rework. It distinguishes a 52% productivity-uplift target from roughly 34.2% equivalent labor-hour reduction. AP labor is excluded.

**VD-17 — Named agent personas and bounded multiagent assistance:** Four authoritative personas are in core/agent-personas.js:
1. **Debit Intake & Classification Agent** — classifies source records, detects missing fields.
2. **Trade Evidence & IMEI Reconciliation Agent** — documents source discrepancies, does not alter identifiers.
3. **Vendor Dispute Investigation Agent** — investigates rejections, suggests a defensible action.
4. **Vendor Correspondence Drafting Agent** — drafts unsent vendor messages and evidence requests.

Each persona defines task mandate, required inputs, deliverable, handoff, escalation conditions and prohibited side effects. api/agents.js uses the selected persona in instructions and results; core/agent-workflow.js chooses advisory agents based on actual workflow state, not an indiscriminate model chain. api/agent-personas.js exposes public non-sensitive metadata. Agents are **read-only advisors**: they cannot approve debit, transmit vendor messages or post money.

**VD-18 — Automated rehearsal:** npm test runs native tests; npm run rehearse executes seven headless scenarios (S1–S5, pricing variance and return); CI retains eight Chromium journeys of the old UI. No redesigned interface was created. Synthetic automated acceptance does not substitute for actual Ingram policy, live LLM, Redis, identity, security or owner demonstration validation.

**Explicit remaining gates:** The connected agenticexeclab.vercel.app points to the execution-demo-environment Vercel project, whose environment variable list was empty at the 2026-11-19 check. Protected, budget-limited live OpenRouter and Redis administration need newly configured secrets and testing. The new headless workflows are not yet accessible through the frozen UI. Multi-user persistence/concurrency and AP reconciliation remain deferred/out of scope.


## 24. Process-first Execution Lab workspace — MVP visual phase (2026-11-19)
**Release intent:** Replace the old dashboard-first landing UI with a managed-service-provider case workspace, keeping the old original HTML available as regression evidence. This is the lightweight **Execution Lab** demonstration runtime, not Atlas. Atlas will eventually supply execution-ready definitions through a separately governed adapter; no Atlas-runtime integration is claimed.

**Research/design:** See vendor-debit/PROCESS-WORKSPACE-RESEARCH-AND-DESIGN-20261119.md for ServiceNow playbooks, Pega case life cycle and source-evidence supplier debit workflow comparisons. External references inform UI interaction patterns, not verified Ingram business policy.

**Primary navigation:** (1) Operations and case queue, (2) Exception work, (3) Process digital twin, (4) Weighted productivity lab, (5) Four named specialist agent personas. Header includes a prominently labeled **synthetic persona switch** (debit processor / dispute specialist / supervisor), not real named-user authorization.

**Contextual case journey:** Source intake → Rule & evidence validation → Debit created (MOCK) → Vendor response (MOCK) → Conditional dispute/resolution branch → AP-ready handover. The phase/branch is computed from the canonical event journal. No rote HITL: a routine debit automatically validates/issues/submits without human approval; source holds prompt correction; threshold, IMEI conflict and repeated rejection produce review; ordinary vendor rejection opens investigation without automatic approval. Vendor acceptance is a simulated external input, not an automated assertion.

**One canonical engine:** The new /api/workbench GET/POST adapter replays a bounded action list against the existing core/workflow-runtime.js, rule resolver, source intake, event ledger and weighted-productivity module. The browser renders projections and does not calculate official money or own a second state machine. Inputs are demo fixtures; server replay is stateless across requests. Action history is kept in browser memory only; refresh resets session. This meets the owner's multi-user-persistence deferral, but is not a security or custody mechanism.

**UX:** Operator queue search/region/exception filters, current status, process rail and exception branch, source record references/IMEI comparisons, conditional actions and supervisor rationale, balance summary, accepted/open exposure, rule version and case ownership, AP package JSON export, read-only AI recommendations, synthetic role directory, and per-case replayable before/after inspector plus global stage event counts. A corrected source is displayed as a synthetic case revision while retaining the unchanged original document reference.

**Case import:** Upload/import of validated **structured synthetic JSON records** only (30 KB bounded). No binary PDF/OCR interpretation, attachment storage, live T-Link/ERP, real email transmission or real AP posting in this phase. Custom imported records are not sent to external models from the UI.

**Engineering gates:** New native workbench API tests; new Chromium end-to-end operational journeys in addition to the original eight browser paths and seven headless business rehearsals; main-branch CI, deployment READY and actual alias readback. Automated browser QA is **not** business UAT or visual owner approval. Live OpenRouter, authenticated provider spending/rate controls and site-confirmed vendor rules remain independent gates.


## 25. Generic product positioning and execution completeness — owner amendment 2026-11-20
**Product positioning (mandatory):** This is an existing, reusable **Vendor Debit Agentic Execution Platform**, demonstrated with representative Ingram-relevant configuration; it is **not** an Ingram-specific build, process-learning prototype or proposed future product. Product-facing HTML, labels, tooltips, banners and reports must not display "assumptions", "unverified Ingram procedures", "site validation required", "discovery hypothesis" or comparable qualification. The UI must present a usable live-style generic product. Internal specification may retain configuration provenance and factual validation gates. Simulated external integrations and financial actions must still be clearly marked MOCK/SIMULATED; never claim real posting, real email transmission, vendor acceptance or settlement without an actual event.

### 25.1 Mandatory case families and routes
- **VD-24 P0 — Simple direct debit:** vendor acceptance is received as a source event; eligibility/evidence pass; case proceeds without unnecessary human approval, generates a versioned debit/output and AP-ready handover. Never manufacture vendor consent.
- **VD-25 P0 — Dispute spectrum:** shortage/quantity, IMEI or serial mismatch, pricing/commercial terms, returns, vendor rejection, partial acceptance, missing evidence, duplicate and repeated rejection. Each uses the same case/event engine with rule-specific branches; demonstrate full closure or a defensible open/escalated disposition.
- **VD-26 P0 — Case correlation:** multiple inbound messages and attachments map to one persistent case; preserve source provenance, prevent duplicate creation and handle ambiguous correlation via HITL.
- **VD-27 P0 — Channel-neutral intake:** Excel and JSON upload and manual entry now; email intake adapter contract and end-to-end demo path when a mailbox is configured. Each channel normalizes into the same case schema, preserving message IDs, file hashes, timestamps and deduplication keys. Email connection is not a prerequisite to other P0 work.

### 25.2 Formal agent contract and orchestration
- **VD-28 P0 — Versioned agent contracts:** for each named agent specify persona ID, purpose, triggering event, allowed case/task states, required typed inputs, context/evidence references, deterministic rules consulted, model/tool permissions, prohibited side effects, output schema, validation criteria, decision authority, handoff target, SLA/timeout, retry/idempotency policy, exception and escalation conditions, HITL gate, trace fields, version and rollback policy. Missing or invalid contract blocks execution.
- **VD-29 P0 — Specialist agent coverage:** retain Intake & Classification, Evidence/IMEI Reconciliation, Dispute Investigation and Correspondence Drafting; add Case Manager/Orchestrator, Eligibility & Rules Analyst, Debit Preparation/Validation, Vendor Response Interpreter, Resolution & Escalation, and Quality/Control Monitor as distinct bounded personas where they perform meaningful work. No agent may self-grant approval or post financial transactions.
- **VD-30 P0 — Agent-to-agent handoff:** explicit task envelope (case ID, task ID, predecessor, state, owner, contract version, input references, expected output, deadline, correlation/idempotency keys). Validate output before accepting transfer; on failure create a recoverable task, not a silent dropped handoff.
- **VD-31 P0 — Human-to-agent round trip:** queue-based assignment with reason, evidence, proposed decision, permitted actions, SLA and escalation; human decision records actor/rationale/changes; orchestrator validates and resumes the correct downstream agent from a checkpoint, without restarting the whole case or repeating completed steps.
- **VD-32 P0 — Task/case hierarchy:** one case can contain many sequential/parallel agent and human tasks, retries, vendor interactions, partial outcomes and reopen cycles. Case stage is derived from task/event state, not a separately edited UI status. Track actor, current owner, next action, blocker, due time and parent/child relationship.
- **VD-33 P0 — Durable execution journal:** append-only events for intake, routing, model invocation, tool call, rule evaluation, decision, state transition, evidence revision, human intervention, handoff, exception, retry, escalation and output. Capture before/after, timestamps, input/output hashes, model and prompt versions, rule/contract versions, error codes and causal links. Replay and inspector use this same journal; avoid unsupported claims of persistence when only browser session memory exists.
- **VD-34 P0 — Execution controls:** triggers, action preconditions, typed outputs, policy/authority boundaries, confidence/evidence thresholds, hold/retry/timeout/dead-letter, escalation, idempotency, duplicate prevention, approval separation and recovery are enforceable server-side. LLM recommendation is not authorization.
- **VD-35 P0 — Drift/conformance:** compare actual execution with the versioned process graph; detect skipped controls, invalid transitions, policy/version mismatch, repeated model failure, abnormal handoff loops and low-quality/unsupported decisions. Surface deviations in admin inspection; allow controlled rollback/replay without rewriting history.

### 25.3 Operational workspaces and digital twin
- **VD-36 P0 — Human worklist:** user-specific assigned, due-soon, blocked and escalated tasks; claim/release, reassign, filter, investigate, decide and return to agent. Do not show agent-only STP work as if human-assigned.
- **VD-37 P0 — Unified search:** case, source email/message, vendor, PO, invoice, IMEI, debit reference, country, owner, status, task and execution ID; case and task links resolve to one canonical record.
- **VD-38 P0 — Exception command center:** open/aging/at-risk exceptions, human owner, reason, escalation clock, supporting evidence, intervention and disposition; reflect both agent and human failures.
- **VD-39 P0 — Process digital twin:** live projection from journal showing case journey, active/finished/blocked tasks, agent/human lanes, transitions, parallel branches, queue waits vs handling, STP/HITL, SLA and bottlenecks. Drill down process → case → task → decision → evidence. No decorative static-only twin.
- **VD-40 P0 — Supervisor/admin history:** inspect both STP and human cases end-to-end, including all model calls, decisions, evidence, handoffs, interventions, corrections and output provenance; distinguish source events from inferred recommendations.
- **VD-41 P0 — Operational dashboards:** queue/sub-queue health by region/vendor, throughput, arrivals, backlog, aging, waiting vs working, STP, first-pass accuracy, exception reasons, handling time, rework and human/agent utilization; metrics derived from the same event and task data.
- **VD-42 P0 — Output registry:** versioned debit/claim, dispute response and AP-ready export with status, source links, creator (agent/human), control results and download. AP remains a consumer; no AP reconciliation/clearing in MVP.
- **VD-43 P1 — Templates and reports:** reusable channel/extraction/output templates, scheduled or on-demand day-end, agent performance, queue and exception reports. Initial MVP may expose minimal read-only templates and manual export.

### 25.4 Demonstration acceptance and boundaries
- **VD-44 P0 — End-to-end scenarios:** (A) vendor-confirmed direct debit STP; (B) shortage discrepancy; (C) IMEI dispute → HITL → agent resume; (D) vendor rejection → evidence request/resubmission; (E) partial acceptance; (F) vendor-country rule variation; (G) duplicate/missing evidence HOLD; (H) multi-email same-case correlation; (I) agent failure → retry/escalation; (J) supervisor trace and AP output. For every scenario assert journal, ownership, task states, case projection, twin, queue, exception, KPI and outputs remain mutually consistent.
- **VD-45 P0 — Failure and negative tests:** malformed Excel/JSON, duplicate email, ambiguous case correlation, conflicting rules, unsupported AI recommendation, schema-invalid LLM response, provider timeout, unauthorized approval, lost handoff, repeated retry, stale rule version, replay after partial completion, partial-value reconciliation and simulated vendor acceptance without evidence must fail safely and remain inspectable.
- **VD-46 P0 — UI presentation boundary:** remove discovery/validation caveats from demo-facing HTML without removing internal governance metadata. Preserve truthful indicators for demo/sample data and simulated external actions. Reuse useful Malkom interaction concepts, but redesign information hierarchy and visual identity; do not copy the product UI.
- **VD-47 P0 — Coverage and evidence gate:** maintain PRD → code → test → observed result crosswalk for VD-24 through VD-46. Mark every requirement IMPLEMENTED, PARTIAL, NOT IMPLEMENTED or DEFERRED based on actual code and executed evidence; never equate PRD documentation with implementation. Perform a post-commit fetch/readback of the exact file and assert each ID is present once.

**Priority rule:** Complete engine, contracts, execution tests and persistence truthfulness before UI redesign. Email OAuth is deferred until configured; generic email channel contract remains required. Multi-user enterprise auth, production ERP/AP posting and real settlement remain outside MVP.


## 26. Continuous vendor correspondence — owner clarification 2026-11-20
**No fixed email-count cap:** The five incoming emails planned for the demonstration constitute an acceptance scenario only. The product shall support continuing inbound messages for the lifetime of a case, across arbitrarily many threads and vendor follow-ups. No hard upper bound of five, 100 or any other total message count may be introduced at the product/case/workspace level. Each request and retrieval page may have bounded size for safety and performance, with iterative ingestion and cursor pagination; actual storage/retention capacity remains subject to infrastructure.

- **VD-48 P0 — Unlimited-lifetime incremental message intake:** Process each new email independently without resubmitting the historical message set. Accept consecutive batches across time; preserve case ID, source/channel identifier, message-id, content hash, timestamp, thread-id, business references and links to other correspondence. Log duplicate delivery without duplicating work or claims.
- **VD-49 P0 — Persistent indexed case memory:** Index strong business references across *all* prior messages and cases. Maintain one canonical case record with versioned message/task/event history, indexed retrieval, cursor paging and safe concurrency; support reopenings. Same subject alone does not prove case identity. Ambiguous matches require a human task; approval alone cannot fabricate evidence or merge cases.
- **VD-50 P0 — Unified durable execution ledger:** Keep email intake, agent/human task execution, case-stage changes and financial-output **preparation** under the same canonical case ID and chronological event history; ensure transactional idempotency, recovery, traceability, owner/audit metadata and per-workspace isolation. No ERP/AP posting or real financial settlement.
- **VD-51 P0 — Scalability and lifecycle proof:** Verify beyond the five-email sample (including >1,500 unique messages, cross-thread reference reuse, 240 messages across incremental requests, duplicate retries, conflict escalation, pagination, concurrency and restart). Confirm true PostgreSQL persistence only against an isolated provisioned database; local memory and fake SQL tests do not establish production persistence.

**Required distinction:** The database adapter and migration can be code-complete before the external PostgreSQL service is provisioned, but the acceptance state remains **PARTIAL** until real database readback and browser-to-API-to-ledger-to-task integration are exercised. The five-email example is not the volume maximum.


## 27. FROZEN UX/ROLE REQUIREMENTS BASELINE — owner decision 2026-11-21 (design only; no implementation claim)
**Status:** REQUIREMENTS FROZEN FOR DESIGN; implementation/UAT NOT STARTED under this amendment. This addendum is additive to VD-01–VD-51, §§14–26, historical process-first UI, and the screenshot-backed 2026-11-20 UI audit. It does not alter existing PRD status counts, release gates or live behavior. Any subsequent deviation requires explicit owner decision and PRD change log. **No UI deployment is authorized by this requirement freeze.**

### 27.1 Product and scope
- Position as a reusable Vendor Debit Agentic Execution Platform with a representative Ingram configuration, not an Ingram-built bespoke tool. Preserve the two connected work towers: **Vendor Debit Operations** and **Vendor Dispute & Resolution**, one canonical case ID, parallel/conditional tasks and repeated disputes. AP reconciliation and financial settlement remain out of scope; AP is an output consumer.
- MVP financial safety overlay (owner direction, superseding any earlier synthetic STP route that directly issues/posts): **no financial action is executed without human review/authorization.** Deterministic agents may perform straight-through processing of **nonfinancial** validation, matching, calculation, documentation and preparation; they may prepare debit/posting proposals but cannot commit/issue/post financial effects. All financial posting/issuance paths are MOCK only, governed by server-side authorization and audit. Architect policies as versioned/configurable for future relaxation, but default and enforce mandatory human review in the MVP. A vendor-confirmed debit may be STP through preparation, then awaits posting authorization. Distinguish action authorization, submitted-to-adapter, confirmed-mock-posted, failed and unposted. Human posting control does not imply AP settlement.
- Email is fully case-centric, Salesforce-style: inbound and outbound threads, AI-generated draft, human edits/approval, final sent artifact, attachments and replies live on the same case; autonomously sent messages (only when later explicitly authorized) must display sender/agent, policy and final payload. MVP outgoing mail remains approval-gated. Preserve unlimited-lifetime incremental messages, cross-thread correlation, pagination, duplicate suppression, ambiguous-match HITL, persistent case memory and reopen, VD-26 and VD-48–VD-51.

### 27.2 Four primary human roles and navigation
Use **one product shell, one common global search, shared case canonical store**, permission-gated actions and a different landing page / navigation grouping for each role. A person may hold multiple roles; active permission context must be explicit. Do not create four disconnected applications. This role model consolidates earlier analyst, debit processor, dispute investigator, country/vendor queue owner, supervisor/approver, operations manager and administrator personas; preserve specialty/country/vendor ownership and segregation of duties.
1. **Human Agent** — default **My Work** with assigned/due/blocked cases and tasks; claim/release, inspect full case, verify source and AI evidence, correct/request evidence, correspond with vendor, investigate disputes, approve eligible review tasks and authorize mock financial posting only when granted. Case Workspace is the primary transaction work surface; include follow-ups and personal activity.
2. **Supervisor** — default **Operations Control/Pulse** with region/vendor queues, SLA and quality, handoff quality, STP sampling, queue aging, unassigned/overdue tasks, exception taxonomy, failed/repeated agent tasks, work-in-progress and assignment overrides. May inspect any authorized case and the process twin, rebalance assignments, approve escalations subject to policy and route technical defects to Admin; cannot silently change technical prompts/models.
3. **Manager** — default **Performance Overview** with SLA, backlog, throughput, accuracy, STP/HITL, cost/effort, human performance, region/team/vendor breakdown and trend, plus the **Productivity & Value Lab** (weighted 52% productivity sensitivity ≠ 34.2% hours-reduction equivalence, AP excluded). Drill down into team and case outcomes without routine financial override authority.
4. **Admin** — default **Platform/Execution Health** to diagnose model/provider failures, handoff/retry/dead-letter, conformance drift and rule/version issues; controls agent contracts, model/fallback, prompt versions, controlled test/compare/publish/rollback, vendor/country/claim/agreement rules, routing, permissions and system configuration. Must see operational process health for technical corrections but is not the default daily case processor. Enforce separation of admin configuration and financial authorization.

Suggested navigation groups: Human Agent [My Work, Case Workspace, Follow-ups, My Activity]; Supervisor [Operations Pulse, Team Queues, Exceptions & Quality, Digital Twin, Case Explorer]; Manager [Performance Overview, Process Health, Teams, Digital Twin, Productivity & Value Lab, Case Explorer]; Admin [Platform Health, Agent Execution & Quality, Workflow/Rules, Models/Prompts, Configuration/Access, Audit]. Contextual functions may be tabs rather than top-level navigation; role-based discoverability matters more than exact wording. Do not remove direct access to case audit, source documents, posting, communication and outputs by over-simplifying the rail.

### 27.3 Case Execution Workspace — mandatory behavior
- **Five-question human UAT gate for EVERY escalated and representative direct/straight-through case**: (Q1) Why did this case reach me? (Q2) What did AI already complete? (Q3) What evidence supports its findings? (Q4) What exact action is required of me? (Q5) What will happen after my action? Testers must answer all five using the visible UI within 30 seconds of opening the case, without technical assistance, other tools or raw JSON; record each answer, time, PASS/FAIL, confusion and screenshot; a failed question fails UX acceptance. Also confirm correct actions and outcomes after the decision. Measure on both desktop and narrower layouts and with each operational role's permitted view.
- Show current status, origin/channel, vendor, country, currency, debit/claim/reference, financial position (claim/accepted/disputed/open), owner/queue, SLA/due time, blocker and next permitted action above the fold. Prioritize an **AI-to-human handoff summary** carrying trigger/reason, completed checks, source citations, uncertainty, proposed outcome, risk, specific decision and expected downstream handoff. Human can approve/correct/request evidence/reassign/return to agent/reject/escalate where policy permits; record reason and resume agent from actual checkpoint, not restart/recompute completed work.
- Two-level density: default readable guided-action mode; expand to investigation mode with prioritized queue, side-by-side source-vs-ERP/PO/GRN/IMEI comparison and evidence highlights, and a **distinction between verified facts, agent inference, recommendations and low-level technical trace**. Preserve original source values after human revisions and link before/after record/version.
- Case-context tabs / panels retain Overview, Documents & Evidence, Execution/Inspector, Disputes, Decisions/HITL, **Communications**, **Posting & Outputs**, Audit/Replay. One case can have multiple related human/agent tasks, parallel branches, repeated disputes, partial outcomes, reopen and missing evidence. Show the action and resumed stage without redirecting users between disconnected page shells.
- Posting verification panel shows exact mock posting payload and destination, vendor/legal entity, accounting reference, amount/currency, derived money reconciliation, source links, duplicate check, approval/control results and version. Require human review + explicit confirmation, validated server-side; invalidation on material revision, role separation, idempotency and durable authorized/attempted/confirmed/failed audit statuses. **No real ERP/AP/payment integration in MVP**; adapter is MOCK only. User interface may say 'Confirm & Post (Mock)' but must not imply settlement.
- Communications hub supports vendor-email original/draft/final/approved/sent/replied views, attachments, compose/edit/reply within case, agent-vs-human attribution, chronological and threaded navigation, message correlation and immutable action history. Explicitly distinguish draft, pending approval, approved, sending, sent and failed; no claim of send until provider confirmation.

### 27.4 Preserved features at risk of disappearing in new navigation
- **Two operating towers** (debit and dispute), optional dispute lane and stage-aware conditional transitions; cross-workflow single case state.
- **Process Knowledge V4 reference**: preserve lifecycle, 55 A5 work definitions, exception/rule concepts and source provenance as accessible contextual SOP/knowledge reference, never confuse reference knowledge with executable task state or rebuild it unnecessarily.
- **Digital Twin + Inspector**: case replay (event, actor/tool, evidence, version, before/after, reviewer), process twin (task/agent/human lanes, active/blocked, queue vs handling time, STP/HITL, region/vendor filters, bottlenecks, loops, alternate branches), process→case→task→decision→evidence drilldown. Historical playback/aggregate time-travel only if backed by recorded timestamped events; no invented telemetry or animation.
- **Operational drill-down** from supervisor/manager KPI to affected case and evidence; agent-quality diagnostics must distinguish model error, bad source evidence, ambiguous rule and human discretionary edit; sample STP cases for accuracy, not just human exceptions.
- **Productivity & Value Lab** weighted APAC/EMEA, country/vendor/claim/stage case mix, baseline AHT, touches, manual residual work, reviews, rework, model costs, quality, 52% uplift target and its distinct hours reduction, AP labor excluded, assumptions vs observations distinguished.
- **Global unified search** for case, vendor, message/thread, PO, invoice, GRN, IMEI, debit memo, owner, task and agent execution ID; lookup returns canonical case, not duplicate screens.
- **Versioned output registry** for debit memo, dispute response, mock ERP action and AP-ready package (accepted/disputed/open values, provenance, last action, output status, JSON/download); AP handover != financial settlement.
- **Channel intake**: Excel, JSON, manual and Gmail/email through one normalized case schema; upload validation, original attachment provenance, dedupe, evidence holds and human ambiguous-correlation resolution.
- **Demo controls**: scripted and interactive S1–S5 and broader A–J scenarios, reset, replay, offline fallback, scenario/region/vendor variations and robust mock labels. Synthetic persona selector only where real named authentication is unavailable; never misrepresent demo RBAC as actual named security.
- **Reports/templates**: retain read-only or manually exported day-end, queue, exception and agent-quality outputs in MVP; scheduling and fuller authoring remain P1.
- **Visual system**: accessible light enterprise palette (#F8FAFC canvas, #FFFFFF cards, #E2E8F0 borders, #0F172A foreground), clear reserved status semantics (emerald STP/completed, amber human review/at-risk, crimson breach/error), Inter/Plus Jakarta Sans and monospace identifiers/money/confidence; compact high-information tables with clear labels and accessible contrast. Collapsible left rail, sticky searchable command bar, responsive navigation, keyboard focus states, loading/empty/error states, virtualized/paged histories and contextual split investigation view. Never use color alone for status or confuse mocked/synthetic vs observed/live data. Preserve screenshot-backed 390px no-overflow regression.

### 27.5 Agent governance and quality feedback
Preserve distinct specialist agent contracts, source-backed justifications, step-specific tools and authority, agent-to-agent task envelopes, handoff delivery, retries/idempotency, lost-handoff recovery, process conformance and audit. Admin sees quality trends by task/version and can perform Draft → Test → Compare → Publish → Monitor → Rollback with recorded reviewer/rationale. Human correction captures whether AI was incorrect, source was wrong, rule ambiguous or edit discretionary; supervisor reports failure and Admin resolves technical cause. Do not equate a confidence percentage with verified quality or permit confidence alone to bypass financial gates.

### 27.6 UAT and change control
- Role journeys: Human Agent complete an IMEI or dispute escalation through review, evidence revision, vendor mail and mock posting; Supervisor triage queue/SLA, inspect sampled STP and handoff failures, reassign/escalate; Manager interpret region/team outcome and weighted value; Admin diagnose agent drift, test and publish a prompt/model change, verify rollback. Confirm role boundaries and unauthorized operations rejected server-side.
- Cross-feature event consistency: action updates case, worklist, agent task, financial state, email thread, twin, supervisor dashboard, output and audit from the same ledger. Check reloading, concurrent correction, duplicate submit, partial acceptance, reopen, timeouts, model failures, unsent emails and old-version approvals. Verify all 10 A–J scenarios and five-question UAT, without falsely claiming live integration or 200-user certification.
- Freeze covers REQUIREMENTS only. Do not mark code tests, visual acceptance, live Gmail, live LLM, 200-user concurrency or financial integration PASSED merely from this amendment. The existing 51-item register remains unchanged and must be extended with explicit UX acceptance coverage only when implementation/testing starts.


## 28. FROZEN NAVIGATION CLARIFICATION — two distinct operations workspaces + canonical Case 360° (owner direction 2026-11-21)
**Decision:** APPROVED REQUIREMENT REFINEMENT of §27, not a new fifth human role and not implementation evidence. Sections 4, 14–27 and VD-01–VD-51 remain in force. This section controls the interpretation of ambiguous earlier language about a single generic Case Workspace. UI/code is not changed by this document.

### 28.1 Separate workflow navigation and tailored execution screens
- In the shared application shell, surface **Debit Operations** and **Dispute Resolution** as **separate, named, switchable navigation destinations** for authorized Human Agents and Supervisors. Managers may see their performance views and drill into either; Admin sees health and technical execution across both. Active workflow context (Debit / Dispute), worklist scope, current role and case ID remain visible when switching. Preserve shared global search and route-aware deep links. No separate disconnected apps.
- **Debit Operations workspace**: case intake/trigger, PO–invoice–GRN/return/IMEI, eligibility and vendor-country agreement rules, evidence and duplicate checks, debit calculation and line-level variance, draft/debit memo version, financial review, explicit HUMAN AUTHORIZATION, MOCK posting adapter result, submission/response tracking and AP-output readiness. Provide queue filters and tasks designed for debit processors, not an indiscriminate universal set of action buttons.
- **Dispute Resolution workspace**: incoming vendor objection/reason, claimed vs disputed vs accepted amounts and line-level variance, original/debit/revised versions, vendor threads and attachments, source vs vendor evidence, IMEI/serial/SKU comparison, investigation agent findings, evidence request, negotiation/correction, resolution decision, resubmission, follow-up due date and repeated dispute cycle history. Provide purpose-built investigation and vendor communication actions. Do not duplicate financial authority.
- One case may have work in either or both workflows; resolution may send a specific task back to Debit Operations for recalculation/reauthorization, with stateful checkpoint resumption and no loss of prior agent work. Routing must be derived from the canonical event/task engine, not client-only tabs or separate databases. Avoid presenting a linear single-stage-only happy path.

### 28.2 Mandatory shared Case 360°
- **Case 360° is a distinct, highly discoverable shared destination and case-level view** reachable in one click from both workflow queues, global search, Digital Twin, Communications and manager/supervisor drill-down. It is NOT replaced by either execution workspace and is NOT an unrelated third case or duplicated record.
- Case 360° shows the complete start-to-current lifecycle and status of all debit + dispute tasks, agent/human/vendor actions, evidence and revisions, all communication threads, reviewer decisions, posting authorization and mock adapter result, AP handover, financial balance, holds/SLAs and reopen/partial outcomes. Display a visual event-backed lifecycle and chronological audit, with clear active/blocked/waiting/complete branch states; permit jumping to the exact actionable task in its correct workflow. Preserve immutable original document provenance and before/after versions.
- Case status is not collapsed to one misleading CLOSED flag; distinguish debit processing, dispute resolution, human authorization, simulated posting, operational close, AP-ready/handed-over and EXTERNAL/UNCONFIRMED settlement. Preserve line and currency reconciliation. Audit trail is shared across workflows.
- **Case 360 UAT gate**: for S1/S2/S3 and multi-message/return-to-debit scenarios, a tester can reconstruct trigger → agent checks → debit preparations/authorizations → vendor communications → dispute iterations → output and current outcome from Case 360 alone, and navigate back into the correct workflow without losing case context. Verify no duplicate case, omitted branch, invented event or stale stage after switching.
- **Five-question UAT §27.3 applies to both workflow-specific human handoffs**, measured at task open; it is not satisfied solely by a Case 360 page or a generic help text.

### 28.3 Navigation refinement by role (supersedes suggested rail in §27.2)
- **Human Agent:** My Work (combined prioritized assignments, with Debit / Dispute filters); Debit Operations; Dispute Resolution; Case 360°; My Follow-ups. Communications, Posting/Outputs, Evidence, Inspector and SOP context remain inside their case, avoiding application switching.
- **Supervisor:** Operations Pulse (combined and segmented tower metrics); Debit Operations; Dispute Resolution; Team Queues; Exceptions/Quality; Digital Twin; Case 360° / Case Explorer. Reassign/resolve workflow problems and sample both STP preparation and human-reviewed mock posting.
- **Manager:** Performance Overview; Debit vs Dispute process health and team performance; Digital Twin; Productivity & Value Lab; Case 360° drill-down. No unnecessary daily transaction actions.
- **Admin:** Platform/Execution Health (separately diagnose debit vs dispute flows); Agent Quality/Execution; Workflow/Rules; Models/Prompts; Configuration/Access and Audits; Case 360° read-only diagnosis. Financial authorization remains a separately permissioned operational control and never follows automatically from Admin status.
- Keep a compact rail with grouping/role defaults, not one item per technical feature. Navigation labels may change at design implementation, but the **two distinct workspaces and shared Case 360° are mandatory**.

### 28.4 Financial automation policy and conflict resolution
- Preserve upstream STP of intake, classification, matching, eligibility, deterministic calculation, draft preparation, routing and other **nonfinancial** activities. Each financial effect/claim issuance or mock ERP posting requires named authorized human review before the adapter executes, in this MVP. This explicit gate supersedes the older §§17,23–25 wording allowing routine debit auto-issuance, but only for execution of a financial action; vendor-confirmed STP preparation remains demonstrable. Never silently convert agent confidence or vendor acceptance into posting authority.
- Keep authorization, preparation, mock posting and AP handover distinct. Approval is bound to evidence revision, rule version, amount, destination and idempotency key; material change voids approval. Debit approval and dispute resolution approval have separate authority semantics. No actual payment, ERP posting, settlement or AP reconciliation.
- Demonstration and CI tests must include no-financial-action-without-human negative gate, unreviewed STP prepared-not-posted, post-dispute recalculation requiring fresh authorization, duplicate click idempotency and status propagation to Case 360, both towers, output registry, audit and supervisor monitoring.

### 28.5 Implementation/UAT discipline
- **Freeze extends to this clarification.** Do not erase or silently renumber the 51 canonical VD IDs or revise historical acceptance statuses. Map new workflow/Case 360 UAT into the next testing plan, including desktop and mobile, access controls and at least one cross-tower loop. Review existing workbench, communication, output, admin and twin code first; reuse wherever feasible. No wholesale rebuild, no application change in this documentation-only pass.


## 29. Operating architecture correction — v1.3 (2026-11-23, OWNER-ACCEPTED)

**Decision:** Case intake and case processing are separate product capabilities. The intake channel must never determine whether work is performed by an AI agent or a human processor. A manually created case is eligible for the same agentic processing as an emailed, Excel-uploaded, portal-originated or API/ERP-received case. There must be exactly **one case-processing lifecycle** and one durable case ID for each case, with separate Debit Operations and Dispute & Resolution work towers displaying the same state. This section supersedes conflicting earlier demo-specific shortcuts; pre-existing v1.2 evidence and scenarios are preserved, not retroactively certified.

### 29.1 Architecture and source separation (P0)

**A. Intake adapters (source-specific):** Manual creation; Gmail/email plus attachments; Excel/file import; vendor/client portal; EDI/API and ERP queue (portal/EDI/ERP may use interface stubs in MVP). Each adapter provides a bounded, traceable **IntakeSubmission** with origin, source message/file/document IDs, declared parties, extracted references, unverified candidates, provenance and idempotency keys. Parse and validate source format; redact/guard untrusted content; register or correlate to the canonical case. An adapter may propose data, not claim factual trade verification. Missing mandatory fields retain UNKNOWN. Never copy S1–S5 synthetic fixture documents, agreements, quantity, amount or approvals into a real case.

**B. Canonical registration:** Issue/resolve stable case ID; record original evidence pointers, case type candidate, assignment and effective controls, status, created/updated timestamps and source linkage. Duplicate delivery attaches to the existing case without a second financial claim. A related message appends to existing evidence; conflicting content produces review with original evidence preserved.

**C. One common processing engine (P0):** After registration, execute the same stage graph and rule contracts regardless of source, using case family, evidence, effective-dated vendor/country rule and policy. Stages: classification → evidence & trade validation → eligibility and amount determination → debit preparation → mandatory human financial-posting decision → simulated ERP posting after authorization → vendor interaction → dispute/resolution and reprocessing as required → AP-ready handoff → operational closure. Stage entries/exits must be source-neutral; each step stores actor (agent/human), inputs, evidence refs, outputs, confidence/unknown semantics, transition, version, audit and correlation ID. If evidence is incomplete, hold, never fabricate a completed stage.

**D. Agents are a resource, not a parallel processing workflow:** Agent planner/orchestrator selects eligible persona, model and tool for each task. Deterministic checks may run without an LLM; model use is recorded only after a provider response. Agent results are proposals/validated bounded actions per contract; no implicit financial authorization. A task may go from human back to agent multiple times. Human-created cases default to the same agent planner unless an explicit governed rule forbids a step.

**E. Human processing is a task lifecycle:** On insufficient evidence, low confidence, conflict, policy/authority issue or failed tool, create durable HumanWorkItem with case/task/step ID, queue/owner, blocker, reason, completed agent work, source refs, recommended actions, permitted decisions and required fields. A reviewer can inspect source email/file, correct extracted data, upload/link evidence, request vendor documents, reject/resolve/escalate or authorize as permitted. A decision writes immutable evidence, actor, rationale and updated fields; the engine revalidates, chooses the next eligible agent and resumes. Recording a generic review or closing a held case is **not** a substitute for resumption.

**F. Mandatory human posting gate:** Every case reaching a debit/financial posting step, regardless of intake or prior agent/human path, must create an authorized HUMAN posting work item. The posting action is always executed or explicitly authorized by a human processor; AI may prepare a posting packet but cannot self-authorize, skip the task, or mark posting complete. MVP has **MOCK ERP posting only**; record authorization, posting packet, idempotency key, mock result and audit. Cases legitimately cancelled/rejected/no-claim before this stage require no posting; they must not generate a fictitious posting. AP reconciliation and real financial settlement remain out of scope.

### 29.2 UI projections of one case state (P0)

- **Debit Operations:** case queue and case processing workbench, including current step, next action, evidence/agent progress, assigned human work, approval and controlled posting. A Gmail case is not merely a communication record.
- **Dispute Resolution:** same case ID/state with dispute-specific tasks, vendor response, evidence comparison, correction, resubmission and return to Debit Operations.
- **Agent Execution:** stage graph, agent/tool/model, status (scheduled/running/done/hold/failed), inputs/outputs, reason, confidence where defined, reviewer feedback and true provider/fallback provenance; deterministic classification must not appear as an LLM success.
- **Human Processor Workbench:** five-question handoff: why assigned, what agents already completed, evidence & gaps, exact permitted human decision, what happens next. Editable evidence fields and correction/decision controls; review/approve/return/escalate as a **recorded task**.
- **Case 360°:** immutable unified timeline, original correspondence and attachments, process steps, human/agent interactions, financial controls, versions, and open/closed history. Closing clears active queues but retains source and decisions.
- **Supervisor/Manager/Digital Twin:** real persisted work items, holds and stage transition counts, without blending demo counters with actual imported cases.

### 29.3 Canonical data and contracts (P0)

Minimum typed contracts: IntakeSubmission; CaseRecord; EvidenceItem (source/verification); CaseWorkstep; AgentTask/AgentRun; HumanWorkItem; Decision/Correction; FinancialPostingGate; ExecutionEvent; CaseHistory. All messages and tasks link to canonical case ID and tenant/workspace. Normalize source and execution metadata, not raw source into unsupported fields. Replay/idempotency controls per intake and per workstep. Persist and read back before UI claims a state. Never modify the historical verified evidence or deployed production cases to simulate completion.

### 29.4 Feature changes and priorities

| ID | Priority | Requirement | Acceptance |
|---|---|---|---|
| VD-25 | P0 | Channel-neutral case intake contract | Manual + email + Excel normalize and register to the same case schema and engine; portal/API/ERP adapters defined as stubs; no scenario fixture force-fit |
| VD-26 | P0 | Shared processing and agent orchestration | Same canonical stage graph and step planner for cases from distinct intake sources; stage/evidence holds explicit; existing scripted engine reused for reusable rules, not copied outcomes |
| VD-27 | P0 | Bidirectional agent↔human task lifecycle | Durable exception task includes five-question handoff, human correction/decision, readback, revalidation, agent resumption; supports multiple cycles and idempotency |
| VD-28 | P0 | Non-bypassable human financial posting | Human-controlled posting gate for every case reaching financial posting; mock ERP only; automated/stale/replayed authorization blocked |
| VD-29 | P0 | Common operational UI | Gmail, manual and Excel cases show same case workbench, agent view and human actions. Case 360, Supervisor, Digital Twin and both towers share status |
| VD-30 | P0 | Cross-channel evidence and QA | Persistent PostgreSQL tests + browser UAT across manual/email/Excel; negative controls for missing evidence, forbidden posting, duplicate messages, reopen, human resumption |
| VD-31 | P1 | Full portal/API/ERP intake | Implement actual external adapters, authentication and operational monitoring following MVP contracts |

### 29.5 Test and release gates

1. From each of manual, email and Excel submissions, the same typed case transitions must be reachable, with source-specific raw provenance retained and one case ID. Live customer integrations may remain mock; tests must label injected providers as such.
2. Agent-only steps may progress when source evidence and control requirements pass; on any required intervention, an assignable HumanWorkItem persists, and agent continuation is blocked. There must be **no parallel Gmail-only execution state machine**.
3. Human evidence correction or evidence submission must advance to revalidation and the next eligible agent; failed revalidation returns to a hold with cause and retained history, not a fabricated success/closure.
4. Every posting-eligible case must stop at the human financial posting gate; negative tests prove AI, missing role, stale decision and replay cannot post. An authorized human mock posting may resume downstream.
5. Case 360 and both towers present one timeline, original source and actual agent/model provenance; post-closure active count excludes closed, history remains queryable.
6. S1–S5 and prior verified regression tests remain green and tagged as demonstration-based; live authenticated Gmail/real model/real ERP results are never inferred from mocks.
7. **Current status (2026-11-23): DESIGN ACCEPTED, IMPLEMENTATION IN PROGRESS.** Existing Gmail intake + deterministic task snapshots, generic reviewer actions and synthetic stage engine do **not** yet satisfy VD-25–30; no overall release certification or live multi-agent STP should be claimed.

### 29.6 Incremental engineering order (gated)

- **I1 — contracts and shared engine preflight:** canonical input/source-neutral assessment; reuse existing intake validation, source rule resolution and task runtime; hold on unknown data; tests for manual/email/Excel equivalence and no synthetic fixture substitution.
- **I2 — persisted human work and resumption:** task ID, source evidence, assigned queue, corrections, revalidation and agent continuation in PostgreSQL, with end-to-end negative tests.
- **I3 — mandatory posting gate:** human authorization and mock-posting idempotency on unified cases, no AI bypass, regression of earlier demonstration posting controls.
- **I4 — unified workbench and agent inspector:** remove parallel Gmail handling; read from common execution projections; verify role views, original evidence, actions and transitions.
- **I5 — integrated final UAT:** real/disposable DB, S1–S5, three intake sources, repeated handoffs, negative controls, CI evidence manifest and deployed readback. Do not mark the release passed before these tests.

## 30. Case-processing workbench UX recovery and release gate (2026-11-23)

**Owner direction:** The most recently deployed screen is **not** the accepted visual baseline. Reuse the stronger earlier process-first case execution workspace (case queue, execution rail, decision-ready handoff, source evidence, agent audit) while retaining the newer v1.3 persisted source-neutral processing engine and financial authorization controls. This is an additive clarification to §§27–29, not an authorization to restore a parallel Gmail process or roll back backend behavior.

**Canonical workspace contract:** An operational case selected from Gmail, Excel, manual, or future supported intake must open **one case-processing workspace** with a persistent left work queue, current case and stage summary, visible process rail, source evidence, the five-question human handoff, permitted human actions, and a clear distinction between completed agent runs versus merely planned advisory tasks. Case 360° remains an independent full-history destination reachable from the current case. Preserve case selection across relevant workspace navigation; keep Debit-only cases out of Dispute Resolution until dispute-eligible.

**Queue and identity contract:** Cases pending human work must remain discoverable in the assigned/exceptions queue even when the ledger's top-level status is OPEN. A persisted case entered through any MVP intake channel must not disappear solely because seeded demonstration scenarios were loaded. Human role permissions and case assignment remain backend authority, not UI inference.

**Release evidence:** Browser tests must cover persisted-only mode and coexistence with demonstration cases, source/agent/human visibility, both Debit and Dispute routing, the finance posting hold, Case 360° navigation, desktop and narrow viewports, and screenshots of the complete restored processing screen. Reused component code and a green deterministic test suite are engineering evidence, not proof of live autonomous LLM processing or owner UX sign-off. Do not deploy a UI alteration before the tested build is reviewed; do not imply real vendor acknowledgement or financial settlement.

**Known open acceptance gates:** Autonomous provider-backed task execution and persisted model provenance, migration of older seeded paths to universal financial authorization, cross-persona UAT (including §27.3 five-question/30-second criterion), live authenticated mailbox UAT, and full external adapter integration remain separately tracked.

## 31. Owner-directed three-day lifecycle demonstration — 10 December 2026
This section governs the new demonstration where it conflicts with earlier scope or presentation policies. Existing evidence is retained without asserting completion of new work.

### 31.1 Immediate purpose and scope
Show ten provisional representative cases across Front Office program/discount loading, eligible sales and invoice validation, Back Office claims/debit-note generation, vendor submission/collection/dispute, credit notes, simulated AP posting/allocation/reconciliation/clearing and closure. Current organizational boundaries do not limit the demonstrated lifecycle. Refine scenario details with Capgemini operations input expected 11 December; stable capabilities proceed now.
Prior exclusion of AP reconciliation/clearing is amended for simulated demonstration execution only. No real financial posting, collection receipt or settlement is implied. A 52% target in old text is not a validated demo outcome or current acceptance threshold.

### 31.2 Workbench and source validation
Preserve the existing workbench design. Use one source-versus-work workspace with stage-specific FO, BO claim, collection/dispute and AP/reconciliation forms. Display source email and optional PDF/illustrative evidence in a viewer. No dedicated screen per scenario.
Validate sender/contact availability and authority for vendor/country/program scope; PM/GTM/internal requester may carry vendor approval. PDF receipt/hash is not authorization. Body holds primary case data. Each applicable field is AI-populated with source citation and separate confidence/business-check outcome. VALID green tick, REVIEW, FAIL, MISSING and grey NA must be distinguishable. Missing required facts are never NA. Correction revalidates dependent fields and calculations.

### 31.3 Real agents, simulation and human modes
AI actually performs interpretation/extraction, clarification, preparation and evidence-backed proposals. Deterministic tools calculate and enforce rules. Orchestration automatically invokes/records work; agent plans or deterministic classifications are not claimed as model runs.
Assisted mode supplies a completed form/calculations/evidence for human validation and submit. Touchless mode uses the same lifecycle and history with an explicit demo policy authorizing simulated ERP/debit/AP actions. This owner direction amends the prior universal human-only mock-posting requirement for configured demonstration cases; without that policy the gate remains. Real external financial integrations remain excluded.
Simulated system requests have explicit acknowledgement/readback and failures. Vendor acceptance, actual CN evidence, AP instruction, posting confirmation, clearing and closure are separate events.

### 31.4 Clarification and workflow
Missing/ambiguous data triggers an automatic targeted clarification to the designated authorized test source (vendor, PM or GTM), WAIT_INFORMATION, same-case reply correlation, re-extraction/revalidation and automatic resume. Preserve prior work/evidence and prevent duplicate requests on retry.
Basic automatic stage/exception queue/person routing with reason, current owner/action and persistent history is mandatory now. Expanded supervisor work management and agent operations views follow once lifecycle acceptance passes. Generic workflow design canvas is later and not required to demonstrate workflow execution.

### 31.5 Data, scenarios and release
Independent demo registers supply programs, authority, products/resellers, eligible sales/invoices, prior claims and financial balances. Approved100 units/sold75 means claim75 only after eligibility/netting checks, not claim100. Distinguish authorized funding from actual claim.
All ten scenarios have input/follow-up emails, applicable field/check contracts, expected calculations, routing/decisions and resolution continuations. Demo lifecycle completeness never forces false closure of unresolved residuals.
Canonical current delivery IDs LC-01–LC-37, scenarios LC-S01–10 and gates G-A–G-J are defined in the linked register/scenario/plan documents. Historical VD-01–51 retain their original evidence meanings.
Priority: P0 lifecycle and agent execution first; P1 supervisor/deeper agent UX/benefits/polished exports if P0 passes; P2 generic builder, enterprise rollout and real commercial benefits.

### 31.6 Owner clarification — 11 December 2026
For this demo, one designated PM/GTM sender emails the designated receiving Gmail inbox. All loading facts are supplied in the email body; a supporting PDF represents the vendor's program approval. Do not require separate vendor-origin mail, multiple source roles/channels, forwarding-chain validation or PDF field extraction. Missing required details or supporting evidence trigger a targeted clarification; low-confidence facts go to human review. Source reply resumes the same case.

Use six reusable workbench screens: Front Office, Back Office, Disputes, Collection, Reconciliation and AP Posting. The case/scenario determines applicable fields and actions on its workbench; do not create a separate processing UI per scenario. Retain LC-S01–LC-S10. Implement and accept gap corrections workbench by workbench in that order. Exact increment status is in WORKBENCH-FIX-REGISTER-20261211.md; navigation separation is not acceptance of unfinished downstream controls.

### 31.7 Front Office chat crosswalk — 11 December 2026
The operative FO experience is the owner's prepared-work review: green valid fields, explicit missing/failed/uncertain fields, grey NA, individual confirmation of uncertain fields and one final Submit. Do not require a separate blanket Validate-all action, manual initiation of routine clarification or routine source-to-load repair. System request classification/company/program revision are not additional universal mandatory mail inputs. Order reference, base/net/percentage and amendment inputs follow their actual applicability. RTV confirms prior return source context rather than creating a new promotional pricing agreement. Source/field checks, calculation, final decision and simulated receipt are inspectable in history.

Authority and implementation evidence: vendor-debit/FRONT-OFFICE-CHAT-CROSSWALK-20261211.md, FO-D01–12, cross-referenced by the main capability master rows. No further scenario family or workbench is added in this FO correction. Standalone prepared execution remains a valid agreed fallback; successful live agent/mail acceptance and owner visual acceptance are separate gates.


### 31.8 Back Office chat alignment — 11 December 2026

Use the existing shared Back Office screen, with FO program version, independent synthetic invoice lines, eligibility/cap checks, exact per-line and group amounts, prepared repairs and excluded duplicate evidence. Final Submit records the decision and creates individual simulated debit documents before routing to Collection. No blanket Validate step. See `vendor-debit/BACK-OFFICE-CHAT-CROSSWALK-20261211.md` for current scope and explicit remaining limits. Cross-case claim registration, nonzero return netting and live SAP/provider execution are not completed by this prepared-demo correction.


### 31.9 Remaining lifecycle correction — 11 December 2026

Use six shared workbenches and one case model. BO admission checks cross-case business keys and registered entitlement atomically; net sales retain returns/cancellations. Downstream records comprise individual debit documents, vendor credit sources, exact allocations, dispute/FO investigation and approved correction or contest/resubmission, bounded collection reminders, unmatched-credit investigation, exclusive RTV credit/replacement routes, AP instructions, finance-authorized posting acknowledgement and clearing. Human final Submit checks the prepared applicable records without blanket validation. See `vendor-debit/LIFECYCLE-CHAT-CROSSWALK-20261211.md` for field/control mapping and evidence. Real SAP/AP writes, actual vendor financial correspondence and unconfirmed global thresholds remain outside the synthetic demo.


### 31.10 Must-have amendment and ERP failure closure — 11 December 2026

Keep the existing shared FO workbench. Prepared LC-S04 supports incremental and replacement-cap intent; the additional quantity is NA for replacement. Stale versions and caps below consumed/reserved entitlement hold for a targeted source reply and resume the same case without rewriting earlier source context. Source/version and remaining eligible BO claim quantity are checked. A definite simulated ERP load rejection stays in FO with no load receipt or downstream debit. Explicit retry reuses only the unchanged payload/idempotency key; failure/retry history and one successful receipt persist across reload/restart and replay. Changed source or approval requires review. FX conversion remains additional depth, not an operation in the selected same-currency cases. The current master checklist is authoritative; the original planning checklist is archived. Live-service and owner-acceptance gates are not implementation checkboxes.
