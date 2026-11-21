# Vendor Debit MVP — release-gate closure evidence (21 Nov 2026)

**Owner directive:** close all frozen PRD / role / model / integration release gates. **Verdict: PARTIAL — SOURCE & MODEL CONFIG VERIFIED, EXTERNAL ACCEPTANCE OPEN.** This document does not substitute CI for business UAT, nor override the frozen PRD. Changes remain on draft PR #16 and no production deployment/merge was performed.

## Verified model assignment

- Configuration physically **WRITTEN AND READ BACK** in **Neon project `mute-term-50687766`**, production branch `br-crimson-snow-bdxe207i`, workspace `demo`. Governed `vd_agent_config` revision **1**, `vd_agent_config_history` revision **1**, actor `ChatGPT Release Engineering`, **13 distinct agent keys**, prompt version `mvp-20261121-v1` for every agent. Postgres `md5(config::text)`: `e40d3926abcf2ce25e6d9bb35df9bf73` (readback fingerprint, not a secrecy control).
- Agent roster and source defaults: `vendor-debit/core/model-assignments.js`; `api/model-admin.js` now uses these 13 governed defaults, `api/agents.js` supports the verified model IDs in its enforced allowlist. Admin draft→test→publish→monitor→rollback workflow retained.
- **GPT-4.1** primary: evidence, dispute, policy_analysis, resolution_escalation, quality_control. **GPT-4.1 Mini** primary: intake, case_management, exposure_analysis, hitl_briefing, operations_intelligence, communication, debit_preparation, vendor_response.
- **Gemini 2.5 Flash via OpenRouter** fallback for five advanced agents. **GPT-4o Mini via OpenRouter** fallback for remaining eight. Each persona is proposal-only; deterministic engine and authorized human financial review remain authoritative. No additional API keys per agent.
- Source/default/allowlist tests verified by GitHub CI. **Billable live provider-inference success for every model is NOT VERIFIED**, although `OPENROUTER_API_KEY` is configured for Vercel Production; preview is not configured with that same key. Do not report a model as performance-qualified without real labeled-case QA.

## Live services and CI readback

| Gate | State | Evidence / qualification |
|---|---|---|
| 13 model assignments, prompts and guarded model fallback | **PASS: PHYSICAL DATABASE CONFIG** | Neon `demo` revision 1 and 13-row readback; 4 model IDs across primary/fallback; versioned history |
| Physical schema | **PASS: DIRECT DB READBACK / PARTIAL INTEGRATION** | Neon project has 14 `vd_*` tables, including case, task, Gmail and agent tables; target API-to-DB HTTP journey still unverified |
| Vercel function-count deployability | **PASS: PREVIEW AT EARLIER COMMIT** | Prior Vercel errors `exceeded_serverless_functions_per_deployment` (13 functions/12 Hobby limit) fixed by consolidating `/api/agent-personas` into `/api/agent-tasks?view=personas` with backward-compatible rewrite. Preview `dpl_7x5kyzCnPvAVCoqKprU5hyH7yPs8` at commit `2f261278...` READY. **Latest tested commit has not been deployed.** |
| Latest preview and live model / target API HTTP | **BLOCKED BY VERCEL QUOTA** | Explicit latest-preview attempt on 2026-11-21 returned HTTP **402 `api-deployments-free-per-day`**: over 100 API deployments in 24h, `retryAfter=86400`. Production unchanged. Do not treat prior READY preview as tested latest SHA. |
| Synthetic source test & Chromium | **PASS** | [GitHub run 44887909365](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44887909365), tested code `b62ec6d869690c680316a70dc8a0e1368ebfd117`: **307/307 Node tests; 26/26 workbench Chromium scenarios; original S1–S5, Admin/AI, correspondence/handoff journeys PASS; 7 headless rehearsals PASS**. CI includes 12-function compatibility route and model roster tests. |
| 200-user concurrency | **PASS: LOCAL SYNTHETIC HTTP ONLY; LIVE GATE OPEN** | [CI run 44887909365](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44887909365) executed 200 parallel synthetic virtual HTTP clients, **200 successes, 0 failures**, p50 **301.1ms**, p95 **366.7ms**, p99 **368.9ms**. Not 200 actual signed-in users, Neon throughput, Vercel capacity, Gmail or LLM concurrency. |
| Gmail OAuth consent, true inbound/outbound verification | **OPEN — USER/PROVIDER DEPENDENCY** | No `GMAIL_ALLOWED_MAILBOX` environment key in target project as inspected; Neon `vd_gmail_connections` count **0**. Google mailbox owner must complete OAuth consent; live send/receive cannot be self-certified. Source case-native draft/review/send logic and mock tests PASS only in CI. |
| Named-user SSO and region/vendor RBAC | **OPEN — PROVISIONING + IMPLEMENTATION** | Neon Auth production branch provides base URL/JWKS and email-password auth, but trusted origins are empty; application currently offers **demo-role tokens, not actual named-user identities**, and no verified country/vendor row-level scope. Never label role token as SSO. User must confirm IdP, named roles and region/vendor access matrix; integration and negative tests then required. |
| Independent five-question/30-second human UAT | **OPEN — INDEPENDENT HUMAN TEST** | Script `vendor-debit/tests/FIVE-QUESTION-HUMAN-UAT-20261121.md` ready; DOM/browser answers tested but **no independent 30s user comprehension measurement**. |
| Accessibility | **PASS: BROWSER SMOKE; EXTERNAL AUDIT OPEN** | Chromium checks 390px overflow, keyboard reachable controls, workspace accessible name, duplicate IDs, mobile role/navigation; **WCAG 2.2 AA / NVDA/VoiceOver audit not performed**. |
| Vendor-specific policies and real business procedures | **OPEN — OWNER VALIDATION** | V4 knowledge has original 55 A5 work definitions, proposed rules and exceptions; source is explicitly **not Ingram-validated SOP**. Need actual country/vendor policy examples and signoff before marking business correctness PASS. |
| Actual ERP/AP payment integration | **OUT OF MVP SCOPE** | Mock authorization and output adapter only; no real settlement, AP reconciliation or financial write. Not a missing release gate under frozen demo scope. |

