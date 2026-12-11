Current must-have closure (11 December): selected amendments and simulated ERP rejection/retry implemented/tested; see vendor-debit/MUST-HAVE-CLOSURE-20261211.md and the current checked list in vendor-debit/CAPABILITY-REGISTER-20261210.md. Earlier checkpoints below are historical. Live Gmail consent and usable model quota remain external gates.

Current remaining-lifecycle correction: vendor-debit/LIFECYCLE-CHAT-CROSSWALK-20261211.md. Prepared Disputes/Collection/Reconciliation/AP records and controls implemented; current evidence and live limits supersede historical gaps below.

Back Office current crosswalk: vendor-debit/BACK-OFFICE-CHAT-CROSSWALK-20261211.md. Prepared claim lines, repair trace, grouped debit documents and single Submit implemented; cross-case duplicate/entitlement and live provider validation remain open.

# Current demo direction — Front Office chat crosswalk, 11 December 2026

Current authority: [master register](vendor-debit/CAPABILITY-REGISTER-20261210.md) and [FO-D01–12 crosswalk](vendor-debit/FRONT-OFFICE-CHAT-CROSSWALK-20261211.md). The older dated checkpoints below are history, not competing requirements.

- [x] Crosswalk finalized chat decisions against master main rows and actual FO build.
- [x] Correct the existing master rows, including the superseded multi-source authority requirement.
- [x] Restore one final FO Submit, with per-field low-confidence review rather than blanket validation.
- [x] Remove mandatory email burden for system company/revision/type; make SO/base/pricing fields conditional.
- [x] Prepared agents handle line repair and missing-data request before human review; record their work.
- [x] RTV confirms existing source context rather than loading a promotional agreement.
- [ ] Owner review of the corrected FO experience; live model/mailbox acceptance remains separate.

---

## Connected lifecycle checkpoint — 10 December 2026
- [x] Share lifecycle model between UI/server; add authenticated ledger persistence, action replay/version guards and finance controls.
- [x] Add typed provider extraction, scoped source checks, follow-up citations and an opt-in same-case Gmail adapter.
- [x] Add prepared clarification plus explicitly gated outbox send; no uncertain-send auto retry.
- [x] Restore actual Chromium verification: all30 journeys, mobile, supervisor, connected API/PostgreSQL reload.
- [x] Build/rehearsal and six original Chromium regression suites pass; 371 native passes /2 skips /0 failures with isolated SQL test.
- [x] Read-only deployed database probe passes; existing live provider probe accurately reports PROVIDER_HTTP_ERROR fallback.
- [ ] Successful hosted model inference and consented Gmail/outbound acceptance; contact/finance configuration still open.
- [ ] Complete provider-backed specialist orchestration, configurable timers and final owner/operations review.
Evidence: [connected lifecycle implementation](vendor-debit/CONNECTED-LIFECYCLE-20261210.md). Earlier limitations/counts below are dated checkpoints.

## Human / AI handoff self-audit — 10 December 2026
- [x] Compare official Salesforce Agentforce, Intercom Fin and Front patterns with current prototype.
- [x] Add reviewer brief, take-over/return controls, rejection/rework/resume and internal notes.
- [x] Add exception view/source locator; fix queue scope and acting-person attribution; improve supervisor triage.
- [x] Pass 21 local Node lifecycle/UI-harness tests and rebuild standalone HTML.
- [ ] Actual browser visual review and backend-connected acceptance remain open.
Evidence: [UI self-audit](vendor-debit/UI-SELF-AUDIT-20261210.md). Earlier test counts below describe their historical checkpoints.

## UI-first implementation checkpoint — 10 December 2026
The lifecycle front end and [demo-specific checklist](vendor-debit/DEMO-UI-CHECKLIST-20261210.md) are now added. [Standalone HTML](vendor-debit/demo/lifecycle-standalone.html) supports 30 fictional vendor cases across all ten scenarios, processor/supervisor queues, stage-specific evidence/forms, clarification/reply, assisted/touchless simulation, routing/history and outputs.
- [x] Build isolated complete front-end prototype using the existing visual language.
- [x] Generate offline single HTML from the same source modules.
- [x] Pass 15 Node lifecycle/UI-harness tests, including 30 case closures and negative financial gates.
- [ ] Actual browser visual/interactivity verification (local browser missing; download HTTP403).
- [ ] Owner review and operations refinements.
- [ ] Real Gmail/model/database integration and hosted release.
Predefined outputs remain marked simulated in execution details. This checkpoint does not promote the backend/live acceptance boxes below.

