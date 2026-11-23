## PRD v1.3 source-neutral processing — engineering checkpoint (2026-11-23)

**Authority:** Product Requirements v1.3 §29, VD-25–31; traceability `PRD-CODE-TRACEABILITY.md`. **Development PR:** [#25](https://github.com/Darshan-ukey/execution-demo-environment/pull/25). Prior verified S1–S5 and earlier acceptance evidence are retained without reinterpretation.

| Gate | Exact implementation | Test status / caveat |
|---|---|---|
| Channel-neutral processing | `channel-neutral-case-processing.js` wraps existing `workflow-runtime`, `domain-rules` and `demo-orchestrator` for manual, email, Excel. Portal/API/ERP intake contracts defined, not integrated. | Core contracts and disposable PG tests; no external connector claim |
| Automatic case start / missing evidence | New Gmail ingestion creates common execution state; no source records fabricated. Manual creation and Excel registration require explicit authorized submission. | Email missing-evidence HOLD; human correction uses same engine |
| AI ↔ human handoffs | Reuses task snapshots and immutable case events; supervisor review, source correction, revalidation, dispute response/correction, agent planning and human workstep readback. | Deterministic agent execution and planned advisory personas distinguished; **real LLM invocation not automatic or live verified** |
| Human posting gate | New common path stops `POSTING_HUMAN_REQUIRED`; finance second-token check; authorized action produces MOCK-only debit, never ERP posting. | Native PG + API authorization negatives; **old S1–S5 demo engine path not yet migrated to mandatory posting** |
| UI and provenance | Common workstep and five-question handoff on actual case, original email, verified document fields, status, planned vs completed agent tasks; optional activation of pre-existing Gmail cases without overwriting source history. | Chromium Gmail human correction → posting HOLD acceptance; live user acceptance pending |
| Persisted status and history | `vd_task_snapshots.state.execution` and `vd_events`; no production-schema rewrite. | Isolated PostgreSQL 17 tests. Historical Gmail-case activation is explicit and idempotent |
| End-to-end integrated acceptance | Latest full PR-head CI to be recorded after readback | **PENDING final green build and live manual acceptance** |

**Last fully verified baseline before latest compatibility changes:** [CI run 45142551775](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/45142551775), **333/333 native PASS**, 0 skipped/fail, browser S1–S5, admin/AI, workbench, Gmail lifecycle, and new common human-resumption browser journey PASS. This baseline is not evidence that the latest PR head is also green. Live connected Gmail/provider, actual ERP, real financial settlement and named employee identity remain unverified.

---

## CURRENT MVP Gmail / Human Review / Agent Contract / Integrated UAT — 2026-11-23

**Canonical evidence:** [EVIDENCE-MVP-GMAIL-UAT-20261123.md](EVIDENCE-MVP-GMAIL-UAT-20261123.md). **Integrated CI:** [run 45120851703](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/45120851703), exact tested commit `81e58bd74b187dfc3dd9e1241638bd87a7cef062`. **319/319 native PASS; seven headless and all scripted Chromium S1–S5 / Admin / workbench / communications / Gmail lifecycle PASS**. The Gmail sync provider is mocked, but the integration uses an actual disposable PostgreSQL 17 database. This is not a live mailbox claim.

| Requested final workstream | Build + test evidence | Status |
|---|---|---|
| 1. Email→persistent case→intake classification→human task→cross-persona display | Disposable PG Gmail sync + correlation, SQL snapshots, supervisor/operator/manager Chromium and route checks | **PASS — automated synthetic/fake-provider scope**; real user mailbox end-to-end **NOT VERIFIED** |
| 2. Review→resolve held task→separate close→historical date search | PG transactional task transitions, no-bypass closure and retained events; Case 360 Chromium history and date filters | **PASS — automated test scope**; no live user cases modified |
| 3. Agent selection, prompt, OpenRouter request contract, fail-closed fallback, recorded trace | Bounded on-demand advisor endpoint, persisted nonfinancial event; mocked OpenRouter and browser evidence | **PASS — provider contract + UI**; live inference and prompt update on live provider **NOT VERIFIED** |
| 4. S1–S5, five email sample, cross-tower S2 return, human financial authorization negative controls | GitHub CI #45120851703, real disposable PG, scripted browser journeys and financial controls | **PASS — governed scripted UAT**; real Gmail/ERP/provider UAT **NOT EXECUTED** |

**Live database read-only observation:** 6 Gmail cases and 6 human-held task snapshots existed before this increment, with zero closed; the deployed workspace was not mutated. **No contract/SLA, named-user RBAC, real ERP/AP posting, actual payment or vendor acceptance is validated.** The frozen PRD and older acceptance rows below are retained without silently reclassifying them. Deployment on merge and hosted UAT must receive independent readback.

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

## 2026-11-20 implementation checkpoint and CI remediation
- Commit 93577f5: native Node, seven-case rehearsal, legacy browser and admin browser checks PASS; process-first workspace mobile browser FAIL (navigation overflow 425px vs viewport 390px). Evidence: Actions [44675608285](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44675608285). This failure is not erased.
- Fix staged: responsive navigation scroll containment; new communications and task-handoff browser journeys on desktop and 390px mobile.
- New bounded request-replay `/api/agent-tasks`, controlled agent/human/agent execution screen, and API tests. This is NOT a durable shared workflow engine and has no real user authentication.
- Status **PENDING NEXT CI**. Mark verified only after the exact commit's tests pass.

## Implementation increment — 2026-11-20 (pending CI readback)
- Added deterministic channel-neutral communication correlation and duplicate message suppression; request-scoped only, **not Gmail-connected** and not durable.
- Added bounded agent task state runtime with agent identification, explicit review, resume, idempotent events and tests; **not yet wired to canonical case engine**.
- Added `/api/case-communications` and Option B communications intelligence screen with five-email sample runner.
- Added native tests for correlation and task orchestration. **Status: implemented in GitHub objects, test execution pending CI**. No pass/fail is claimed until Actions run is inspected.
- Does not satisfy durable cross-session correlation, genuine Gmail intake, all seven case types, full UI fidelity, authorization or production multiuser persistence.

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

## Executed S1–S5 test checkpoint (2026-11-19)
- 38/38 test definitions PASS in JavaScript compatibility harness (15 shared-event, 10 domain, 13 scenario); 0 failures.
- Evidence: [EVIDENCE-S1-S5-20261119.md](EVIDENCE-S1-S5-20261119.md).
- Native Node/CI and interactive browser **NOT VERIFIED**. Do not mark S1–S5 or VD features VERIFIED.

## Control-gap remediation — revalidation and repeated disputes
- **Changed:** `vendor-debit/core/shared-case-events.js`, `vendor-debit/core/demo-orchestrator.js`, `vendor-debit/demo/mvp1-integrated.html`.
- **Resubmission invariant:** corrected evidence revision must be revalidated against applicable agreement/rules; prior reviewer approval cannot authorize a later revision; HITL is reopened and must be approved again with rationale. Invalid agreement or incomplete evidence blocks.
- **Repeat cycle:** rejected resubmission can enter a new correction cycle; revision and correction rationale retained; mock debit is not issued again.
- **New regression cases:** `scenarios-e2e.test.js` checks stale approval, two cycles, invalid correction; `shared-case-events.test.js` checks resubmission without validation.
- **Verification:** code committed and inline browser JavaScript syntax checked; Node suite and browser execution not yet verified. **Do not mark S2 or G2 VERIFIED.**
## Interactive common-engine checkpoint
- **Implementation:** `vendor-debit/core/demo-orchestrator.js` and `vendor-debit/demo/mvp1-integrated.html` share the same rule, case/event and money contracts; legacy `mvp1.html` remains for regression.
- **Automated tests defined:** `vendor-debit/tests/scenarios-e2e.test.js` includes 10 tests: S1 full mock acceptance/AP, S2 IMEI HITL/rejection/correction/resubmission, S3 partial AP, S4 missing evidence/correction, S5 missing/conflicting agreement and safe recovery, duplicate issuance, cockpit, productivity, AP guard.
- **Syntax:** integrated inline JavaScript compiled successfully. **Node tests not executed/verified; browser tests not executed/verified.**
- **Known limitation:** vendor resubmission after correcting an already issued debit does not yet enforce a separate revalidation/approval gate; do not treat as certified control. Evidence source records remain synthetic. Full repeated dispute cycles, actual document upload and multi-user access are not implemented.
- **Next acceptance:** S1-E2E through S5-E2E must PASS in Node and browser; X01–X10 and release gates remain open.

## Domain-rule and IMEI integration checkpoint
- **Code:** `vendor-debit/core/domain-rules.js`; `vendor-debit/demo/mvp1.html`; **tests:** `vendor-debit/tests/domain-rules.test.js` (10 new tests defined).
- **VD-07:** Field-level vendor/return/device IMEI comparison displays mismatch and pending-evidence outcomes. Not yet a full document-backed dispute investigation.
- **VD-11/12:** Exact vendor/country/claim/agreement and effective-date resolution; missing, conflicting and expired rules HOLD. Synthetic precedence is exact-match only; governed hierarchy and overlap diagnostics need extension.
- **S2/S4/S5:** Logic and UI paths extended; **automated execution and browser QA NOT VERIFIED**.
- **Next tests:** S2 reviewer and evidence correction, S4 different queue/approval/evidence, S5 conflict and safe recovery, cross-view event consistency, no duplicate issuance.

# Feature Acceptance — frozen PRD v1.1 (active)
**Authority:** [PRD v1.1](../../PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md), frozen commit `a762fbc1`. **Detailed VD-01–VD-23 feature mapping:** [PRD-CODE-TRACEABILITY.md](../../PRD-CODE-TRACEABILITY.md). **Architecture:** [Consolidated Product Architecture v1.0](../../CONSOLIDATED-PRODUCT-ARCHITECTURE-v1.0.md).

## Completion contract — applies to every VD feature
A feature can be marked **VERIFIED** only when: (1) implementation and source review committed; (2) named positive, boundary and negative tests executed and PASS; (3) browser test PASS if UI-facing; (4) shared state/trace/control and no-real-posting invariants PASS; (5) dated evidence (commit, CI run, browser/version, test IDs, defects, tester) linked. **BUILT, tests defined, syntax PASS and CI pending are not VERIFIED.** A failing test keeps the feature QA_PENDING/FAILED.

## PRD coverage summary (do not mistake for sign-off)
- VD-01–VD-18 and VD-21: MVP-1 scope; all PARTIAL or MISSING, none VERIFIED.
- VD-19, VD-20, VD-22, VD-23: P1; deferred without deleting acceptance obligations.
- S1–S5: all mandatory; end-to-end tests not yet executed.
- G0–G5: no gate formally passed; G5 belongs to MVP-2.

## New acceptance IDs — add to test suite and record observed results
| Test ID | PRD | Positive / negative acceptance | Execution |
|---|---|---|---|
| VD01-T01 | VD-01 | Filter cases by APAC/EMEA, country, vendor, claim type, owner, age, state and value; drill into same case | NOT RUN |
| VD02-T01 | VD-02 | Normalize synthetic PO, invoice, receipt, return and vendor response; reject malformed fields | NOT RUN |
| VD03-T01 | VD-03 | Detect shortage, eligible return and price discrepancy; cite triggering records | NOT RUN |
| VD04-T01 | VD-04 | Validate eligibility, identifiers, duplicates, quantities, currency, agreement and calculation boundaries | NOT RUN |
| VD05-T01 | VD-05 | Create versioned MOCK debit once; repeated issuance with same idempotency key cannot duplicate | NOT RUN |
| VD06-T01 | VD-06 | Simulate vendor submission, acknowledgment, acceptance, rejection and partial response | NOT RUN |
| VD07-T01 | VD-07 | IMEI/serial/SKU mismatch investigation with linked source evidence and missing-evidence branch | NOT RUN |
| VD08-T01 | VD-08 | Correct/resubmit, uphold, evidence request, escalation, cancellation and leave-open path | NOT RUN |
| VD09-T01 | VD-09 | HITL pauses on conflicts/amounts; reviewer rationale; unauthorized action denied; resume | NOT RUN |
| VD10-T01 | VD-10 | Export accepted/disputed/open AP package with provenance; no AP clearing | NOT RUN |
| VD11-T01 | VD-11 | Resolve effective-dated country/vendor/claim/agreement rule; inspect version | NOT RUN |
| VD12-T01 | VD-12 | Precedence explicit; missing/conflicting rule blocks automated action | NOT RUN |
| VD13-T01 | VD-13 | Country/vendor assignment, override and reassignment audit | NOT RUN |
| VD14-T01 | VD-14 | Multi-state transitions, retry/reopen, timeout, partial acceptance, idempotency and recovery | NOT RUN |
| VD15-T01 | VD-15 | Actual event before/after, rule, evidence, actor, tool/model and uncertainty replay | NOT RUN |
| VD16-T01 | VD-16 | Weighted productivity/AHT and 52% uplift ≈34.2% hours reduction; AP excluded | NOT RUN |
| VD17-T01 | VD-17 | Structured AI result, invalid JSON, timeout, no key, outage, prompt injection and fallback | NOT RUN |
| VD18-T01 | VD-18 | Seed/reset/replay all five scenarios online/offline without inconsistent state | NOT RUN |
| VD19-T01 | VD-19 | Vendor dispute rate, aging, resolution and repeat causes (P1) | DEFERRED |
| VD20-T01 | VD-20 | Governed rule editing, validation, promotion and rollback (P1) | DEFERRED |
| VD21-T01 | VD-21 | Persona switching, owner/approver separation and authorization; synthetic identity clearly labeled | NOT RUN |
| VD22-T01 | VD-22 | Per-agent provider selection and fallback (P1) | DEFERRED |
| VD23-T01 | VD-23 | Versioned mock ERP/vendor/AP import-export adapter contract (P1) | DEFERRED |
| S1-E2E | S1 | Shortage → memo → vendor acceptance → closure → AP handoff | NOT RUN |
| S2-E2E | S2 | IMEI rejection → evidence → HITL → correction/resubmission or open | NOT RUN |
| S3-E2E | S3 | Partial acceptance → correct balances → partial AP export | NOT RUN |
| S4-E2E | S4 | Same trade record → country/vendor rule variation → explainable outcome | NOT RUN |
| S5-E2E | S5 | Duplicate/missing agreement → block → safe retry/recovery | NOT RUN |

## Implementation checkpoint — shared event backbone (2026-11-19)
- **Code:** `vendor-debit/core/shared-case-events.js` (new, synthetic-only); **tests:** `vendor-debit/tests/shared-case-events.test.js` (11 cases defined).
- **Coverage attempted:** VD-14 multi-dimensional state, VD-05 issuance idempotency, VD-06 vendor outcome, VD-10 AP handover, VD-15 before/after event trace; S1 and S3 *engine-level fragments only*.
- **Status:** BUILT / QA PENDING. Automated test execution and CI run **not verified**; browser integration **not built**. This module is not yet wired to the current HTML, and does not implement agreement eligibility, dispute cycles, financial adjustments or authenticated authorization.
- **Required next tests:** integrate S1–S5 with authoritative rule evaluation; verify UI projections update from common event history; test repeated/invalid vendor response, rule conflicts, reviewer authority, reopen and AP export.

## MVP-1 event-backed browser workbench checkpoint
- **New UI:** `vendor-debit/demo/mvp1.html`; embeds shared event contract from `vendor-debit/core/shared-case-events.js` for offline single-file use. Existing `demo/index.html` preserved for regression.
- **Built:** case queue with region filter; Case 360°; claim/accepted/open balances; synthetic approval; mock vendor submission/acceptance/rejection/partial outcome; correction/resubmission; AP handover/export; event-derived execution inspector, aggregate event counts and synthetic productivity sensitivity.
- **S1:** code path defined from intake to vendor acceptance/AP; **NOT browser-tested**.
- **S2:** basic rejection, HITL and correction/resubmission paths exist; evidence-based IMEI matching and dispute cycle remain **MISSING**.
- **S3:** partial acceptance and open balance path exists; **NOT browser-tested**.
- **S4:** scenario and rule labels seeded, but full effective-dated country/vendor/agreement precedence **MISSING**.
- **S5:** missing-agreement HOLD and repeated mock issuance protection are present; agreement-conflict resolution and recovery **MISSING**.
- **VD-01/14/15/16:** initial UI/event/metrics projection only; **NOT VERIFIED**. The process twin is recorded-event counts, not dwell-time simulation.
- **Tests required:** open `mvp1.html` in browser; execute each S1–S5 and X01–X10; verify before/after trace, no duplicate issuance, money invariants, no AP settlement, reset, offline behavior, UI button errors, and export payload. Capture screenshots and CI run URL.
- **Known limitations:** no persistent shared backend, authenticated users, verified site rules, actual model, full document evidence, effective-dated rule resolver or measured productivity. All actions are synthetic.

## Cross-feature requirements
Also execute X01–X10 in `PRD-CODE-TRACEABILITY.md`; evidence must reference exact source version and actual observed outcomes. A failure in shared case/event consistency blocks sign-off for dependent features.

---

## Historical acceptance register (preserved; superseded where conflicting)
**Historical F01–F11 and T01–T42 remain for traceability.** Some older expected results (e.g. unquantified IMEI approval) conflict with the later no-unsupported-debit control; the frozen PRD and current deterministic safety control take precedence. Reconcile test expectations before running them.

# Feature acceptance matrix — maintained alongside implementation
A feature is DONE only after code is committed, automated tests pass, browser test passes (where applicable), and evidence is linked. **Implementation is not equivalent to acceptance.**

| ID | Feature | Test scenarios / failure modes | Build | Automated | Browser | Status |
|---|---|---|---|---|---|---|
| F01 | Case intake/queue | Select each of 3 cases; reset isolation; invalid data | v0.1 | Pending | Pending | BUILT / QA OPEN |
| F02 | Deterministic debit rules | shortage; no variance; negative variance; threshold boundary; identifier mismatch; invalid amounts | v0.2/API | Defined | Pending execution | Pending | BUILT / QA OPEN |
| F03 | HITL | approve, reject, no bypass, reset after decision, trace | v0.1 | Pending | Pending | BUILT / QA OPEN |
| F04 | Trace/export | event order, JSON valid, control findings, no credentials, no real posting | v0.2 | Pending | Pending | BUILT / QA OPEN |
| F05 | LLM investigation | valid JSON, malformed JSON, provider error, timeout, key absent, hallucinated approval, prompt injection, large payload | API v0.3 | Defined | Pending execution | Pending | BUILT / QA OPEN |
| F06 | API security | no browser key, POST only, bad region, bad threshold, oversized request, CORS, rate limiting | API v0.3 | Partial | Pending | Pending | INCOMPLETE |
| F07 | UI agent integration | success/fallback; user-visible provenance; no control bypass | v0.3 | Pending execution | Pending | BUILT / QA OPEN |
| F08 | Mock document handling | missing invoice, duplicate, mismatched receipt, malformed fields | Pending | Pending | Pending | NOT STARTED |
| F09 | Region/vendor rule management | boundary values, rule version, missing configuration, tenant separation | Partial | Pending | Pending | INCOMPLETE |
| F10 | Demo readiness | 3 end-to-end runs, no network fallback, restart, site assumptions clearly marked | Partial | Pending | Pending | INCOMPLETE |
| F11 | Atlas neutral contract | version, missing fields, adapter mapping, negative test, evidence | Future | Future | Future | DEFERRED |

## Additional scenarios introduced with v0.4
- F02-T13: Quantity variance exactly equals threshold: no threshold escalation.
- F02-T14: Quantity variance exceeds threshold by the smallest supported amount: human review.
- F02-T15: Negative variance and zero variance: hard stop, no draft.
- F03-T16: Approval before review: rejected.
- F03-T17: Rejection followed by draft: rejected.
- F03-T18: Duplicate draft event: rejected.
- F04-T19: Audit events append in sequence without mutating previous record.
- F08-T20: Missing PO, invoice or goods receipt: hold and request evidence.
- F08-T21: Malformed evidence type: validation error.
- F09-T22: Invoice quantity above ordered quantity: flag for human review.
- F10-T23: Draft output explicitly NOT_POSTED and AP consumer marked; no ERP write.
- F10-T24: Run full automated suite via GitHub Actions, record run URL and commit SHA.
All tests are specified; do not mark PASS until the corresponding run has been inspected.

## v0.4 architecture note
`vendor-debit/core/case-engine.js` is a standalone reusable deterministic module, currently **not yet wired to the HTML UI**. Its automated tests are defined in `vendor-debit/tests/case-engine.test.js`. This separation is intentional until UI integration and regression QA.

## v0.6 additional acceptance cases
- F09-T25: Change APAC threshold; reload; value persists for APAC only.
- F09-T26: Change EMEA threshold; reload; value persists for EMEA only.
- F08-T27: Mark invoice missing; reload; missing state persists; case must HOLD.
- F08-T28: Restore reference defaults; original synthetic evidence and thresholds return.
- F02-T29: IMEI mismatch with zero quantified debit: HOLD, not draft, even if reviewer would approve.
- F02-T30: IMEI mismatch with quantified debit: human review required.
- F10-T31: Browser storage disabled: workflow remains usable without persistence.
- F10-T32: Malformed local storage: ignored safely, reference defaults used.
**Execution and sign-off remain pending.**

## v0.7 acceptance cases — pending execution
- F01-T33: Complete VD-1001, reload page, state remains DRAFTED and cannot be drafted again.
- F03-T34: Pause a quantified mismatch for review, reload, approve, draft; no duplicate approval.
- F03-T35: Reject pending case, reload, reject state remains terminal until explicit reset.
- F08-T36: Edit invoice evidence reference; reload and verify value in exported packet.
- F04-T37: Export AP packet before draft: blocked.
- F04-T38: Export AP packet after draft: valid JSON with NOT_POSTED and downstream AP consumer.
- F01-T39: Reset a drafted case, reload, verify state is NEW.
- F01-T40: Select another case; original case state remains independent.
- F01-T41: Tamper with local storage record; verify safe handling and no unauthorized draft.
- F08-T42: Enter malformed evidence reference or unsupported type; reject without state corruption.
**Caution:** Browser-local persistence is not a secure audit ledger, shared database, or production case-management system.

## Release gate
- **Code gate:** repository commit and source review
- **Logic gate:** automated unit tests and negative tests executed and passing
- **UX gate:** browser acceptance on target demo laptop
- **Safety gate:** no live posting; credentials server-only; explicit HITL
- **Evidence gate:** test results with run date, version, failures and residual risks
- **Business gate:** reference assumptions distinguished from Ingram-confirmed facts

No feature may be marked VERIFIED solely because its implementation file exists.

## 2026-11-20 backend/Gmail integration test checkpoint
- Canonical crosswalk: [PRD-COMPLETION-REGISTER-20261120.md](PRD-COMPLETION-REGISTER-20261120.md) covers 51/51 current requirement IDs and states each unclosed acceptance criterion.
- PASS: Neon production migrations 001, 002 and 003; restricted role `vd_demo_runtime` reads the Gmail and attachment tables. No real Gmail connection or captured email yet.
- PASS source CI at [44725917302](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44725917302) and [44726334274](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44726334274); latest Gmail outbox changes await independent CI readback before being marked verified.
- OPEN: public OAuth connect requires an explicit allowlisted demo Gmail address in Vercel production env; owner must authorize via Google once. Full inbox-to-case-to-HITL-to-Gmail response is not yet accepted.
- OPEN: dedicated supervisor authorization, persistent debit/agent journal convergence, cross-view live consistency, concurrency and owner UAT; do not classify as passed by synthetic tests.
- Evidence discipline: the historical Vercel limit and failed earlier CI tests remain recorded; do not replace with only latest green numbers.

## 2026-11-23 restoration acceptance — older case-processing UI with common engine (PR #26)

**Functional target:** PRD §30, retaining §§27–29. The newer production UI is a technical reference, not the owner-accepted UX baseline. The processing screen must reuse the earlier integrated case list, execution flow, five-question handoff, original evidence, task provenance, and Case 360° while preserving v1.3 engine controls.

| Check | Engineering status | Evidence / residual risk |
|---|---|---|
| Persisted case opens restored queue + execution + decision workspace | BUILT / regression-tested | `workbench.js`, `workbench.css`, `browser-common-processing.cjs` |
| Common case stays selected when demo scenarios exist | BUILT / regression-tested | `browser-common-processing.cjs`, `browser-workbench.cjs` |
| Gmail-only review/close not shown for common-execution cases | BUILT / regression-tested | Browser assertions; historical pre-common Gmail handling remains separate and is not universal posting compliance |
| Non-Gmail cases displayed by shared-ledger queues | BUILT / browser-tested | `sharedIntakeCaseCards`, `remoteCaseQueue`; live Excel/manual authenticated operational UAT remains open |
| Open status with pending human task stays in exceptions | BUILT / final CI pending | `remoteWorklist` drives exception inclusion; real assigned-queue and role permissions need live UAT |
| Five-question human decision brief and finance hold | BUILT / browser-tested | Source/agent/human views; plain-language blocker refinement awaiting final CI; 30-second unassisted role UAT not certified |
| Full lifecycle and evidence | PARTIAL | Case 360° linked; model-backed automatic execution, complete cross-view state and actual vendor outcomes not verified |
| Visual inspection | EVIDENCE CAPTURED / OWNER ACCEPTANCE OPEN | [CI 45162278883](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/45162278883) screenshot artifact: `common-source-neutral-workbench.png`, `common-human-posting-hold.png`; responsive browser test still requires named role walkthrough |
| Full regression | PASS at pre-final-copy commit / FINAL HEAD PENDING | 333/333 native + all Chromium runs in CI 45162278883; later changes cannot inherit PASS without their own readback |

**Release control:** No universal MVP completion claim. Do not deploy before final CI and UX readback. Never interpret mock vendor outcomes or deterministic tasks as live autonomous model execution or financial posting.
