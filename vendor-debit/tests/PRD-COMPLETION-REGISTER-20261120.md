# Vendor Debit — PRD Completion & Testing Register
Canonical PRD: `PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md` v1.2.
Admin governance runbook: [AGENT-GOVERNANCE-OPERATIONS.md](../AGENT-GOVERNANCE-OPERATIONS.md).
Checkpoint: 2026-11-20. This register distinguishes code, synthetic verification, live service proof and external acceptance.

Status semantics: **SYNTHETIC_PASS** = implemented and verified in synthetic Node/browser suite only; **PARTIAL** = meaningful implementation but one or more specified criteria unverified; **DEFERRED** = intentionally outside this demonstration or owner-frozen; **OPEN** = not implemented. NONE of these statuses asserts enterprise production acceptance.

## Final owner-directed source QA and deployment readback — 2026-11-20
- **GitHub HEAD source tested:** commit `61058e907fb68afd53a4de7c3de24aa66aa0580f`; [Actions run 44764370600](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44764370600) **SUCCESS**, **275/275 Node tests PASS, zero failures**, 39 runtime JS modules syntax/build checked, 11 static assets, 3 HTML entries, seven synthetic lifecycle rehearsals and admin/workbench browser checks PASS. Previous failures and corrections remain in GitHub history and register.
- **51 requirement rows / ten A–J scenarios:** verified and reconciled against canonical PRD v1.2; **11 SYNTHETIC_PASS, 36 PARTIAL, 4 DEFERRED**. These are NOT 51 accepted product features. PRD-to-code VD-24 mismatch was corrected.
- **Admin governance:** dedicated `MODEL_ADMIN_TOKEN` configured only in Vercel Production, separate from demo operator. Nine named advisory agents, model/fallback settings, prompt versions, dry-run of unsaved edits, per-version reviewer/QA statistics, quality flags, compare-and-swap publication, version bump enforcement and audited rollback are implemented and source tested. Actual billable OpenRouter response and authenticated production admin workflows **not verified**.
- **Durable journal:** synthetic-only `RUN_AGENT` route writes proposed/completed/held tasks to the canonical PostgreSQL event journal with idempotent keys and HITL on provider or schema failure. Case twin includes provenance-labeled synthetic finance; versioned AP/vendor output registry stays NOT_POSTED/unsent until a corresponding external event. These are source/synthetic tested, not production browser/API accepted.
- **Physical Neon QA:** migrations 001–007, restricted runtime role, isolated agent-config/run/reviewer readbacks, exact one winner from two simultaneous optimistic revision writes and a synthetic AP/vendor output packet remaining `NOT_POSTED`/`EXTERNAL_UNCONFIRMED`/`PENDING_APPROVAL`. No 200-user load or high-volume physical Gmail test completed.
- **Production smoke:** `/admin/models.html` HTTP 200, `/api/case-ledger?health=1&verify=1` HTTP 200 `LIVE_SCHEMA_QUERY`; Gmail connect HTTP 503 `GMAIL_ALLOWED_MAILBOX_NOT_CONFIGURED` (expected fail-closed). Last observed READY Vercel SHA `4736b184`, **older than source HEAD**. Explicit deployment of HEAD `61058e90` FAILED with Vercel **402 `api-deployments-free-per-day`**. New features cannot be represented as live yet.
- **Blocked external acceptance:** demo Gmail allowlist/OAuth/real inbox ingestion and outbound test, actual authenticated OpenRouter inference, named-user role separation and 200-user concurrency, live case/worklist/twin/output UI convergence, human site policy verification and owner UAT. No financial posting, actual vendor acceptance or settlement was executed.