## Current delivery authority — 10 December 2026

The current expanded lifecycle is tracked in [vendor-debit/CAPABILITY-REGISTER-20261210.md](vendor-debit/CAPABILITY-REGISTER-20261210.md), [scenario contracts](vendor-debit/LIFECYCLE-SCENARIOS-20261210.md) and [three-day demo plan](vendor-debit/DEMO-PLAN-20261210.md).
These documents supersede older AP-excluded scope, PDF-as-authorization interpretation and human-only simulated posting policy for this demo. Historical test/deployment claims below remain dated evidence, not current new-scope completion.

# Current checklist — 10 December 2026
- [x] Read back owner discussion and map transcript-supported scenario families.
- [x] Inspect existing checklist, completion register, PRD, code trace and relevant core implementation.
- [x] Document revised scenario/field contracts, scope amendments, 37 capability rows and delivery priorities.
- [x] Prepare three-day lifecycle-first plan and explicit acceptance gates.
- [ ] LC-01–LC-29 P0 implementation and evidence (see capability register; all remain open).
- [ ] LC-30–LC-34 P1 after P0 acceptance; attempt within window if feasible.
- [ ] LC-35–LC-37 P2 longer-term platform/rollout/benefit validation.
- [ ] Incorporate 11 December operations input and rerun affected scenario checks.
- [ ] Finish ten complete scenario rehearsals and live Gmail/provider/hosted acceptance.
- [ ] Record exact release SHA, test evidence, remaining gaps and owner review.

Documentation being committed is not application implementation or deployment. All older checkpoints below are historical.

---


# RELEASE BLOCKER UPDATE — 2026-11-19 (supersedes pending merge line below)
- [x] Process-first Vendor Debit workspace and event-backed twin implemented and MERGED in PR #14 to main at c5f80373f36dd52e7a0f42dd2f7a7fa4507e925b.
- [x] GitHub Actions run #258 PASS: 163/163 native, 7/7 headless, 8/8 legacy Chromium and 10/10 new operator Chromium including mobile. Zero browser errors.
- [ ] PRODUCTION RELEASE BLOCKED_EXTERNAL: Vercel alias agenticexeclab.vercel.app still serves older commit 8d3e8fcb. Explicit deployment attempt failed HTTP 402 api-deployments-free-per-day (over 100 daily deployments, retryAfter 86400). New UI not yet live.
- [ ] After quota reset: deploy reviewed main to connected execution-demo-environment Vercel project, confirm READY and alias SHA, and test hosted root and /api/workbench.
- [ ] Live OpenRouter/provider, optional admin store, actual Ingram policy and owner visual acceptance remain separate gates.
- [x] Multi-user persistence/concurrency deferred; AP reconciliation excluded.
- Canonical evidence: vendor-debit/tests/EVIDENCE-WORKBENCH-20261119.md.

---

# CURRENT process-workspace checkpoint — 2026-11-19
- [x] Research service-provider case lifecycle UIs (ServiceNow/Pega) and buyer-side supplier debit/return evidence practices; document source-inferred vs Ingram-unverified details.
- [x] New process-first Execution Lab workspace with single case queue, contextual guided action, actual six-stage process flow, conditional dispute lane and synthetic supervisor personas; original HTML unchanged and preserved at original URL.
- [x] Stateless /api/workbench replays canonical deterministic case actions; no independent browser money state machine, no real vendor/API/ERP/AP actions, no multi-user persistence.
- [x] Cases S1-S5 plus pricing P1 and returns R1 available; structured synthetic JSON case import (not PDF/OCR).
- [x] Supervisor approval only for escalation, correction/real revision revalidation, simulated vendor response and AP-ready JSON export.
- [x] Case and process twin based on actual recorded event transitions, actor, source refs and before/after state; corrected evidence shown alongside preserved original.
- [x] Named multiagent personas, conditional read-only agent advice and synthetic weighted APAC/EMEA value lab.
- [x] Native workbench API and Chromium UI journey tests added to CI; legacy 8 Chromium journeys retained.
- [x] Full source QA run #258: **163 native / 7 headless / 18 Chromium** (including phone) passed; evidence artifact retained.
- [ ] Merge PR #14 and read back the production Vercel alias plus hosted API HTTP response.
- [ ] Owner experience review and actual Ingram policy threshold/source verification.
- [ ] Live OpenRouter with replacement key, authenticated/limited gateway and optional shared admin Redis — separate external config gate.
- [ ] PDF/OCR ingestion, real source systems and secure multi-user persistence — not in this visual demo phase.
- Research/design: vendor-debit/PROCESS-WORKSPACE-RESEARCH-AND-DESIGN-20261119.md. QA evidence: vendor-debit/tests/EVIDENCE-WORKBENCH-20261119.md.
**Do not mislabel Vercel build READY as functional HTTP UAT or site policy acceptance.**

