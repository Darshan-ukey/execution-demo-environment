# Vendor Debit — PRD Completion & Testing Register
Canonical PRD: `PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md` v1.2.
Checkpoint: 2026-11-20. This register distinguishes code, synthetic verification, live service proof and external acceptance.

Status semantics: **SYNTHETIC_PASS** = implemented and verified in synthetic Node/browser suite only; **PARTIAL** = meaningful implementation but one or more specified criteria unverified; **DEFERRED** = intentionally outside this demonstration or owner-frozen; **OPEN** = not implemented. NONE of these statuses asserts enterprise production acceptance.

## 2026-11-20 — Owner-directed execution and parallel QA checkpoint

**Scope of this run:** complete feasible backend controls, execute native/headless/browser CI while validating live Neon schema, and preserve truthful P0 acceptance. No customer Gmail consent, actual vendor email, production financial transaction, UI redesign, 200-user scale claim or site policy sign-off occurred.

| Increment | Implementation and evidence | Disposition |
|---|---|---|
| Gmail outbox separation | `cf83b415`; migration `004_gmail_approval.sql` added **PENDING_APPROVAL → APPROVED → SENDING → SENT/FAILED**, persisted approval actor/rationale/timestamp, operator-only approval route, mailbox-session-based outbound send; `GMAIL_OUTBOUND_ENABLED` remains absent/disabled | **SOURCE VERIFIED; LIVE SEND BLOCKED** — [CI 44736010105](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44736010105): 232 Node tests PASS, 0 FAIL |
| Real case and evidence projections | `8be47096`; authorized `case-ledger?view=twin&caseId=...` projects journal events, task snapshot, attachment metadata and outbox records from actual PostgreSQL, distinguishes unknown financial/twin dimensions; search extended to Gmail IDs and evidence filenames | **SOURCE VERIFIED; API READBACK PENDING** — [CI 44736369447](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44736369447): 235 Node tests PASS, 0 FAIL |
| Canonical demo replay custody | `a8a88b7a`; migration `005_synthetic_replay.sql`; `case-ledger` supports authenticated `SYNTHETIC_REPLAY` with prefix history protection, optimistic revision and idempotent event append. Deterministic scenario engine remains the financial and state authority. Replay data explicitly marked synthetic; original public workbench stays stateless pending UI integration | **SOURCE VERIFIED; LIVE REPLAY API PENDING** — [CI 44736762192](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44736762192): 238 Node tests PASS, 0 FAIL |
| Live Neon migration/readback | Production `br-crimson-snow-bdxe207i`; migrations 004/005 succeeded on isolated migration branch and applied to production. Restricted role `vd_demo_runtime` reads `vd_demo_replays`, has insert privilege, can update Gmail outbox; columns `approved_by`, `approval_rationale`, `approved_at` independently verified | **LIVE SCHEMA AND PRIVILEGES PASS**; not equivalent to the application's HTTP or signed-in user path |
| Live Vercel smoke | Production `agenticexeclab.vercel.app` returned homepage HTTP 200 and `/api/case-ledger?health=1&verify=1` HTTP 200 with `LIVE_SCHEMA_QUERY`; `/api/gmail-oauth/connect` returned HTTP 503 `GMAIL_ALLOWED_MAILBOX_NOT_CONFIGURED` (correct fail-closed) | **LIVE SMOKE PASS for homepage/database; GMAIL CONSENT BLOCKED**. Latest observed READY Vercel deployment was `cf83b415`; commits 8be/a8 require deployment before feature-specific HTTP acceptance |
| External acceptance | Neon live connection count 0, Gmail-ingested message count 0, persisted demo replay count 0; no separate identity provider approval, LLM provider usage, actual job restart/concurrency evidence | **NOT VERIFIED**, do not promote PRD status |

**Resulting P0 disposition:** VD-06, VD-26/27, VD-30–35, VD-37–42 and VD-48–51 remain **PARTIAL** because persistence across the *whole* live business process and UI, Google consent, real role authorization, agent execution, and end-to-end user experience are still unverified. VD-46 remains **DEFERRED by owner's UI freeze**. No requirement is falsely promoted to full acceptance based solely on synthetic code. The existing 51/51 line-item status table and counts remain authoritative until additional end-to-end evidence is obtained.