**Closure decision:** Source CI/Neon QA **PASS in tested scope**. **Full PRD NOT ACCEPTED; production release and live E2E gates remain open**. Maintain these blockers rather than repeatedly restarting completed synthetic work.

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
| VD-17 | PARTIAL | `api/agents.js; api/model-admin.js; agent-gateway.test.js; agent-admin-candidate.test.js` | OpenRouter key/config and guarded proposals implemented; actual authenticated live inference not yet observed |
| VD-18 | SYNTHETIC_PASS | `api/workbench.js; browser-journeys` | Synthetic replay and reset only |
| VD-19 | DEFERRED | `vendor-debit/core/weighted-productivity.js` | P1 vendor performance not live |
| VD-20 | DEFERRED | `api/model-admin.js` | P1 governed business-rule editing not closed |
| VD-21 | PARTIAL | `api/model-admin.js; api/case-ledger.js; agent-admin-candidate.test.js` | Dedicated admin credential now configured; named-user RBAC and operator identity remain unverified |
| VD-22 | PARTIAL | `api/model-admin.js; api/agents.js; model-admin.test.js` | Versioned nine-agent model/fallback administration tested; actual provider fallback and spend acceptance pending |
| VD-23 | PARTIAL | `api/case-ledger.js; core/postgres-case-ledger.js` | ERP/vendor/AP real integrations intentionally deferred |
| VD-24 | PARTIAL | `core/workflow-runtime.js; scenarios-e2e.test.js; vendor-debit/scripts/rehearse.cjs` | Direct debit STP and vendor acceptance tested with synthetic S1; persistent production replay and real vendor consent unverified |
| VD-25 | PARTIAL | `core/workflow-runtime.js; scenarios-e2e.test.js` | All dispute families not live |
| VD-26 | PARTIAL | `core/communication-index.js; core/postgres-case-ledger.js` | Real Gmail readback blocked on consent |
| VD-27 | PARTIAL | `api/import-excel.js; api/gmail-oauth.js` | Gmail authorized mailbox not connected |
| VD-28 | SYNTHETIC_PASS | `core/agent-contracts.js; agent-contracts.test.js; durable-agent-coordinator.test.js` | Nine bounded versioned contracts tested and enforced for synthetic task execution; extended role/tool integration pending |
| VD-29 | PARTIAL | `core/agent-personas.js; api/agents.js; agent-workflow.test.js` | Nine executing-advisory personas defined; PRD specialist Debit Preparation, Response Interpreter, Resolution and Quality Monitor remain non-distinct; no all-agent live runs |
| VD-30 | PARTIAL | `core/durable-agent-coordinator.js; core/agent-task-runtime.js; durable-agent-coordinator.test.js; case-ledger-agent-run.test.js` | Synthetic RUN_AGENT persists task completion or HITL with idempotency; automatic multi-agent downstream scheduling/live browser path pending |
| VD-31 | PARTIAL | `core/agent-task-runtime.js; core/postgres-case-ledger.js; agent-task-runtime.test.js` | HITL approve/resume tested and journaled; named supervisor identity and live user-to-agent loop pending |
| VD-32 | PARTIAL | `core/postgres-case-ledger.js; core/durable-agent-coordinator.js; postgres-ledger-contract.test.js` | Durable case snapshot supports multiple tasks, synthetic run and vendor email; cross-workstream parallel graph not end-to-end verified |
| VD-33 | PARTIAL | `core/postgres-case-ledger.js; core/durable-agent-coordinator.js; db/005_synthetic_replay.sql` | Synthetic workflow replay, agent and human task records now share PostgreSQL events; live client/UI event convergence pending |
| VD-34 | PARTIAL | `core/agent-contracts.js; api/case-ledger.js; api/model-admin.js; agent-admin-candidate.test.js` | Dedicated model-admin credential and deterministic financial authority enforced; named-user RBAC, permission delegation and live retry proofs pending |
| VD-35 | PARTIAL | `core/process-conformance.js; api/model-admin.js; agent-admin-candidate.test.js` | Process conformance and per-agent grounding/safety/fallback quality flags tested; continuous live drift monitoring pending |
| VD-36 | PARTIAL | `api/agent-tasks.js; agent-tasks-api.test.js` | Real named-person worklist/SLAs not complete |
| VD-37 | PARTIAL | `core/postgres-case-ledger.js; live-ledger-projections.test.js` | Workspace-scoped search now includes cases, business references, Gmail IDs/attachments and task snapshots; live multi-domain search readback pending |
| VD-38 | PARTIAL | `api/workbench.js; browser-workbench` | Dashboard based on synthetic run projection |
| VD-39 | PARTIAL | `core/postgres-case-ledger.js; postgres-case-twin.test.js; db/005_synthetic_replay.sql` | Source-faithful persisted events/tasks and explicitly synthetic money snapshot available; operator workbench still not on live projection |
| VD-40 | PARTIAL | `admin/models.html; api/model-admin.js; browser-admin-ai.cjs` | Agent admin revision, prompt quality and audit inspector available; consolidated named-user case supervisor inspector not yet verified |
| VD-41 | PARTIAL | `core/weighted-productivity.js; browser-workbench` | Durable event-based KPIs not unified |
| VD-42 | PARTIAL | `core/postgres-case-ledger.js; postgres-output-registry.test.js; db/005_synthetic_replay.sql` | Versioned synthetic AP output and approved/vendor correspondence registry implemented; live authenticated API/actual post boundaries pending |
| VD-43 | DEFERRED | `api/excel-template.js; api/workbench.js` | P1 reports and scheduled exports deferred |
| VD-44 | PARTIAL | `vendor-debit/scripts/rehearse.cjs; scenarios-e2e.test.js; durable-agent-coordinator.test.js; unbounded-communications-ledger.test.js` | Ten PRD scenarios mapped to synthetic/component evidence below; ten complete live browser-API-PostgreSQL journeys not yet passed |
| VD-45 | PARTIAL | `vendor-debit/tests/*.test.js; agent-admin-candidate.test.js; durable-agent-coordinator.test.js; GitHub Actions` | 270/270 tests last verified plus isolated Neon optimistic concurrency PASS; real model failures, physical load and user RBAC negatives still open |
| VD-46 | DEFERRED | `vendor-debit/demo/workbench.html` | UI redesign frozen by owner |
| VD-47 | PARTIAL | `PRD-CODE-TRACEABILITY.md; test registry` | Full live acceptance and owner sign-off pending |
| VD-48 | PARTIAL | `core/communication-index.js; unbounded-communications-ledger.test.js` | Gmail paging added; live mailbox test pending |
| VD-49 | PARTIAL | `core/postgres-case-ledger.js; db/001_unified_case_ledger.sql` | Case correlation under live concurrency unverified |
| VD-50 | PARTIAL | `core/postgres-case-ledger.js; core/durable-agent-coordinator.js; core/gmail-oauth.js; postgres-output-registry.test.js` | Shared case ID joins synthetic financial replay, task journal, Gmail draft/approval and output metadata; real mailbox and full live agent workflow pending |
| VD-51 | PARTIAL | `unbounded-communications-ledger.test.js; db/001_unified_case_ledger.sql; Neon QA transaction evidence` | 1,505 mock incremental messages, 240 batch messages and isolated PostgreSQL config race tested; live 1,500-email load and restart/soak unverified |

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