---

# CURRENT backend functional-closure checkpoint — 2026-11-19
- [x] Reuse existing rule/evidence/assignment/case event engine; **no UI changes**.
- [x] Structured synthetic PO, invoice, receipt, return and IMEI intake with source references.
- [x] Shortage, positive price-variance, returns and IMEI debit triggers and safe HOLD conditions.
- [x] Straight-through mock debit, vendor response, dispute investigation, evidence correction/resubmission, threshold/IMEI/repeated-rejection HITL and AP-ready handover (no AP reconciliation).
- [x] Event-backed twin evidence for rule holds, corrections and reassignments; immutable snapshots and reviewer reason.
- [x] Four named operational agent personas, bounded read-only multiagent dispatch and persona manifest API.
- [x] Weighted APAC/EMEA productivity forecast distinguishing uplift from effort reduction.
- [x] Seven-scenario headless rehearsal added to CI beside native and existing eight Chromium browser tests.
- [ ] Wire new workflows to redesigned process-first MSP UI — **OWNER-DEFERRED**, not part of this build.
- [ ] Live OpenRouter / admin Redis integration — **external configuration and protected test required**; agenticexeclab.vercel.app's Vercel project had zero configured environment variables on inspection.
- [ ] Actual Ingram rule validation and final demo owner signoff.
- [ ] Multi-user persistence and load — **OWNER-DEFERRED**. ERP posting and AP reconciliation out of scope.
- Evidence: vendor-debit/tests/EVIDENCE-FUNCTIONAL-CLOSURE-20261119.md. Older QA sections are historical checkpoints, not the current status.

---