**Dependency for next owner action:** Add the exact demo mailbox as a production-only encrypted `GMAIL_ALLOWED_MAILBOX` variable in Vercel, redeploy, and personally consent at `https://agenticexeclab.vercel.app/api/gmail-oauth/connect`. Never paste Gmail OAuth secrets, mailbox tokens, operator token or any email contents into chat. After consent, run live inbox sync and approved response tests. Keep `GMAIL_OUTBOUND_ENABLED` disabled until sending is explicitly authorized, reviewed, and tested. More extensive pilot acceptance still needs named-user RBAC, evidence-accurate E2E convergence, concurrency/restart, and site-owned vendor rules.

## Current observed live evidence
- PostgreSQL production branch `br-crimson-snow-bdxe207i`: migrations 001, 002, 003, 004, 005 and 006 applied; application role successfully read existing Gmail and attachment tables, zero connected Gmail accounts and zero indexed Gmail messages at the checkpoint.
- Vercel `agenticexeclab.vercel.app` previously returned HTTP 200 for homepage and read-only deep database health. Production deployment of the current code is separately monitored; source CI pass never implies a live redeployment.
- GitHub Actions [44726334274](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44726334274) PASSED the Gmail attachment/pagination source increment. [44725917302](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44725917302) PASSED the intake-hold source increment. Earlier [44725422338](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44725422338) FAILED a historical fixture missing the required allowlisted mailbox; test fixture corrected with subsequent PASS. Preserve this historical failure.
- Live Gmail read, consent, vendor response sending, user identity validation and agent-to-financial-output integration **have not passed**. The live send feature requires `GMAIL_OUTBOUND_ENABLED=true` and authorized browser consent; leave disabled until an explicit approved vendor email scenario is accepted.
- This run adds an allowlisted-mailbox OAuth browser consent route, cookie-based bounded demo session, incremental Gmail pagination, CSV/XLSX reference extraction, attachment hashes/evidence holds and guarded outbox state. It does NOT grant real mailbox access without the owner completing OAuth consent.
- Test suites cover mocked HTTP/SQL plus existing synthetic browser rehearsals. True integration and operator UAT are separate gates.