## PRD v1.2 feature-completeness audit — canonical run 2026-11-20

**Conclusion: source implementation is materially advanced, but full P0 acceptance is NOT CLOSED.** All 51 requirement IDs are present exactly once above. The table's statuses remain scoped to their original definitions: 11 synthetic-pass, 36 partial and 4 deferred; no mocked test is mislabeled live acceptance. Corrected the earlier misaligned VD-24 row: VD-24 is **direct debit STP**, not model administration.

### Ten mandatory VD-44 acceptance scenarios — evidence versus actual live coverage
| Scenario | PRD route | Existing executable evidence | Current proof | Unclosed gate |
|---|---|---|---|---|
| A | Vendor-confirmed direct debit STP | `scenarios-e2e.test.js` S1; `rehearse.cjs` S1 | SYNTHETIC_PASS | Real/persisted vendor-accept event through same live case |
| B | Shortage discrepancy | `scenarios-e2e.test.js` S1 | SYNTHETIC_PASS | Live source/evidence and journal round trip |
| C | IMEI disagreement → HITL → resume | `scenarios-e2e.test.js` S2; `agent-task-runtime.test.js` | SYNTHETIC_PASS | Named reviewer and persisted browser restart |
| D | Vendor rejection / request evidence / resubmit | `scenarios-e2e.test.js` S2; `rehearse.cjs` | SYNTHETIC_PASS | Real correspondence authorization/ingestion |
| E | Partial acceptance | `scenarios-e2e.test.js` S3 | SYNTHETIC_PASS | Persistent open-value exposure and AP output readback |
| F | Vendor-country rule differences | `rehearse.cjs` P1/R1; `domain-rules.test.js` | SYNTHETIC_PASS | Site-owned effective rules validation |
| G | Duplicate / missing evidence HOLD | `scenarios-e2e.test.js` S4/S5; `unbounded-communications-ledger.test.js` | SYNTHETIC_PASS | Production case dedupe, review and evidence custody |
| H | Multi-email same-case correlation | `unbounded-communications-ledger.test.js` (1505, 240) | MEMORY/MOCK_PASS | Live Google OAuth and repeated mailbox sync |
| I | Agent failure, retry, HITL escalation | `durable-agent-coordinator.test.js`; `case-ledger-agent-run.test.js` | MOCK_POSTGRES_PASS | Authenticated live worker, retry/recovery and provider failure |
| J | Supervisor trace, output/AP boundary | `scenarios-e2e.test.js`; `postgres-case-twin.test.js`; `postgres-output-registry.test.js` | SYNTHETIC/MOCK_PASS + PG_SCHEMA | Same live case → twin → AP export in browser |

