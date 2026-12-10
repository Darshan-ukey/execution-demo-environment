## Current delivery authority — 10 December 2026

The current expanded lifecycle is tracked in [vendor-debit/CAPABILITY-REGISTER-20261210.md](vendor-debit/CAPABILITY-REGISTER-20261210.md), [scenario contracts](vendor-debit/LIFECYCLE-SCENARIOS-20261210.md) and [three-day demo plan](vendor-debit/DEMO-PLAN-20261210.md).
These documents supersede older AP-excluded scope, PDF-as-authorization interpretation and human-only simulated posting policy for this demo. Historical test/deployment claims below remain dated evidence, not current new-scope completion.

# Current expanded lifecycle trace — 10 December 2026
| Authority | Delivery mapping | Current finding |
|---|---|---|
| PRD §31.1 | LC-01,09–13,18–23,28–29 | New full lifecycle; FO program and CN/AP models require implementation |
| PRD §31.2 | LC-02,04–08,16 | Preserve workbench; add field contract, contact authority and evidence viewer |
| PRD §31.3 | LC-14,17–18,26–27 | Existing agents/gates are foundations; new-scope live execution unverified |
| PRD §31.4 | LC-03,15–16,24–25,30–31 | Auto clarification/resume and routing required; deeper console P1 |
| PRD §31.5 | LC-01–37, LC-S01–10, G-A–G-J | New register is current planning/acceptance view; historical counts not promoted |

Known code gaps: Gmail common entry passes batch:null; PDF unsupported (full PDF parsing not needed); current trigger types do not implement promotional program calculations; workflow runtime has apExcluded:true; Gmail workstep role does not expose finance authorization; actual authority, sales eligibility and financial closure must be wired and verified.
New-scope engineering, hosted UAT and owner acceptance remain open. No runtime tests executed for this documentation change.

---

## PRD v1.3 — source-neutral execution and human/AI handoff trace (2026-11-23)