## PRD requirement readback (51 / 51)
| PRD ID | State | Source/test locator | Unclosed acceptance boundary |
|---|---|---|---|
| VD-01 | SYNTHETIC_PASS | `api/workbench.js; browser-workbench` | Persistent live projection still separate |
| VD-02 | SYNTHETIC_PASS | `api/import-excel.js; excel-intake.test.js` | Real source validation and attachments partial |
| VD-03 | SYNTHETIC_PASS | `core/debit-triggers.js; case-engine.test.js` | 4 executable triggers not all taxonomy families |
| VD-04 | SYNTHETIC_PASS | `core/domain-rules.js; domain-rules.test.js` | Policies synthetic and not site-confirmed |
| VD-05 | SYNTHETIC_PASS | `core/workflow-runtime.js; scenarios-e2e.test.js` | Debit issuance MOCK only |
| VD-06 | PARTIAL | `core/gmail-oauth.js; db/004_gmail_approval.sql; db/006_gmail_case_audit.sql` | Explicit operator approval and atomic Gmail draft/approval audit implemented; real Gmail send still disabled and unverified |
| VD-07 | SYNTHETIC_PASS | `core/domain-rules.js; scenarios-e2e.test.js` | IMEI policies synthetic |
| VD-08 | SYNTHETIC_PASS | `core/workflow-runtime.js; scenarios-e2e.test.js` | Resolution externally simulated |
| VD-09 | PARTIAL | `core/agent-task-runtime.js; agent-task-runtime.test.js` | No production named reviewer RBAC |
| VD-10 | SYNTHETIC_PASS | `core/workflow-runtime.js; scenarios-e2e.test.js` | AP output MOCK; no AP reconciliation |
| VD-11 | PARTIAL | `core/domain-rules.js; assignment-routing.test.js` | Full vendor-country configuration not proven |
| VD-12 | PARTIAL | `core/domain-rules.js; domain-rules.test.js` | Rule precedence and effective-date production policy unverified |
| VD-13 | PARTIAL | `core/assignment-routing.js; assignment-routing.test.js` | Role-bound assignments not live |
| VD-14 | PARTIAL | `core/workflow-runtime.js; workflow-runtime-productivity.test.js` | Canonical durable stage journal not wired to UI |
| VD-15 | PARTIAL | `core/shared-case-events.js; trace-view.test.js` | Hosted source and model trace not end-to-end |
| VD-16 | SYNTHETIC_PASS | `core/weighted-productivity.js; workflow-runtime-productivity.test.js` | No actual productivity observations |
| VD-17 | PARTIAL | `api/agents.js; agent-gateway.test.js` | Live inference and provider budget unavailable |
| VD-18 | SYNTHETIC_PASS | `api/workbench.js; browser-journeys` | Synthetic replay and reset only |
| VD-19 | DEFERRED | `vendor-debit/core/weighted-productivity.js` | P1 vendor performance not live |
| VD-20 | DEFERRED | `api/model-admin.js` | P1 governed business-rule editing not closed |
| VD-21 | PARTIAL | `api/case-ledger.js; agent-task-runtime.test.js` | Synthetic persona vs production RBAC |
| VD-22 | PARTIAL | `api/model-admin.js; agent-gateway.test.js` | Live model fallback unverified |
| VD-23 | PARTIAL | `api/case-ledger.js; core/postgres-case-ledger.js` | ERP/vendor/AP real integrations intentionally deferred |
| VD-24 | PARTIAL | `api/model-admin.js; model-admin.test.js` | Admin state live consistency and credentials unverified |
| VD-25 | PARTIAL | `core/workflow-runtime.js; scenarios-e2e.test.js` | All dispute families not live |
| VD-26 | PARTIAL | `core/communication-index.js; core/postgres-case-ledger.js` | Real Gmail readback blocked on consent |
| VD-27 | PARTIAL | `api/import-excel.js; api/gmail-oauth.js` | Gmail authorized mailbox not connected |
| VD-28 | SYNTHETIC_PASS | `core/agent-contracts.js; agent-contracts.test.js` | Runtime tools not all agentic actions |
| VD-29 | PARTIAL | `core/agent-personas.js; agent-workflow.test.js` | Not nine independently executing live agents |
| VD-30 | PARTIAL | `core/agent-task-runtime.js; agent-task-runtime.test.js` | Durable cross-agent auto-execution not shown |
| VD-31 | PARTIAL | `core/agent-task-runtime.js; agent-task-runtime.test.js` | Live human identity and resume pending |
| VD-32 | PARTIAL | `core/postgres-case-ledger.js; postgres-ledger-contract.test.js` | Multi-task durable case graph not proven |
| VD-33 | PARTIAL | `core/postgres-case-ledger.js; db/005_synthetic_replay.sql; postgres-synthetic-replay.test.js` | Authenticated synthetic replay now persists journal, but full active workbench/agent projection is not live-integrated |
| VD-34 | PARTIAL | `core/agent-contracts.js; agent-contracts.test.js` | Role separation and durable retries incomplete |
| VD-35 | PARTIAL | `core/process-conformance.js; process-conformance-taxonomy.test.js` | Live journal drift monitoring not verified |
| VD-36 | PARTIAL | `api/agent-tasks.js; agent-tasks-api.test.js` | Real named-person worklist/SLAs not complete |
| VD-37 | PARTIAL | `core/communication-index.js; core/postgres-case-ledger.js` | Unified search across trade and task graph not implemented |
| VD-38 | PARTIAL | `api/workbench.js; browser-workbench` | Dashboard based on synthetic run projection |
| VD-39 | PARTIAL | `core/postgres-case-ledger.js; postgres-case-twin.test.js` | Persistent case-event twin query implemented; UI live projection and full financial/timing dimensions still outstanding |
| VD-40 | PARTIAL | `api/workbench.js; browser-workbench` | Supervisor live case inspection not complete |
| VD-41 | PARTIAL | `core/weighted-productivity.js; browser-workbench` | Durable event-based KPIs not unified |
| VD-42 | PARTIAL | `api/workbench.js; scenarios-e2e.test.js` | Full versioned output registry not persistent |
| VD-43 | DEFERRED | `api/excel-template.js; api/workbench.js` | P1 reports and scheduled exports deferred |
| VD-44 | PARTIAL | `vendor-debit/scripts/rehearse.cjs; scenarios-e2e.test.js` | Ten integrated E2E scenarios not all live |
| VD-45 | PARTIAL | `vendor-debit/tests/*.test.js; GitHub Actions` | Live security and concurrency negative tests pending |
| VD-46 | DEFERRED | `vendor-debit/demo/workbench.html` | UI redesign frozen by owner |
| VD-47 | PARTIAL | `PRD-CODE-TRACEABILITY.md; test registry` | Full live acceptance and owner sign-off pending |
| VD-48 | PARTIAL | `core/communication-index.js; unbounded-communications-ledger.test.js` | Gmail paging added; live mailbox test pending |
| VD-49 | PARTIAL | `core/postgres-case-ledger.js; db/001_unified_case_ledger.sql` | Case correlation under live concurrency unverified |
| VD-50 | PARTIAL | `db/001,003,004,005,006; core/postgres-case-ledger.js; core/gmail-oauth.js` | Synthetic replay and draft/approval case audits share ledger; full model/debit/AP live event convergence outstanding |
| VD-51 | PARTIAL | `unbounded-communications-ledger.test.js; Neon schema` | 1505 mock email cases tested; live soak/restart pending |