# CURRENT checkpoint — 2026-11-19 (supersedes dated historical QA pending entries below)
- [x] Native Node **113/113 PASS** at latest tested QA commit; Chromium S1–S5 **5/5 PASS** and Admin/AI/Cockpit/Twin/Evidence **3/3 PASS**; zero browser errors.
- [x] AI Model Administration: per-agent model/fallback runtime configuration, health/test UI, revisioned Redis API, mock authentication/atomic-publish tests.
- [x] Case 360 AI proposal/HITL dispositions, source evidence/IMEI matrix, country/vendor routing, operations cockpit, event-backed twin replay implemented and browser-tested with synthetic mocks.
- [x] Protected Vercel project deployed READY at `fc7a60d3` with Node 22 pin and production alias. **Build readiness only; authenticated functional smoke still pending.**
- [ ] Live Vercel HTTP acceptance behind deployment protection, Gemini/OpenRouter model handshake and persisted Redis model override.
- [ ] Named identity/roles, operational persistence, rate-limit/spend policies, case audit custody and 200-user safety.
- [ ] Remaining P0: structured intake, return/pricing triggers, richer resolution/HITL task management, weighted scenario productivity, full demo rehearsal and owner approval.
- Evidence: [Latest QA report](vendor-debit/tests/EVIDENCE-MVP-INCREMENT-20261119.md) · [run #159](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44542335510).
**Disposition:** Synthetic MVP increment verified by native and mocked Chromium; live-hosted model/persistence acceptance BLOCKED_PENDING_CONFIGURATION. Historical sections below reflect their original dates and are not the current gate status.

## VD-24 AI Model Administration — implementation checkpoint (2026-11-19)
- [x] Amend PRD with VD-24 P0, runtime model assignment, fallback, authorization and acceptance contract.
- [x] Implement `admin/models.html` and `api/model-admin.js` with admin bearer-token gate, shared Redis config and atomic version publish.
- [x] Wire `api/agents.js` to runtime primary/fallback model assignments and disabled-agent deterministic fallback.
- [x] Add native unit tests for authorization, revision conflict, model routing and outage.
- [x] Verify native suite and S1–S5 Chromium regression: latest run #159 PASS.
- [x] Add synthetic model-test button and privacy-safe model health/latency counters (mocked browser acceptance).
- [ ] Implement named admin authentication/roles before 200-user pilot; shared token is demo-only.
- [ ] Configure Vercel + provider keys + Upstash Redis and execute live auth/persistence/provider smoke test.
- [x] Integrate read-only AI proposals into Case 360/Dispute workbench and capture synthetic guidance dispositions.
**Status: BUILT / automated QA PASS; live hosted model/admin persistence not yet verified.**

## Next P0 increment — VD-13 assignment/routing (2026-11-19)
- [x] Add deterministic country/vendor routing with exact vendor precedence, country fallback and missing/conflicting assignment HOLD.
- [x] Add synthetic supervisor-only reassignment with reason, prior owner and history.
- [x] Show current owner, queue and routing provenance in integrated Case 360.
- [x] Add seven native routing tests.
- [x] Verify native CI + Chromium regression after routing increment (run #89 and consolidated run #159).
- [x] Browser asserts queue and supervised override; [ ] browser-specific conflicting-route HOLD remains open (native tests cover).
- [x] Owner, next-action, country/vendor/status/aging/exposure filters and synthetic due date projection; [ ] due-date filter / full task SLA validation remain open.
**Status:** VD-13 deterministic routing and operator UI regression PASS; broader conflict-browser and genuine identity acceptance still PARTIAL.

## Verified S1–S5 scripted QA — 2026-11-19
- [x] Native Node 22 suite **68/68 PASS**, no failures or skips.
- [x] Chromium **S1–S5 5/5 PASS**, no browser page errors.
- [x] Five screenshots and `results.json` uploaded: [run #76 artifact](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44518686652/artifacts/14526168375).
- [x] S4 missing-evidence blocker visibility defect fixed and regression passed.
- **VERIFIED scope:** scripted S1–S5 engine and browser journeys at tested commit `11e4358035a956d519d75de71f70bb01015a8a31`.
- **Still OPEN:** broader product acceptance, genuine authorization, real integrations, cross-browser/user UAT, persistence and production security.
- **Canonical evidence:** [EVIDENCE-S1-S5-20261119.md](vendor-debit/tests/EVIDENCE-S1-S5-20261119.md).

## Native execution evidence — 2026-11-19
- **PASS:** GitHub Actions run [#64](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44516900442) executed Node 22 `npm test`: **68 passed / 0 failed / 0 skipped**.
- **BLOCKED:** first Chromium run could not install Playwright on unsupported Ubuntu 26.04; browser scenarios did not execute and no screenshot artifact exists for run #64.
- **FIX:** pin runner to Ubuntu 24.04; browser retry [run #68](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44516991453), [PR #2](https://github.com/Darshan-ukey/execution-demo-environment/pull/2).
- **Status:** native Node gate PASS; browser gate remains pending until actual scenario results and screenshots are reviewed. S1–S5 full VERIFIED remains withheld.
- **Evidence authority:** [EVIDENCE-S1-S5-20261119.md](vendor-debit/tests/EVIDENCE-S1-S5-20261119.md).

## Executed QA checkpoint — 2026-11-19
- [x] Execute **38/38** retrieved JavaScript test definitions in isolated compatibility harness: 15 shared-event, 10 domain-rule and 13 S1–S5 orchestration tests; **0 failures**.
- [x] Publish reproducible test evidence and limitations: [EVIDENCE-S1-S5-20261119.md](vendor-debit/tests/EVIDENCE-S1-S5-20261119.md).
- [ ] Confirm native `npm test` on Node 22 / GitHub Actions and record run URL.
- [ ] Execute S1–S5 interactively in target browser and capture evidence.
- [ ] Mark VD rows VERIFIED only after native tests, UI and cross-feature gates PASS.
**Current disposition:** ENGINE HARNESS PASS; FULL QA PENDING. No false VERIFIED claims.

## Control closure checkpoint — revision-safe dispute cycles
- [x] Require corrected issued cases to pass domain-rule and evidence revalidation before vendor resubmission
- [x] Reopen HITL when a previously approved case changes evidence revision; require fresh supervisor rationale/approval
- [x] Preserve correction rationale, revision number, source patch and resubmission event metadata
- [x] Support two or more vendor rejection → correction → revalidation → review → resubmission cycles without creating a second debit
- [x] Synchronize embedded offline browser engine with source contracts and expose revalidation action
- [x] Add regression test definitions for missing revalidation, stale approval, repeated disputes and invalid agreement corrections
- [ ] Execute Node suite and capture CI evidence
- [ ] Execute interactive browser scenarios on target machine and record outcomes
- [ ] Validate tamper resistance, journal integrity and role enforcement for pilot (MVP-2)
**Code controls implemented; acceptance gates remain QA PENDING.**

## Interactive S1–S5 common-orchestrator checkpoint
- [x] Implement `vendor-debit/core/demo-orchestrator.js`: shared validation, issuance, reviewer authorization/rationale, evidence/agreement correction, vendor response cycles, AP packet, cockpit and productivity projections
- [x] Add `vendor-debit/tests/scenarios-e2e.test.js`: 10 Node tests defined across S1–S5, duplicate issuance, AP boundary, shared projections and productivity
- [x] Create `vendor-debit/demo/mvp1-integrated.html`: interactive Case 360° wired to shared orchestrator; correction and HITL actions; same events drive queue, inspector, exposure and productivity
- [x] Compile integrated inline browser JavaScript syntax successfully (syntax only)
- [ ] Confirm GitHub Actions Node tests PASS and attach run URL; no execution evidence yet
- [ ] Execute interactive browser S1–S5 with screenshots, record actual outcomes
- [ ] Harden workflow: correction/resubmission requires explicit evidence revalidation and review where appropriate; support repeat dispute cycles
- [ ] Implement durable append-only journal and secure named-user authorization for MVP-2
**Do not mark S1–S5 VERIFIED until tests run and browser observations are recorded.**

## S2 / S4 / S5 domain-rule checkpoint
- [x] Add `vendor-debit/core/domain-rules.js` effective-dated country/vendor/claim/agreement resolver; missing/conflicting/expired rules HOLD
- [x] Add IMEI field-level evidence comparison and missing-evidence outcome
- [x] Integrate domain resolver and IMEI findings into `vendor-debit/demo/mvp1.html` Case 360° and mock issuance gate
- [x] Define ten automated tests for S2, S4 and S5 domain controls
- [ ] Execute tests in CI and capture successful run URL
- [ ] Browser-test S2 HITL, S4 rule variation and S5 missing-agreement HOLD; record evidence
- [ ] Add UI for synthetic rule switching, evidence correction and conflict recovery
- [ ] Extend dispute handling to complete cycles and vendor response source documents
**Status: BUILT / QA PENDING; no scenario is VERIFIED.**

## MVP-1 implementation checkpoint — event-backed workbench
- [x] Add `vendor-debit/demo/mvp1.html` using shared event model for synthetic Case 360°, queue, trace, vendor actions, balances, AP export and productivity preview
- [x] Seed S1–S5 reference cases and visible synthetic policy labels
- [x] Implement basic S1 shortage → vendor acceptance → AP action path (browser QA pending)
- [x] Implement basic S2 HITL, vendor rejection and correction/resubmission controls (IMEI evidence reconciliation pending)
- [x] Implement basic S3 partial acceptance/open balance and AP handover (browser QA pending)
- [x] Implement S5 missing-agreement block and duplicate-issuance guard (conflicting rules and safe recovery pending)
- [ ] Complete S4 effective-dated vendor-country-agreement rule resolution and queue assignment
- [ ] Complete S2 document-based IMEI investigation and multi-cycle dispute resolution
- [ ] Test standalone HTML in browser on target laptop, including S1–S5 and cross-feature consistency
- [ ] Verify Node tests and CI pass after event-engine changes
- [ ] Integrate or retire older `demo/index.html` only after regression; avoid maintaining two divergent engines
**Acceptance:** All listed build items remain BUILT/QA PENDING, not VERIFIED.

# MVP-1 Execution Checklist — frozen PRD v1.1
**Priority:** Ingram Wednesday synthetic demonstration. **Scope authority:** `PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md` at commit `a762fbc1`; do not alter frozen baseline. **Architecture:** `CONSOLIDATED-PRODUCT-ARCHITECTURE-v1.0.md`. **Coverage:** `PRD-CODE-TRACEABILITY.md`. **Tests:** `vendor-debit/tests/FEATURE-ACCEPTANCE.md`.

## Gate 0 — converge and reuse
- [x] Verify frozen PRD v1.1 source and exact commit
- [x] Publish consolidated platform/domain architecture
- [x] Map VD-01–VD-23, S1–S5, G0–G5 to existing code, gaps and tests
- [x] Update feature acceptance with VD-ID tests and completion criteria
- [ ] Owner formally approves architecture and MVP-1 demonstration scope

## Gate 1 — common engine and five mandatory journeys
- [x] Reuse existing deterministic `case-engine.js` and offline HTML; preserve tested controls
- [ ] Integrate shared case/event schema with UI and legacy rule engine; initial standalone module implemented (VD-14/15)
- [ ] S1: full mock shortage debit → vendor acceptance → AP handoff (VD-02–06/10)
- [ ] S2: vendor IMEI rejection → investigation → HITL → resubmit/open (VD-07–09)
- [ ] S3: partial acceptance, financial balance invariants, partial AP handover (VD-06/10/14)
- [ ] S4: vendor-country-agreement effective-date rules, precedence and routing (VD-11–13)
- [ ] S5: duplicate issuance and missing/conflicting agreement controls with recovery (VD-04/05/12/14)
- [ ] Automated positive/negative tests PASS for all S1–S5 with CI URL and commit

### Current implementation checkpoint
- [x] Add `vendor-debit/core/shared-case-events.js` with debit/vendor/human/AP/external settlement dimensions, mock issuance idempotency, vendor acceptance/partial outcome and event before/after
- [x] Add 11 automated test definitions for shared event backbone
- [ ] Run new and existing Node tests in CI; inspect pass/fail and attach run URL
- [ ] Connect event backbone to authoritative eligibility rules and current browser Case 360°; no duplicate independent state
- [ ] Extend event backbone for vendor rejection, dispute cycle, correction/resubmission, reviewer authorization and balance adjustments

## Gate 2 — MVP workspaces and visibility
- [ ] Operations cockpit with region/vendor/country/owner/status/value/aging filters and KPI drill-down (VD-01)
- [ ] Case 360° with documents, debit, vendor response, disputes, money and event history (VD-02/06/07/15)
- [ ] My Work / HITL persona queues, approvals, routing and resumption (VD-09/13/21)
- [ ] Event-derived case twin and aggregate synthetic process twin (VD-14/15)
- [ ] AP handover export with accepted/disputed/open and NOT_POSTED boundary (VD-10)
- [ ] Weighted productivity lab, case mix and 52% uplift target sensitivity (VD-16)
- [ ] Read-only synthetic rule configuration and provenance (VD-11/12)
- [ ] Offline reset/replay and optional bounded AI with safe fallback (VD-17/18)

## Gate 3 — verification and demo readiness
- [ ] Fix existing CI failure and inspect latest successful push run
- [ ] Execute browser acceptance on demo laptop for all five scenarios
- [ ] Execute X01–X10 shared-state, financial, authority, fallback and audit controls
- [ ] Rehearse deterministic offline demo; verify reset, trace export and no real ERP/AP action
- [ ] Record tester, browser/version, date, evidence, defects and remaining risks
- [ ] Validate site facts and record deltas without inventing Ingram policies
- [ ] Owner demonstration sign-off

## MVP-2 / P1 — explicitly deferred
- [ ] Real named-user authentication, centrally persisted cases, concurrent-user safety and secure uploads
- [ ] VD-19 vendor analytics, VD-20 governed rule editor, VD-22 multi-model routing, VD-23 adapters
- [ ] Atlas compatibility and certification integration in independent workstream

**Status rule:** A checked implementation task is not equivalent to a VERIFIED feature. Only evidence-backed acceptance can close a VD row. Preserve historical checkpoints below.

---

## Build checkpoint — v0.8 (committed; CI result not yet verified)
- [x] Implement replay verification for browser-persisted workflow state
- [x] Reject forged DRAFTED, approved, altered amount and invalid sequence states
- [x] Verify restored case evidence and identifier state match current saved inputs
- [x] Add six integrity regression tests
- [x] Compile inline browser JavaScript with syntax checker during development
- [ ] Obtain passing GitHub Actions run for latest commit and record run URL
- [ ] Run interactive browser tests including reload, forged storage, HITL and AP packet
- [ ] Replace local storage with authenticated multi-user backend before real deployment

## CI failure investigation — 2026-11-19
- [x] Read failed GitHub Actions run 44505121805 and job logs
- [x] Root cause: 1/23 tests failed in old commit 2eb10d8 because zero-value identifier mismatch expected HUMAN_REVIEW, while corrected control returned HOLD
- [x] Verify current test source has updated expectation and separate quantified-mismatch HUMAN_REVIEW test (commit a60dcd5)
- [x] Add browser JavaScript syntax compilation to CI and update Node runtime to 22
- [ ] Inspect new push-triggered CI run and confirm tests + browser syntax check PASS
- [ ] Execute interactive browser acceptance scenarios (not covered by Node CI)
- [ ] Do not declare release VERIFIED until all required gates pass

# Action Checklist
## Baseline
- [x] Owner confirmed: no Vendor Debit agentic prototype has been built; planning only
- [x] Define initial executable demo scope in PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md (requirements only; no runtime built)

## Build checkpoint 2026-11-19 — v0.7 (implementation only)
- [x] Persist synthetic case-engine records and decisions in browser-local storage
- [x] Restore pending review, blocked, drafted and rejected case states on reload
- [x] Add evidence-reference metadata editing (not file parsing)
- [x] Add export of AP draft packet, gated on DRAFTED state, with NOT_POSTED marker
- [x] Make explicit Reset Case clear persisted workflow record
- [ ] Execute browser reload/recovery and AP packet export tests
- [ ] Add mock document upload/parsing (current implementation is metadata only)
- [ ] Implement durable server storage and multi-user access controls (local storage is per browser)
- [ ] Verify GitHub Actions automated tests; capture pass/fail evidence

## Build checkpoint 2026-11-19 — v0.6 (code committed; QA pending)
- [x] Add browser-local persistence for synthetic evidence, identifier state and region thresholds
- [x] Add restore-defaults control for repeatable site demos
- [x] Fix zero-value identifier dispute: HOLD rather than draft debit after approval
- [x] Align API zero-debit control with core engine and add regression scenario
- [ ] Execute automated test suite and browser regression tests; record evidence
- [ ] Persist workflow states and audit traces across reloads (currently settings only)
- [ ] Implement mock document ingestion and richer case queue management
- [ ] Consolidate duplicate local fallback logic with authoritative case engine

## Build checkpoint 2026-11-19 — v0.5 (committed; acceptance pending)
- [x] Wire reusable case engine into the offline HTML workflow
- [x] Add synthetic evidence register with toggles for PO, invoice and goods receipt
- [x] Route HITL approve/reject through protected case state transitions
- [x] Include engine record, evidence and rule evaluation in trace export
- [ ] Browser-test integrated engine for normal, mismatch, threshold and missing-evidence cases
- [ ] Reconcile offline and server-side rule semantics into a single authoritative policy
- [ ] Persist independent cases and document evidence across refreshes (safe local demo storage)
- [ ] Verify automated test suite results and record run links

## Build checkpoint 2026-11-19 — v0.4 (committed; test results pending)
- [x] Create reusable pure-JavaScript case state machine independent of any LLM
- [x] Add evidence completeness checks and draft-only AP handoff contract
- [x] Add deterministic no-debit, negative-variance, identifier and threshold controls
- [x] Add state transition protections against approval bypass and repeated drafting
- [x] Add 14 case-engine automated test definitions
- [x] Add GitHub Actions CI workflow to execute Node tests on pushes/PRs
- [x] Add versioned synthetic reference-policy file
- [ ] Confirm GitHub Actions run passes; attach run evidence before marking tests verified
- [x] Connect core state engine to browser UI (v0.5; browser acceptance pending)
- [ ] Add synthetic document upload/parsing and evidence UI
- [ ] Add durable case storage, concurrent-user handling and access control for 200-user target
- [ ] Implement vendor-specific rule overrides, approval authorities and version audit
- [ ] Execute end-to-end browser acceptance and regression suite
- [ ] Complete API authentication, rate limiting, CORS and security verification

## Build checkpoint 2026-11-19 — v0.3 (code committed, QA not executed)
- [x] Implement server-side bounded investigation endpoint with optional OpenRouter model
- [x] Validate API inputs and preserve deterministic control authority over model output
- [x] Provide deterministic fallback on missing credentials, provider error or invalid model JSON
- [x] Connect browser investigation panel to API with local offline fallback
- [x] Add automated API test definitions and feature-level acceptance matrix
- [ ] Execute node automated tests and attach results
- [ ] Execute browser scenarios and attach evidence
- [ ] Validate model-connected behavior with authorized API credentials
- [ ] Add server-side authentication, rate limits and production-safe CORS before any public deployment

## Build checkpoint 2026-11-19 — v0.2 (committed; browser QA pending)
- [x] Add editable regional approval thresholds and identifier evidence to workbench
- [x] Add structured validation findings and hard-stop for unsupported debit basis
- [x] Include policy and findings in exported trace
- [x] Add 12-case browser acceptance test plan (tests not executed)
- [ ] Execute browser test plan and record observed results
- [x] Add optional LLM investigation call behind server-side proxy (requires deployment and authorized credentials for real-model verification)

## Build checkpoint 2026-11-19 — v0.1 (implemented, not yet browser-tested)
- [x] Create standalone Vendor Debit HTML demo with synthetic case queue and case detail
- [x] Implement deterministic simulated multi-role workflow (intake, evidence, rules, investigation, control, handoff)
- [x] Add HITL approve/reject on mismatch or threshold scenario
- [x] Add audit trace and downloadable JSON evidence
- [x] Add three synthetic cases (shortage, identifier mismatch, high-value shortage)
- [x] Keep all operations mocked; no API keys or enterprise writes
- [ ] Run interactive browser acceptance tests and fix defects
- [ ] Replace reference assumptions with Ingram-confirmed rules after site validation
- [ ] Build actual configurable agentic LLM runtime (not present in v0.1)

## Immediate — before Ingram
- [x] Create separate private GitHub repository
- [x] Preserve scope, decisions, roadmap and boundaries in versioned notes
- [ ] Review prior Vendor Debit discussion and any available reference learning-studio HTML; do not assume an agentic prototype or V4 exists
- [ ] Extract reusable process, rules, variations, exceptions, controls and site questions without inventing details
- [ ] Confirm Ingram site/demo date and available machine/network constraints
- [x] Specify five contrasting synthetic scenarios in PRD (not implemented/tested)
- [ ] Implement and test the five scenarios on a common workflow engine
- [ ] Create process understanding, execution-ready knowledge and site-validation packs
- [ ] Validate APAC/EMEA headcount, vendor/country assignment, EMEA dispute count versus rate and rule precedence
- [ ] Validate AP-ready handover fields and exclude AP reconciliation/settlement execution
- [ ] Configure regional/vendor agreement rule matrix and routing/ownership precedence
- [ ] Build separate Vendor Debit Operations and Dispute/Resolution work towers with shared case record
- [ ] Implement partial acceptance, open balance, operational closure versus financial settlement distinction
- [ ] Build weighted Vendor Debit-only productivity model against 52% target (exclude AP labor)
- [ ] Identify reference vs site-confirmed facts; maintain assumption register
- [ ] Decide model access (OpenRouter or existing permitted alternative), cost ceiling and fallback
- [ ] Implement lightweight runtime, deterministic rule evaluation and mocked tools
- [ ] Implement agent roles, human approval UI, trace and evidence ledger
- [x] Implement three synthetic case records (document attachments and actual document parsing pending)
- [ ] Build demo UI and narrative focused on automation potential, not framework mechanics
- [ ] Add unit tests, negative paths, offline fallback and repeatable scripted run
- [ ] Perform dry run; record evidence and unresolved gaps
- [ ] Update notes/checkpoints after each milestone

## Later — Atlas tool-compatibility
- [ ] Define neutral, versioned execution-readiness package
- [ ] Build mapping validators for agentic AI, desktop RPA, BPM, digital twin and human work management
- [ ] Define readiness levels, evidence requirements and certification expiry/versioning
- [ ] Test tool-mappable and simulation-validated status with independent harness
- [ ] Reuse Wave 3 contracts and completed asset reconciliation
- [ ] Select five distinct connected LTL processes from canonical universe
- [ ] Validate LTL/Ocean knowledge package compatibility
- [ ] Feed evidence into Atlas certification UI on separate Atlas development branch

## Operating discipline
Do not touch Atlas main. Do not store credentials in Git. Do not claim mock tests equal production execution. Keep checked items evidence-backed.


### Lifecycle specialist workflow — 10 December 2026
- [x] Add durable orchestrator and seven specialist responsibilities on the existing case ledger.
- [x] Reuse per-agent governed model configuration; shared-model draft setup.
- [x] Add JSON handoff trace, bounded retries, concurrent-call exclusion and stale-result protection.
- [x] Preserve human/finance controls and existing simulated financial adapters.
- [ ] Verify actual provider inference and scoped Gmail clarification (not yet demonstrated).
- [ ] Background scheduling and visual workflow editor (later scope).
Details: vendor-debit/MULTI-AGENT-WORKFLOW-20261210.md.

### Owner direction and first workbench correction — 11 December 2026
- [x] Retain LC-S01–LC-S10; use one shared screen per operational workbench.
- [x] Simplify intake to one PM/GTM sender, loading facts in email, supporting PDF.
- [x] Correct FO fields/applicability/source mapping, pricing and amendment guards.
- [x] Add actual source/prepared line comparison and simulated load receipt.
- [x] Test targeted clarification and same-case reply using injected providers + PostgreSQL.
- [x] Separate Disputes/Collection and Reconciliation/AP navigation/forms.
- [ ] Verify configured sending/receiving addresses and actual provider/mailbox rehearsal.
- [ ] Next: Back Office detailed gap fixes, then Disputes, Collection, Reconciliation and AP Posting.
See vendor-debit/WORKBENCH-FIX-REGISTER-20261211.md. Downstream screen separation does not close their detailed audit gaps.