PRD authority: `PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md` §29. Intake source is not a case execution route. Work is implemented incrementally under [PR #25](https://github.com/Darshan-ukey/execution-demo-environment/pull/25). Existing v1.2 scenario evidence remains valid for its historical test scope, not automatically for the v1.3 human-financial control.

| PRD | Implemented code / evidence | Engineering status | Further acceptance |
|---|---|---|---|
| VD-25 channel-neutral intake | `vendor-debit/core/channel-neutral-case-processing.js` `register`; `vendor-debit/core/postgres-case-ledger.js` `startCaseProcessing`; `api/case-ledger.js` `CREATE_CASE`; `api/gmail-oauth.js` `workstep`; `vendor-debit/demo/workbench.js` structured manual, Gmail and Excel registration | Implemented on test branch | Live portal/EDI/ERP adapter only stubs; connected manual/Excel authorization and browser readback |
| VD-26 existing engine reuse | `vendor-debit/core/workflow-runtime.js` `start` with `humanPostingRequired`; `demo-orchestrator.js` shared `init/validate/issue/vendor/ap`; domain rules unchanged; `core/agent-workflow.js` planning reused | Partial — controlled path implemented | Legacy demonstration invocation remains auto-mock-issuing until migrated |
| VD-27 AI ↔ human worksteps | `channel-neutral-case-processing.js` `applyHuman` evidence correction, supervisor review, dispute correction, vendor response; `PostgresCaseLedger.advanceCaseProcessing`; shared task snapshots and events | Implemented on test branch | Full end-to-end live authenticated mailbox and actual LLM resumption remain unverified |
| VD-28 mandatory finance posting | `workflow-runtime.authorizeMockPosting`; status `POSTING_HUMAN_REQUIRED`; second independent finance credential in `api/case-ledger.js` | Controlled common-path mock posting implemented | Migrate all older seeded scenario routes; verify no bypass on every claim type |
| VD-29 common operation projections | `getCase` execution projection, `caseTwin` persisted tasks, updated workbench evidence fields, five-question handoff, agent planning versus actually executed steps, finance and vendor response controls | Partial — new UI built | Cross-persona real-browser QA and manual intake visual usability |
| VD-30 source-neutral QA | `tests/channel-neutral-case-processing.test.js`, `channel-neutral-postgres.test.js`, `common-case-api.test.js`, `browser-common-processing.cjs`; disposable PG17 CI | Running; exact latest CI pass must be read back | Unverified external Gmail/provider, complete repeated-dispute scenarios, financial no-bypass across old demos |
| VD-31 portal / EDI / ERP adapters | Contract enumerates sources but external production integrations intentionally omitted | Deferred P1 | Later governed integrations |

**Critical distinctions:** A source-derived classification is not a verified trade calculation. An agent planner item is not a completed AI run. Human attestation is not independent OEM verification. A human-authorized MOCK posting is not ERP posting or AP settlement. Do not mark VD-25–30 fully verified until CI and live release gates are met. Production data and historical QA evidence must remain unchanged during branch QA.

---

## Neon connection and release gate — 2026-11-20
- Neon ChatGPT plugin connection is confirmed **installed**, but its callable service operations have not been surfaced to this runtime. GitHub's separate integration does not supply the Neon CLI an authenticated session or runtime env secrets.
- Command attempted directly in execution container: `npm_config_fetch_retries=0 npm_config_fetch_timeout=8000 npm i -g neon@latest` → **FAIL** `getaddrinfo EAI_AGAIN registry.npmjs.org`. Fallback `npm_config_fetch_retries=0 npm_config_fetch_timeout=8000 npx neon@latest --version` → **FAIL** same DNS error. Browser sign-in did not open. Therefore `neon init -y --org-id org-jolly-hill-66037329 --project-id mute-term-50687766 --branch production --services postgres,auth,ai-gateway,object-storage,functions,realtime` and `neon deploy` were **NOT EXECUTED**.
- Vercel `execution-demo-environment` project environment readback: **zero configured environment variables** at the time of this check. Do not claim database migrations, Auth sessions, AI Gateway inference, private object storage, deployed Function or Realtime subscriptions work on a real Neon branch.
- Code commit `af96c90db4182749ce176f49dd4d97e05e5e0e89` verified in [GitHub Actions run 44688264044](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44688264044). **`npm run build` PASS**: `BUILD PASS: 38 server/client JS modules syntax checked, 3 HTML entries validated, Neon TypeScript config/function checked`.
- **`npm test` PASS: 207/207**, zero failures/skips; seven existing headless case rehearsals PASS, S1–S5/admin/process workbench/communications Chrome browser journeys PASS. New Neon adapter tests use injected fake transports/SQL; these do not prove live Neon services.
- **Open P0:** Connect an executable Neon management session or run the documented CLI setup from an authenticated, network-enabled environment; verify project region support, `neon config plan`, `neon deploy`, pulled env keys, Vercel server env injection, migration, and real write/readback, Auth sign-in/JWT, AI inference, storage round trip, function response and Realtime subscription. Service-by-service real E2E verification remains **BLOCKED/NOT VERIFIED**.
- No manual Vercel preview was initiated and no secret was written to the repository.

## Neon staging CI follow-up — 2026-11-20
- Commit `36ae448b7bfa6a5b9a9fca61d04f3b0b8c800eeb`, run [44688085214](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44688085214): **BUILD PASS** (`npm run build` including Neon TypeScript declaration and function), native tests **FAIL** one new security assertion. Exact cause: string match `includes("secret")` erroneously matched the output field name `secretServerOnly`, not a leaked secret. Browser checks skipped by workflow fail-fast. 
- Corrected test now asserts that the actual private realtime key value never appears in returned JSON. Pending full CI rerun on corrective commit. This is NOT a live Neon deployment or actual service verification.

## Neon integration attempt — 2026-11-20 (infrastructure provisioning blocked)
- Target from owner: Neon org `org-jolly-hill-66037329`, project `mute-term-50687766`, branch `production`, service set `postgres,auth,ai-gateway,object-storage,functions,realtime`.
- Direct CLI attempt: `npm i -g neon@latest` failed `EAI_AGAIN` / `getaddrinfo` resolving registry.npmjs.org. `npx neon@latest --version` fallback timed out. This execution container also could not resolve github.com. Therefore `neon init -y ...`, `neon deploy`, env pull and service provisioning were **NOT executed**; no browser sign-in occurred.
- Neon-specific plugin found but **not yet connected**. GitHub integration by itself does not grant this runtime access to Neon's organization or connection strings. No secrets were obtained, displayed or committed.
- Prepared `neon.ts` declaring Auth, AI Gateway, private object-storage bucket, Neon health function and Realtime, plus existing Postgres; added `neon/functions/health.ts`, backend-only Neon service adapters and secured readiness/AI/storage endpoints.
- Added `npm run build` to validate JS syntax, static HTML and Neon TypeScript configuration; added native contract tests with mocked drivers/transports for six service adapters. **Not equivalent to actual six-service end-to-end tests**. Live DB migration, Auth sign-in, AI inference, private bucket round-trip, function invocation, Realtime subscription and Vercel env injection remain blocked.
- `npm run build` and browser tests will be independently checked in GitHub Actions after this commit. Record exact run and test status in a follow-up evidence checkpoint; do not claim success before readback.
- No manual Vercel preview deployment or Neon deployment was issued. Existing GitHub `main` integration may automatically redeploy on commit.

## 2026-11-20 continuous correspondence QA — verified code scope
- **Run:** [GitHub Actions 44684557308](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44684557308), implementation commit `890a7dd34f54ae9cc24827774169735c11058c6e`. Result **PASS**.
- **Native:** 200/200 PASS, 0 fail, 0 skipped. Seven headless debit rehearsals PASS.
- **Browser:** S1–S5, admin/AI, workbench and communications/handoff on desktop/mobile PASS. Browser shared-ledger contract test processed the five-message scenario **plus a sixth email** using an injected in-memory repository, not a real PostgreSQL server.
- **Scale coverage:** 1,505 unique emails correlated incrementally; 240 separate messages through 12 API requests; no hard case/email lifetime cap. Per-request 20-message transport limit and 260 KB limit are not total-message quotas.
- **Real DB gate:** SQL migration, concurrent writers, server restart, physical PostgreSQL readback and storage-based multiuser behavior remain **UNVERIFIED**, since `DATABASE_URL` and `DEMO_OPERATOR_TOKEN` are not configured. The default web experience remains request-scoped until connected. Live Gmail remains deferred.
- **VD-48–VD-51:** PARTIAL, not VERIFIED, pending physical PostgreSQL and canonical debit-state integration. Detailed evidence: [EVIDENCE-UNBOUNDED-LEDGER-20261120.md](vendor-debit/tests/EVIDENCE-UNBOUNDED-LEDGER-20261120.md).

## Continuous correspondence and unified case ledger — 2026-11-20 (CI / DB validation pending)
- Owner clarification: **five emails is only the planned demonstration**, never a lifetime cap. Replaced legacy 100-message hard rejection with an incremental indexed correlation engine; multiple request-sized batches are supported without a lifetime message-count quota.
- Added: `unified-case-ledger.js` (memory-only test/local journal connecting email, case, human task and event); `postgres-case-ledger.js` (transactional, vendor/source locks, indexed reference matching, duplicate keys and paged case history); migration `db/001_unified_case_ledger.sql`; `api/case-ledger.js` (authenticated and disabled until a dedicated database is configured).
- Communications UI retains the request-scoped demo and offers **Connect shared ledger** if the server has a configured datastore and demo operator credential. **Do not confuse a five-email replay with a production mailbox ingestion limit.**
- New tests: >1,500 unique emails, 240 across 12 API requests, reference reuse from later emails, ambiguous correlation/HITL, duplicate delivery, pagination, authorization fail-closed and mock PostgreSQL transaction/rollback; actual isolated PostgreSQL integration remains **NOT VERIFIED**.
- No Gmail connector, production user RBAC, verified multi-worker concurrency, schema migration deployment or real financial posting. Per-request/body/page limits are not lifetime quotas.
- **Implementation state: PENDING CI**; after test run, record exact commit/test counts before marking the new requirements VERIFIED or PARTIAL.

## 2026-11-20 final CI checkpoint — versioned agent contracts
- Exact executable commit: `44880cabaca396d78f75000c817e19e71d83d490` — **PASS**, [GitHub Actions run 44677353728](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44677353728).
- Native Node suite: **188 passed, 0 failed, 0 skipped**. Seven headless scenario rehearsals PASS. Chromium S1–S5, Admin/AI/routing, process-first workspace, communications and agent handoffs (desktop/mobile) PASS. No manual Vercel preview deployment performed.
- Added and tested nine versioned agent contract manifests, allowed-action/trigger/evidence checking, proposal output schema and contract version exposure; the agent-task replay enforces permission checks. **Not** proof of production role authorization, automated nine-agent execution, durable task persistence or Gmail ingestion.
- Current verified product depth: four executable deterministic claim triggers plus seven-family catalog, case-state and conformance inspection, request-scoped multi-email correlation, agent/HITL replay, event-backed process Command Center, case workbench and AP-ready mock export. Core correlation and task replay remain separate request-scoped adapters, so end-to-end persistent five-email→claim→agent→AP integration is NOT YET VERIFIED.
- Requirements VD-24–VD-47 retain functional acceptance gaps; detailed code→test checks must distinguish partial from full completion. Next dependencies include durable shared store, mailbox configuration/credentials, data-rich cases for remaining claim types, authorization, and end-to-end integrations without live financial posting.

## 2026-11-20 verified Option B execution milestone and pending agent contracts
- Commit `e9c07dfbbbc206e19c6afce0ef0168436ea02ade` passed **all GitHub Actions gates**, [run 44676788836](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44676788836): native Node tests, seven headless cases, S1–S5 Chromium, admin AI and routing Chromium, process-first workbench Chromium, communications + agent-handoff desktop/mobile Chromium. Fixed conformance expected-order assertion is verified.
- Source-driven Command Center contains six-stage process twin and nine persona slots, with event counts computed from case history (not fabricated throughput). Three editable Option B Figma frames: Command Center, Agent Execution/HITL, Case 360 and Communications. Figma screens are designs; full pixel fidelity is **not verified**.
- New incremental versioned nine-agent contract manifest and boundary validation are **pending CI on the next commit**. Does not constitute autonomously executing nine agents or durable task storage.
- Accepted implementation truth: four deterministic claim triggers; seven-family taxonomy; nonpersistent message correlation and task event replay; no real mailbox/ERP, durable multitenant storage, authorized production user identity or real vendor delivery. These remain OPEN in VD-24–VD-47 acceptance.

## Option B / conformance integration checkpoint — 2026-11-20
- Actions [run 44676508234](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44676508234) **FAIL** native suite: a new negative-test expected error order differed from the actual deterministic conformance findings. The engine correctly produced both missing validation and repeated issuance flags; expected-order assertion corrected. Downstream browser checks did not run on this failed workflow.
- Added event-backed six-stage digital twin and nine-persona agent workforce to the actual Command Center; counters derived from journal, never mocked. Added browser assertions for six stages and nine roles. Figma Option B remains design reference.
- Taxonomy represents seven families, of which four have deterministic debit triggers. Vendor dispute is a subprocess; commercial allowance and unapplied credit remain taxonomy/handoff only. No claim of full seven-family automation.
- Pending complete native/headless/browser test on next commit; do not mark these new features verified until green.

## Execution and regression checkpoint — 2026-11-20
- Commit `84a8b78f273ce26e21fbca16cabe5b01d260fa89`: **PASS** in GitHub Actions [run 44676229247](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44676229247). Native tests, seven headless rehearsals, legacy S1–S5 Chromium, admin AI Chromium, workbench mobile Chromium, and new communications/task handoff desktop/mobile Chromium passed.
- New next increment: seven case-family product taxonomy, canonical case event conformance inspection and regression tests. Code staged; **NOT YET VERIFIED**. Taxonomy metadata is not evidence that all seven families are executable debit routes.
- Still outstanding: durable shared case/email/task persistence, Gmail OAuth ingestion, seven-family execution depth, agent contracts enforced across canonical case workflow, production authorization, direct vendor responses and ERP/AP integrations, and Figma-to-implementation visual fidelity.

## Implementation increment — 2026-11-20 (pending CI readback)
- Added deterministic channel-neutral communication correlation and duplicate message suppression; request-scoped only, **not Gmail-connected** and not durable.
- Added bounded agent task state runtime with agent identification, explicit review, resume, idempotent events and tests; **not yet wired to canonical case engine**.
- Added `/api/case-communications` and Option B communications intelligence screen with five-email sample runner.
- Added native tests for correlation and task orchestration. **Status: implemented in GitHub objects, test execution pending CI**. No pass/fail is claimed until Actions run is inspected.
- Does not satisfy durable cross-session correlation, genuine Gmail intake, all seven case types, full UI fidelity, authorization or production multiuser persistence.

# CURRENT visual phase traceability — Execution Lab process-first UI, 2026-11-19
**Status:** New process-first workspace independently verified by run #258 (163 native, 7 headless, 18 Chromium including mobile). Old UI remains accessible at vendor-debit/demo/mvp1-integrated.html as preserved regression.

| PRD area | Executable source | Acceptance |
|---|---|---|
| VD-01 / VD-13 | workbench.html/js/css, GET /api/workbench, canonical queue owner/region and exception state | Real synthetic case queue and exception filtering |
| VD-02/03/04 | Canonical structured source intake, deterministic trigger/rules and API projection | S1-S5 / price / return source-backed cases; browser JSON import; no PDF/OCR |
| VD-06/07/08/09/10/14 | POST /api/workbench command replay → canonical workflow runtime and shared events | S1 vendor acceptance; S2 IMEI supervisor-dispute-correction; S3 partial; S4 confirmation; S5 agreement; AP export |
| VD-15 | Recorded 6-step state rail, optional dispute branch, case event inspector, process event counts | No fabricated time/monetary history; actual event replay |
| VD-16 | POST forecast via canonical weighted-productivity engine | Synthetic APAC/EMEA inputs, 52% target vs 34.2% equivalent hours reduction |
| VD-17 | Named persona directory, conditional advisory prompts and optional existing /api/agents gateway | No routine AI call; advisory only; live external model still unverified |
| VD-18 | browser-workbench.cjs plus 8 legacy Chromium journeys, npm test, npm run rehearse in CI | Full browser source QA PASS; production Vercel alias/readback pending |

**Boundaries:** Ingram site policy validation and experience signoff pending; real provider/Redis config pending; multi-user persistence/load explicitly deferred; actual vendor/ERP/AP transactions out of scope. See vendor-debit/PROCESS-WORKSPACE-RESEARCH-AND-DESIGN-20261119.md.

---

# Functional closeout crosswalk — 2026-11-19 (current)
New features are **headless backend capabilities**. No HTML/CSS, Case 360, cockpit or admin UI was changed.

| PRD | New implementation and verification | Limit |
|---|---|---|
| VD-02 | core/transaction-intake.js: validated synthetic PO/invoice/receipt/return/IMEI JSON with provenance | No PDF/OCR/browser intake yet |
| VD-03/04 | core/debit-triggers.js, expanded synthetic domain rules and shared orchestrator; 4 claim types with safety holds | No live vendor agreements |
| VD-06/08/09/10/14 | core/workflow-runtime.js: straight-through routine path, evidence correction, dispute, escalation, AP mock handover | No real vendor communications, AP clearing or multi-user store |
| VD-15 | Rule-hold, correction, reassignment, reviewer rationale and immutable source-backed event journal | No new visual twin |
| VD-16 | core/weighted-productivity.js: APAC/EMEA weighted synthetic volume/AHT/rework/approval modeling | No actual measured productivity |
| VD-17 | core/agent-personas.js, core/agent-workflow.js, api/agent-personas.js and persona-bound model instructions | No autonomous financial agents or live model acceptance |
| VD-18 | Seven structured synthetic fixture cases and scripts/rehearse.cjs wired to CI | Seven **headless** journeys; old UI still has 8 browser regression journeys |

**Acceptance evidence:** vendor-debit/tests/EVIDENCE-FUNCTIONAL-CLOSURE-20261119.md. **Owner-deferred:** visual redesign and multi-user persistence/load. **External pending:** live protected OpenRouter, Redis/admin, real rules and demonstration signoff.

---

# Current implementation-to-test coverage — 2026-11-19
The original PRD v1.1 matrix below is a **historical baseline assessment**, not the current execution truth. Current PRD addenda in §§21–22 and [evidence](vendor-debit/tests/EVIDENCE-MVP-INCREMENT-20261119.md) supersede the specific rows below where new code/tests exist.

| PRD ID | Current implementation | Evidence | Remaining for full acceptance |
|---|---|---|---|
| VD-01 | Shared-state work queue (country/vendor/owner/region/status/age/exposure) in `core/work-queue.js`, integrated Case 360 | Native unit tests + Chromium run #159 | Due-date/SLA workflow, real task persistence, wider case mix |
| VD-07 | Source evidence and IMEI visual matrix in `core/evidence-matrix.js`; domain matcher unchanged | S2 mismatch/S4 missing confirmation, unit + Chromium run #159 | Actual document provenance/attachments and vendor responses |
| VD-13 | Country/vendor assignment precedence, HOLD, supervised override in `core/assignment-routing.js` | Native + visible routing override Chromium run #159 | Conflict/HOLD browser journey, real role authority and routing audit custody |
| VD-15 | Case event replay & process counts in `core/trace-view.js` and integrated UI | Unit + Chromium event playback run #159 | Historical financial snapshot, timing and causal attribution |
| VD-17 | Gemini/OpenRouter server-side gateway and Case 360 proposal/HITL guidance capture | 113 native tests total, AI browser mock journey run #159 | Live model handshakes, identity, budget limits, persisted decisions |
| VD-24 | `api/model-admin.js` + `admin/models.html`: primary/fallback, disable, synthetic model test, health and versioned audit | Native auth/failover/mock Redis + admin browser run #159 | Live shared store, named admin identity, server-side budget/rate gates |
| S1–S5 | Shared orchestrator synthetic debit → vendor → dispute/HITL → AP-ready contract | S1–S5 5/5 Chromium and native suite run #159 | External/site validation and controlled pilot |

**Final automated regression snapshot:** [GitHub Actions run #159](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44542335510) — **113/113 native PASS, 8/8 Chromium journeys PASS, 0 page errors**.  No live financial, provider, Redis or multi-user acceptance is implied.

---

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

## Executed engine QA evidence (2026-11-19)
38/38 retrieved JavaScript test definitions passed in an isolated compatibility harness (15 event + 10 rule + 13 orchestration); see [execution evidence](vendor-debit/tests/EVIDENCE-S1-S5-20261119.md). This is **not** native Node CI or browser acceptance. S1–S5 remain QA_PENDING and G1/G2/G3 remain OPEN.

# PRD v1.1 → code → tests traceability
**Source:** frozen PRD v1.1, commit `a762fbc1`, blob `fc691a9254066eb94e5acbc6802fc8d85f43f5b5`. This matrix is a **coverage assessment**, not executed QA. Paths below are relative to `vendor-debit/` unless otherwise indicated.

**State rules:** MISSING = no implementation; PARTIAL = some code but PRD acceptance not met; DEFERRED P1 = outside MVP-1. **VERIFIED** requires commit + automated PASS + browser PASS where relevant + dated evidence. No row currently meets that gate.

| PRD | Priority | Requirement | Current code / reuse | Coverage | Required tests before VERIFIED |
|---|---|---|---|---|---|
| VD-01 | P0 | Operations cockpit | demo/index.html (basic 3-case queue) | PARTIAL | filters by region/country/vendor/type/owner/state/age/value; KPI drill-down |
| VD-02 | P0 | Intake | demo/index.html (seeded case fields) | PARTIAL | synthetic PO/invoice/receipt/return/response normalization; malformed payload |
| VD-03 | P0 | Trigger detection | core/case-engine.js (shortage only) | PARTIAL | shortage/return/pricing detection and evidence citations |
| VD-04 | P0 | Eligibility & calculation | core/case-engine.js (basic checks) | PARTIAL | agreement eligibility, duplicate/IMEI/quantity/price/tolerance and boundary controls |
| VD-05 | P0 | Debit preparation | core/case-engine.js (draft only) | PARTIAL | versioned mock memo, issuance idempotency, repeated request |
| VD-06 | P0 | Vendor interaction | not implemented | MISSING | submit/ack/accept/partial/reject and response event tests |
| VD-07 | P0 | Dispute investigation | basic serialMatch boolean | PARTIAL | document-level IMEI/SKU/PO/invoice/receipt/return evidence reconciliation |
| VD-08 | P0 | Resolution options | basic approve/reject only | PARTIAL | correct/resubmit/uphold/request evidence/escalate/cancel/leave open |
| VD-09 | P0 | Human review | core/case-engine.js (basic HITL) | PARTIAL | missing/conflicting evidence, authority, reviewer rationale, resume |
| VD-10 | P0 | AP handover | demo/index.html (draft export) | PARTIAL | accepted/disputed/open amounts, evidence manifest, handover state, no AP clearing |
| VD-11 | P0 | Multi-region/vendor configuration | region threshold settings only | PARTIAL | country/vendor/claim/agreement/effective-dated rule versions |
| VD-12 | P0 | Rule resolution | not implemented | MISSING | precedence, conflict/missing rule HOLD, effective-date boundary |
| VD-13 | P0 | Assignment/routing | not implemented | MISSING | country/vendor queue precedence, override, reassignment trace |
| VD-14 | P0 | Workflow/state engine | core/case-engine.js (limited transitions) | PARTIAL | multi-dimensional state, reopen, partial, retry, timeout, idempotency |
| VD-15 | P0 | Agent/tool trace | demo/index.html (basic trace) | PARTIAL | before/after, model/tool, rule version, evidence, uncertainty, duration |
| VD-16 | P0 | Productivity measurement | not implemented | MISSING | weighted case mix/AHT/rework and 52% uplift vs 34.2% effort |
| VD-17 | P0 | Secure AI gateway | api/investigate.js (OpenRouter) | PARTIAL | Gemini-compatible hosted adapter, strict schema, fallback and security |
| VD-18 | P0 | Demo control | demo/index.html (reset) | PARTIAL | scripted S1–S5 replay, offline restart, simulation labels |
| VD-19 | P1 | Vendor performance | not implemented | DEFERRED P1 | vendor/region incidence, aging, repeat cause analysis |
| VD-20 | P1 | Rule administration | basic threshold controls only | DEFERRED P1 | governed edit/test/version/promotion of rules |
| VD-21 | P0 (pilot minimum) | Basic identity and role-aware actions | synthetic reviewer label only | PARTIAL P0 | named synthetic personas, ownership and role-aware actions; real auth MVP-2 |
| VD-22 | P1 | Advanced multi-model routing | not implemented | DEFERRED P1 | advanced per-agent model/provider routing |
| VD-23 | P1 | Integration adapters | draft JSON export only | DEFERRED P1 | versioned ERP/vendor/AP adapter contracts |

## Mandatory common-engine scenario tests
| Scenario | Required execution | State | Evidence |
|---|---|---|---|
| S1 | 100 invoiced / 95 received → rule → claim → mock memo → vendor accepts → operational closure → AP export | NOT RUN / INCOMPLETE | None |
| S2 | Vendor IMEI rejection → evidence comparison → HITL → authorized correction/resubmission or open disposition | NOT RUN / INCOMPLETE | None |
| S3 | Partial acceptance → accepted/disputed/open ledger balance → partial AP handover, no false closure | NOT RUN / MISSING | None |
| S4 | Identical trade transaction, different vendor/country/agreement rules → different evidence/queue/approval with rule version | NOT RUN / MISSING | None |
| S5 | Duplicate memo or missing/conflicting agreement blocks; retry idempotent; correction trace | NOT RUN / MISSING | None |

## Cross-feature integration and negative test requirements
- **X01:** Every state-changing event updates Case 360°, queues, exposure, execution inspector, twin and KPI consistently.
- **X02:** Every case shows current owner, next permitted action, blocker, due date and claim/accepted/disputed/open amounts.
- **X03:** Reviewer authorization, unauthorized approval, reassignment and escalation; synthetic persona labels for MVP-1.
- **X04:** Invalid LLM JSON, outage, timeout, unsupported claims and prompt injection do not mutate money or bypass policy.
- **X05:** Retry/replay/reopen, duplicate request and browser reload do not double issue or double count.
- **X06:** Money reconciliation across currencies and partial outcomes; settlement remains EXTERNAL/UNCONFIRMED.
- **X07:** Source provenance distinguishes SYNTHETIC, ASSUMED, DOCUMENTED_REFERENCE and SITE_CONFIRMED.
- **X08:** Offline execution, reset, stable seeded data, trace export and demo-machine browser test.
- **X09:** Weighted productivity calculations and 52% uplift vs ~34.2% hours reduction, excluding AP.
- **X10:** Tampered localStorage cannot create valid approval, debit or AP output; production storage/auth is MVP-2.

## Release gates
| Gate | Required evidence | Status |
|---|---|---|
| G0 | Frozen PRD review and mapping | MAPPED; formal owner sign-off not recorded |
| G1 | S1–S5 automated + browser execution from one engine | NOT PASSED |
| G2 | Negative controls, HITL, permission and fallback | NOT PASSED |
| G3 | Target laptop demo rehearsal and recorded defects | NOT PASSED |
| G4 | Site facts, rules, ownership and assumptions reconciled | NOT PASSED |
| G5 | Auth, shared persistence, security and multi-user pilot evidence | DEFERRED MVP-2 |

## Evidence log (append, do not overwrite)
| Date | Commit | Test | Result | Evidence |
|---|---|---|---|---|
| 2026-11-19 | `44505121805` (Actions run ID) | Historical Node CI | FAIL (outdated expectation) | [Failed run](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44505121805) |
| 2026-11-19 | v0.8 commits | Inline JS syntax compilation during development | PASS (syntax only) | Development check; not browser QA |
| Pending | latest | All automated and interactive acceptance | NOT VERIFIED | Attach CI URL, browser/version, tester, timestamps and artifacts |

**Change discipline:** Preserve F01–F11 and T01–T42 as historical test IDs in `vendor-debit/tests/FEATURE-ACCEPTANCE.md`; map new tests to VD IDs, not a parallel independent product backlog.


## PRD amendment 2026-11-20 — VD-24–VD-47 coverage register
The following is **requirements-document coverage**, not proof of implementation. Existing code and test evidence must be reassessed against each new criterion. No new feature is marked implemented by this documentation change.

| Requirement | Scope | PRD documented | Code/test acceptance |
|---|---|---|---|
| VD-24 | Vendor-confirmed debit STP | YES — PRD §25 | PARTIAL — incremental correlation indexes and HITL task; PostgreSQL runtime not connected |
| VD-25 | Dispute families | YES — PRD §25 | PARTIAL — incremental API contract; Gmail remains unconnected |
| VD-26 | Multi-message case correlation | YES — PRD §25 | PARTIAL — bounded agent task replay; durable handoffs not proven |
| VD-27 | Excel/JSON/manual/email channel contract | YES — PRD §25 | PARTIAL — HITL task resume with evidence; no production identity |
| VD-28 | Versioned agent contracts | YES — PRD §25 | PARTIAL — memory event journal and PostgreSQL adapter; live DB test outstanding |
| VD-29 | Named specialist agent coverage | YES — PRD §25 | PARTIAL — conformance tests, not runtime-wide drift prevention |
| VD-30 | Agent-to-agent task handoff | YES — PRD §25 | PARTIAL — process stage projection, durable live twin not verified |
| VD-31 | Human intervention and agent resumption | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-32 | Case/task hierarchy | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-33 | Execution journal and replay | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-34 | Server-side action/decision controls | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-35 | Drift and conformance | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-36 | Human worklist | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-37 | Unified search | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-38 | Exception command center | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-39 | Event-driven digital twin | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-40 | Admin STP and HITL inspection | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-41 | Operational KPI dashboards | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-42 | Versioned output registry | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-43 | Templates and reports | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-44 | Ten end-to-end acceptance scenarios | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-45 | Negative/failure safety tests | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-46 | Generic product UI presentation boundary | YES — PRD §25 | NOT VERIFIED against amended criterion |
| VD-47 | Traceability and evidence readback | YES — PRD §25 | NOT VERIFIED against amended criterion |

| VD-48 | Continuous incremental email intake, no lifetime cap | YES — PRD §26 | PARTIAL — 1,505-message and 240-message API tests PASS; mailbox/persistence not verified |
| VD-49 | Full-history indexed references, HITL and paging | YES — PRD §26 | PARTIAL — indexed correlation/HITL/paging tests PASS in memory; live PostgreSQL not verified |
| VD-50 | Unified durable email/task/case event ledger | YES — PRD §26 | PARTIAL — email/task journals & mocked PG transactions PASS; canonical debit-state integration outstanding |
| VD-51 | High-volume and recovery evidence | YES — PRD §26 | PARTIAL — scale tests PASS; concurrency/restart/physical DB validation outstanding |

**Readback protocol:** confirm every VD-24–VD-47 ID in the canonical PRD and this register, then perform code-to-test-to-runtime readback for each before changing implementation status. Existing historical evidence remains valid only for its originally tested scope. UI disclaimers about process hypotheses must be removed when UI work resumes, but simulated financial action labels must remain truthful.

## 2026-11-20 PRD v1.2 current acceptance register
The dated [PRD completion and testing register](vendor-debit/tests/PRD-COMPLETION-REGISTER-20261120.md) supersedes stale implementation-status claims **only for current-status interpretation**, without modifying historical evidence. It enumerates VD-01–VD-51 once, distinguishes synthetic pass from live acceptance, and includes active Gmail and unified-ledger blockers. Earlier run failures and old mapping errors are preserved for audit.

## 2026-11-20 owner-directed closure checkpoint — 238 tests / five Neon migrations
- The current [51-item PRD completion and testing register](vendor-debit/tests/PRD-COMPLETION-REGISTER-20261120.md) records source implementation, live schema evidence, production deployment lag, failure history and exact remaining acceptance work for every VD-01–VD-51 ID, without replacing earlier test records.
- Gmail explicit approval and outbox state: [Actions 44736010105](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44736010105), **232/232 PASS**. Persistent case twin/search: [Actions 44736369447](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44736369447), **235/235 PASS**. Synthetic replay to canonical PostgreSQL event journal: [Actions 44736762192](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44736762192), **238/238 PASS**. Browser and seven-scenario rehearsal gates were included in these workflows; tests are synthetic/mocked, not live Gmail consent.
- Neon migrations 004 and 005 applied after isolated preparation; Neon restricted-role introspection confirms approval fields and replay table privileges. External Gmail connections and actual Gmail messages remain **zero**, and the live OAuth-connect URL fails closed until the allowlisted mailbox is securely set by the owner.
- The newer replay/twin HTTP features still require a production redeployment and authenticated live end-to-end test. Keep outbound email disabled until a named human approves a synthetic-only test; no ERP/AP posting permitted. UI redesign remains deferred by owner direction.

## 2026-11-20 final register QA
- [GitHub Actions run 44738790791](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44738790791) PASS at commit `43eeaf8a`: **242/242 Node tests**, 0 failures; browser assets and synthetic rehearsal gates passed. Newly added test checks the canonical 51-item PRD completion register: every VD-01–VD-51 appears once and state counts balance. No full PRD acceptance is claimed.
- Neon migrations 001–006 verified/applied, with separate physical synthetic replay readback in workspace `qa_20261120`; real Gmail consent/ingest/send remains outstanding. Production deploy of newest code could not be initiated: Vercel Hobby daily API deployments quota returned 402. This is a deployment blocker, not a source-test failure.

## Production release readback after earlier quota failure — 20 November 2026
- Vercel's earlier explicit deployment API request returned 402 `api-deployments-free-per-day` and remains part of historical evidence. **Subsequently the GitHub integration automatically deployed commit `43eeaf8a` to a READY production deployment**, which contains the approval, live twin, replay and six-migration implementation. The latest register-only commit does not alter runtime behavior.
- Actual production custom domain `https://agenticexeclab.vercel.app/` returned **HTTP 200** with workbench HTML. `/api/case-ledger?health=1&verify=1` returned **HTTP 200**, `verified: LIVE_SCHEMA_QUERY`. These are successful **read-only release smoke checks**, not proof of full live authenticated replay or Gmail execution.
- `/api/gmail-oauth/connect` returned **HTTP 503** with `GMAIL_ALLOWED_MAILBOX_NOT_CONFIGURED`. This is the expected fail-closed result. **Owner action remains necessary**: set the exact dummy mailbox production environment variable, redeploy/recheck, and give one-time Google consent. No Google authorization was simulated or bypassed.
- Vercel's protected authenticated case-twin endpoint could not be exercised using the read-only URL-fetching connector (401 at fetch/protection stage), so **authenticated production GET/POST acceptance remains PENDING**. Gmail send remains disabled.

## Canonical 2026-11-20 owner closure audit
The [51-row PRD completion register](vendor-debit/tests/PRD-COMPLETION-REGISTER-20261120.md) now corrects VD-24's previous source mismatch and contains the explicit ten-scenario acceptance matrix A–J, production blockers and independent Neon QA. Last source CI verified: [44762792127](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44762792127), 270 Node tests PASS / zero failures, seven rehearsals and browser QA. Current source commits require independent fresh CI/deployment readback. Real Gmail, model inference and owner UAT are NOT verified.

## Final source CI / live deployment split (20 November 2026)
[GitHub Actions 44764370600](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44764370600): 275/275 Node tests PASS; all included browser and synthetic rehearsals PASS at `61058e90`. Neon 001–007 and isolated QA readbacks PASS. Production deploy attempt failed 402 Hobby daily API deployment cap; last READY SHA 4736b184, so code is not the latest live service. Gmail OAuth and live OpenRouter inference pending. See canonical [51-row register](vendor-debit/tests/PRD-COMPLETION-REGISTER-20261120.md) and [agent governance guide](vendor-debit/AGENT-GOVERNANCE-OPERATIONS.md) for precise controls and unresolved gates.

## 2026-11-20 pre-deployment UX and physical scale QA
- [UI usability audit](vendor-debit/tests/UI-USABILITY-AUDIT-20261120.md) includes evidence from Chromium [run 44773716365](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44773716365) and targeted AP/twin/mobile/admin UX improvements. [CI 44777272104](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44777272104) green: 284/284 native, 16 workbench browser scenarios and seven synthetic headless rehearsals. Thirteen bounded specialist agent contracts now exist; do not confuse that with thirteen autonomous end-to-end workers. Isolated Neon 1,505-message synthetic physical test, zero duplicate insert and keyset paging PASS. Operational identity, real email/LLM, fully live user worklist/twin, 200-user UAT and deployment remain unaccepted. Canonical 51-row register updated without inflated status.

## 2026-11-23 UI baseline restoration — PR #26

- **Authority:** PRD §30 and previously frozen §§27–29. Latest deployed code was *not* adopted as UX baseline. Preserve original operations workbench visual grammar; newer shared case engine remains the data/state authority.
- **Implementation:** `vendor-debit/demo/workbench.js` adds `remoteCaseQueue`, `remoteProcessingRail`, restored two-column source-versus-decision layout, agent provenance and audit expansion. All persisted cases selected in Operations resolve to the restored workbench even with seeded demonstrations loaded. `sharedIntakeCaseCards` exposes registered non-Gmail cases from the shared ledger. Dispute routing and Case 360° from persisted-only mode are corrected.
- **UI contract:** Original evidence and identified source refs; differentiated completed deterministic steps vs agent plans; five question decision summary; accessible finance authorization hold; actual persisted timeline via Case 360°. Pre-existing legacy Gmail cases retain historical review behavior only until migrated; do not interpret it as approval of a bypass for new common-engine cases.
- **Tests:** `browser-common-processing.cjs`, `browser-workbench.cjs`, and `browser-gmail-lifecycle.cjs` assert queue, source, handoff, navigation, audit, human posting hold, and seeded/persisted coexistence. Isolated PG, S1–S5, communications and admin regressions are preserved. Last fully verified pre-final-copy checkpoint: [run 45162278883](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/45162278883) — 333/333 native PASS, all Chromium journeys PASS, screenshot evidence artifact `vendor-debit-browser-evidence`. Subsequent copy and filter improvements require their own final CI readback.
- **Still open:** Real multi-agent model/tool execution on the common case path, universal posting gate across older seeded demonstration workflows, connected Gmail UAT, human-role UX acceptance, and unimplemented external channel integrations. PR #26 does **not** assert overall product completion or live autonomous STP.