## Workstreams and next measurable gates
1. **Gmail authorization, owner action**: Set `GMAIL_ALLOWED_MAILBOX` to the exact dummy Gmail address as a production-only Vercel variable and redeploy. Owner visits `https://agenticexeclab.vercel.app/api/gmail-oauth/connect`, completes Google consent, then use session-authenticated inbox sync. Do not paste credentials into chat.
2. **Gmail live acceptance**: Check successful OAuth callback and refresh, live inbox intake, attachment metadata, strong-reference correlation across two messages, duplicate idempotency, intake hold, activity journal and controlled outbox. Verify on deployed commit, no live posting/settlement.
3. **Execution convergence**: Connect debit action events and agent/HITL tasks to the same canonical PostgreSQL journal; align work queue, case, twin, financial values and AP output readbacks. Current demo workbench is intentionally session-scoped.
4. **Security and readiness**: Separate roles and protected send approval, reliable audit after sending, live provider execution and fallback, real concurrency/restart and permissions. These gates are NOT met by CI mocks.
5. **Site validation and demonstration**: Confirm unknown Ingram rules/ownership, owner acceptance and non-production data only. No unsupported 200-user scale, OEM policies or 52% measured benefit claims.


## Final additive-backend and QA readback — 20 November 2026
- Gmail drafting and approval now run inside a single PostgreSQL transaction and append `GMAIL_REPLY_PREPARED` and `GMAIL_REPLY_APPROVED` to the same workspace/case event journal. A real, workspace-scoped `caseId` is mandatory. Approval still uses the temporary operator-token credential, not a production named-user IAM/RBAC claim. No mail has been sent.
- Migration `006_gmail_case_audit.sql` passed isolated migration validation and was applied to production. Independent Neon restricted-role readback verified `case_id` NOT NULL and the composite FK `(workspace_id,case_id) → vd_cases`. Preflight outbox count was **zero**, avoiding backfill ambiguity.
- [GitHub Actions 44738209143](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44738209143) and [44738304073](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44738304073): **240 / 240 native tests PASS; 0 FAIL**. Static asset copy gate reports 11 browser assets. Browser and synthetic rehearsal workflow gates passed. No public Gmail send or live API replay was exercised by these synthetic tests.
- Independent Neon physical QA: a **synthetic `qa_20261120` workspace** was used to transactionally create a case, replay snapshot and audit event using `vd_demo_runtime`. An independent later `SELECT` confirmed one replay, one linked event and no financial posting. Production demo workspace `demo` is not polluted by this sample. This verifies physical schema persistence, not the HTTP `SYNTHETIC_REPLAY` path or multi-worker conflict.
- Vercel production deployment API returned **402 `api-deployments-free-per-day`** on attempt to release the latest implementation. Last observed READY deployment served commit `cf83b415`. Do not claim the later features are accessible in production until a new READY deployment and HTTP readback.
- **External blockers unchanged:** `GMAIL_ALLOWED_MAILBOX` production variable not configured; Google mailbox owner has not granted consent; zero authorized Gmail connections; zero Gmail-ingested messages; Gmail outbound flag disabled; no live LLM credential or model invocation accepted; no named-user supervisor RBAC; site policy and 200-user load/UAT not validated. UI overhaul deferred. The table remains 51/51 enumerated with no artificial upgrades to VERIFIED.