### Execution/testing evidence added in this run
- **CI:** [run 44762792127](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44762792127) PASS **270 native tests / 0 failures**, seven synthetic lifecycle rehearsals and browser journeys. Later hardening commits are separately verified before promotion; do not infer production deployment from CI.
- **Real PostgreSQL:** Neon migrations **001–007** present. Isolated `qa_agent_governance` readback linked model config revision, history, run and score. `qa_parallel_20261120`: two simultaneous compare-and-swap updates returned **one winner, zero second writer; revision 1**. `qa_output_20261120`: linked replay/outbox readback returned **NOT_POSTED**, **EXTERNAL_UNCONFIRMED**, **PENDING_APPROVAL**. These are physical SQL QA, not authenticated HTTP/200-user load tests.
- **Admin:** dedicated `MODEL_ADMIN_TOKEN` was generated securely and configured in Vercel Production (value not disclosed). Test-before-publish candidate prompt/model route, version comparison, reviewer score, quality flag and audited rollback are implemented; live provider inference and authenticated prod admin write/readback still pending.
- **Durable agent execution:** POST `/api/case-ledger` `RUN_AGENT` works only for persisted synthetic replays, uses the existing task and case event journal, records idempotency, escalates failed/schema-invalid advisory outputs to HITL, never posts financial transactions. Live HTTP journey remains unverified.
- **Output registry and search:** authenticated case ledger now supports `view=outputs` and `view=twin` with explicit simulated financial provenance; search spans document references and task state. Live API assertions pending.
- **Release blocker:** latest observed READY Vercel deployment was `4736b184`, older than the new backend/test commits. Explicit production deploy requests previously hit HTTP 402 Hobby daily quota. Require a new READY SHA readback before calling current features live.
- **External dependencies:** Gmail `GMAIL_ALLOWED_MAILBOX` still absent; OAuth consent and live mailbox intake unperformed; OpenRouter key is present but no verified authenticated live model response; human IAM, regional/vendor policy sign-off, 200-user load, UI freeze and AP/ERP production integrations remain outside this run.

**Ownership and completion verdict:** Source-level verification improved, but the complete PRD **cannot be marked ACCEPTED** until external consent, role identity, browser/HTTP/live PostgreSQL convergence, real model inference and owner UAT pass. The deferred statuses include P1 deliverables and owner-frozen main UI. Never promote these using synthetic or SQL-only evidence.