## Decision and immediate dependencies

**Release status: NOT FULLY ACCEPTED.** Keep PR #16 as draft, unmerged, no production SHA promotion. The next latest-commit preview should be attempted only after Vercel quota resets or with an authorized plan upgrade. Once READY, prove the deployed SHA, authenticated PostgreSQL API, real OpenRouter call and its fallback outcome, Gmail consent/sync/send, and capture screenshots/results before promoting any external gate.

**Owner participation required:** approve Google dummy-mailbox connection through OAuth, supply actual vendor/country policy examples, nominate an independent UAT reviewer, and approve named-user identity provider / per-region-vendor access assignments. Vercel quota is a provider billing/timing restriction. No secret should be pasted into chat, GitHub or user-facing reports.

**Governance:** `vendor-debit/tests/UI-FROZEN-REQUIREMENTS-COVERAGE-20261121.md` and `vendor-debit/tests/PRD-COMPLETION-REGISTER-20261120.md` remain authoritative alongside frozen PRD §§27–28; append this readback rather than overwriting historical test results.


## Gmail OAuth reconciliation — 2026-11-21, owner named mailbox

**Owner-supplied demonstration mailbox:** `darsh.testmail@gmail.com`. Prior Google Cloud OAuth work **already completed**: Gmail API enabled, external Testing consent configured, demo account included as test user, Web OAuth client created, Gmail read/send scopes and `https://agenticexeclab.vercel.app/api/gmail-oauth/callback` redirect configured; OAuth client ID and secret already encrypted in Vercel **Production**. Do not request another Google Cloud client setup.

**Action actually completed in this follow-up:** created and read back `GMAIL_ALLOWED_MAILBOX` for `darsh.testmail@gmail.com`, encrypted in Vercel for Production, Preview and Development. Existing secrets and authorization scopes were not overwritten or exposed.

**Database readback:** Neon `mute-term-50687766` `vd_gmail_connections` has **0** rows; mailbox-specific lookup has **0** rows; `vd_gmail_oauth_states` has **0** rows (no started or completed callback persisted in this target); demo workspace `vd_messages` count **0**. Thus a functioning mailbox refresh token is **not present in this database**. This does not contradict that Google Cloud OAuth was provisioned earlier; Cloud console setup and subsequent browser consent/token persistence are distinct steps. It also does not prove the account owner never clicked a consent screen in a different environment.

**Operational limitation:** Vercel env changes take effect on *new* deployments, not previously built functions. The most recent production build is an older main SHA; feature preview at `2f261278...` is READY but OAuth client ID and secret were previously scoped to Production only. A prior explicit attempt to deploy latest feature SHA was blocked by Hobby-plan API deployment quota (HTTP 402). Do not claim the new mailbox allowlist is active on a running server, nor claim live Gmail sync/send passes.

**User's next action once a correctly configured deployment is READY:** sign in to this Gmail account through the application's existing `/api/gmail-oauth/connect` entrypoint, approve read-only + send scopes once, and inspect the server-side `vd_gmail_connections` record. **No password, OAuth client secret or token should be supplied in chat.** Real outbound sending remains subject to a separate, human-approved draft and provider confirmation; `GMAIL_OUTBOUND_ENABLED` was not enabled by this mailbox-registration action.