## Final automated register verification — current run
- Exact source commit `43eeaf8ab863b423558ddccb574c21b1e3b997a5` executed in [GitHub Actions 44738790791](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44738790791): **242 / 242 native Node tests PASS, 0 FAIL**, 11 browser assets copied and verified, synthetic case rehearsals and browser checks PASS.
- New `prd-register-consistency.test.js` verified **51 unique PRD ID rows**, in exact VD-01 to VD-51 sequence, with source/test pointers and nonempty acceptance boundaries. State totals reconcile with the row set. The register continues to report **11 SYNTHETIC_PASS / 36 PARTIAL / 4 DEFERRED**, not 51 verified completions.
- No new Gmail consent, live Gmail intake/send, named-user RBAC, fully integrated UI/twin, live LLM inference or 200-user pilot proof was obtained; none is marked PASS. GitHub source CI is green but production Vercel release is blocked by the daily Hobby deployment quota (402).

## Counts
- SYNTHETIC_PASS: 11
- PARTIAL: 36
- DEFERRED: 4

## Production release readback after earlier quota failure — 20 November 2026
- Vercel's earlier explicit deployment API request returned 402 `api-deployments-free-per-day` and remains part of historical evidence. **Subsequently the GitHub integration automatically deployed commit `43eeaf8a` to a READY production deployment**, which contains the approval, live twin, replay and six-migration implementation. The latest register-only commit does not alter runtime behavior.
- Actual production custom domain `https://agenticexeclab.vercel.app/` returned **HTTP 200** with workbench HTML. `/api/case-ledger?health=1&verify=1` returned **HTTP 200**, `verified: LIVE_SCHEMA_QUERY`. These are successful **read-only release smoke checks**, not proof of full live authenticated replay or Gmail execution.
- `/api/gmail-oauth/connect` returned **HTTP 503** with `GMAIL_ALLOWED_MAILBOX_NOT_CONFIGURED`. This is the expected fail-closed result. **Owner action remains necessary**: set the exact dummy mailbox production environment variable, redeploy/recheck, and give one-time Google consent. No Google authorization was simulated or bypassed.
- Vercel's protected authenticated case-twin endpoint could not be exercised using the read-only URL-fetching connector (401 at fetch/protection stage), so **authenticated production GET/POST acceptance remains PENDING**. Gmail send remains disabled.

## OpenRouter credential and nine-agent inference checkpoint — 20 November 2026
- User confirmed creation of OpenRouter account/API key. Vercel production environment inspection confirmed `OPENROUTER_API_KEY` exists; key value was **not** retrieved, logged or exposed.
- Implemented `api/agents.js` default OpenRouter routing for all nine existing personas when the key is configured, with bounded 500-token responses, allowlisted production models, strict read-only JSON proposal schema, deterministic fallback, no tool/financial authority and operator-token requirement on the POST endpoint. Commit `1eed5252`.
- Added Vercel **Production** settings `AI_ENABLED=true`, `OPENROUTER_MODEL=openai/gpt-4o-mini`, `OPENROUTER_ENFORCE_MODEL_ALLOWLIST=true`, `OPENROUTER_MAX_TOKENS=500`. These require a new production deployment before activation. Each real model call may incur OpenRouter charges; usage and account-wide spending limits must be configured at the provider.
- **QA failure/rework retained:** first CI commit `d5b03d72` produced **243 PASS / 4 FAIL** due to old model-fixture identifiers and the new endpoint authorization behavior. Rework commit `1eed5252` preserves existing fixture tests and explicitly enables the model allowlist in production. Latest CI run and live authenticated model invocation are separate gates; do not claim inference PASS until observed.
- Current state: **OPENROUTER_CONFIGURED_SOURCE / LIVE_INFERENCE_PENDING**. Agent execution remains advisory and synthetic; no actual Ingram case content, debit or vendor email may be sent to OpenRouter until owner-approved data handling.

## Admin agent governance and quality diagnostics — 20 November 2026
- User requested administrator control of all nine named agents, model switching, master-prompt refinement, performance diagnosis and correction. Implemented /admin/models.html extension: primary/fallback model, enable/disable, bounded prompt addendum with version, revisioned publication with actor/reason, live synthetic test, audit history, run diagnostics and human scoring.
- Migration 007_agent_governance.sql prepared on isolated Neon branch and applied to production. Tables: vd_agent_config, vd_agent_config_history, vd_agent_runs, vd_agent_evaluations. No Redis dependency for new governance path.
- api/model-admin.js implements workspace-scoped atomic revision check, rollback, audit history, nine-agent validation, bounded prompt guidance, scored evaluation and latest 100 run records. api/agents.js now loads published model/prompt versions and persists outcome metadata, input SHA-256 digest, fallback reason and latency; no raw source text or provider key is stored in telemetry. Immutable safety instructions remain outside editable prompt addendum.
- Quality diagnosis requires human evaluation: 1–5 quality score, evidence grounding, policy compliance, usefulness and reviewer note. Review flags, latency and fallback counts indicate which agents need correction. A successful HTTP call is not evidence of a correct business recommendation; no autonomous prompt/model change is permitted.
- Admin currently accepts MODEL_ADMIN_TOKEN if configured, otherwise existing demo operator token; this is MVP shared-token access, NOT named-user RBAC. Dedicated admin credentials and real IAM remain gaps.
- Prior browser CI failed because the authenticated agent endpoint rejected an unauthenticated synthetic fixture; the fixture was corrected to inject a test-only operator token at its mock server boundary (commit 6f139561). Production endpoint remains protected.
- Acceptance pending: final GitHub CI, READY Vercel deployment, authenticated admin/model HTTP testing and human-rated live inference. No verified quality score exists until evaluated.

## Agent administration physical QA and release gate — 20 November 2026
- Production Neon migration 007 completed via isolated branch. Restricted runtime role independently confirmed SELECT/INSERT/UPDATE access to four governance tables.
- Transactional physical QA in separate workspace qa_agent_governance: inserted versioned config, change history, run telemetry and reviewer score. Same-transaction SELECT joined revision 1, QA actor, prompt version qa-1, score 3 and useful=false. This validates storage linkage, not live LLM quality.
- Added operator-controlled rollback: restore a prior complete model/prompt configuration as a **new** revision, retaining original history and concurrency check.
- Added explicit quality flags NEEDS_REVIEW for any recorded policy-safety failure, repeated evidence-grounding failure, mean human score under 3.5 with at least 3 reviews, or fallback rate at least 30% across at least 5 calls. Sparse evidence is INSUFFICIENT_RATED_EVIDENCE, not a green pass.
- CI investigation: native tests had 254 PASS, zero failures on earlier commit 3342ad70; browser-workbench synthetic fixture timed out waiting for agent fallback after endpoint authentication was tightened. Latest fixture isolates a deterministic UI fallback stub; API authentication and prompt application are covered by separate Node tests. Full CI and live browser QA still pending.
- Explicit Vercel production deployment attempt for latest governance code failed HTTP 402 api-deployments-free-per-day. Latest observed READY production deployment predates admin governance changes; do not claim the new panel is live.
- Remaining owner acceptance: configure dedicated MODEL_ADMIN_TOKEN for separate admin credentials (or implement named-user IAM), redeploy, authenticate to admin panel, execute synthetic OpenRouter test, human-rate real output, and test publish/rollback over HTTP. UI freeze applies to the main operational cockpit; only explicitly requested admin page was changed.

## Admin deployment smoke readback — 20 November 2026
- Automatic GitHub/Vercel integration produced READY deployment for commit 3342ad70 (versioned model/prompt admin, rollback, nine-agent quality UI). Production custom domain /admin/models.html returned HTTP 200 with expected AI Model Administration HTML. Latest diagnostic flag change and browser fixture repair are later commits and require a new READY deployment.
- Unauthenticated /api/model-admin was denied HTTP 401, correct fail-closed. Authenticated admin API, live OpenRouter inference, publish/rollback and evaluator write over HTTP remain **NOT TESTED** due absence of authorized admin token in this test harness.
