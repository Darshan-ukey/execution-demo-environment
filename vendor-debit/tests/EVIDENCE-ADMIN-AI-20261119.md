# QA evidence — VD-24 admin / VD-17 Case 360 AI investigation / VD-13 routing
Date: 2026-11-19 · Synthetic-only · Target: Node 22, Chromium on Ubuntu 24.04

## Verified source and CI
- Test SHA: `793fbd2fd4b9b532222f16928780e5d78c715b44` (QA branch from current main; docs trigger only).
- GitHub Actions run: https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44539367563
- Job: `135613250756`; conclusion SUCCESS.
- Native `npm test`: **94 passed / 0 failed / 0 skipped**.
- Existing S1–S5 Chromium: **5 passed**, no page errors; same engine and financial invariants from previous suite.
- New Chromium journey: **3 passed** — `ADMIN_MODEL_SWITCH_TEST_HEALTH`, `CASE360_AI_HITL_FALLBACK`, `ROUTING_OVERRIDE_CASE360` — all zero page errors.
- Evidence artifact: https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44539367563/artifacts/14536264700
- New screenshots: `admin-models.png`, `case360-ai-investigation.png`, `case360-ai-fallback.png`. Original S1–S5 screenshots are retained.
- Browser static checks: integrated HTML, original index and admin HTML inline JavaScript syntax PASS; demo credential grep PASS.

## Precisely verified
1. Admin UI renders published agent assignments, changes a model/fallback, publishes a reasoned revision, reads audit history, invokes synthetic test and renders aggregate health. Browser test uses mock admin HTTP server (not real Redis).
2. Native tests cover admin bearer authorization, atomic Redis EVAL command and conflict detection, gateway selection and bounded fallback, disabled agent and offline fallback, privacy-safe health command. Redis/LLM HTTP calls are mocked.
3. Case 360 passes synthetic case/evidence IDs to a same-origin API and renders AI summary/findings/actions as text, not trusted HTML. Browser test verifies no script/IMG execution, model provenance, guidance acknowledgement, stale guidance invalidation after case transitions, no implicit debit issue and deterministic fallback when unavailable.
4. Routed S2 owner and queue are visible; synthetic supervisor override updates Case 360 view.

## Not yet verified / gate still open
- Real Gemini or OpenRouter invocation; no provider credentials provided.
- Real Upstash Redis persistence/atomicity across instances; no configured Redis endpoint or token.
- Named-admin identity, operational role access, throttling/cost enforcement, live hosted API route and true end-to-end deployment authentication.
- Multi-user case persistence and real ERP/AP integrations intentionally outside synthetic MVP.
- App admin token remains a demo-only shared bearer value and cannot qualify as role-based control for 200 operators.

## Deployment checkpoint
- Vercel project `ingram-vendor-debit-mvp` created with Vercel authentication enabled for all deployments and AI disabled by default.
- Production deployment `dpl_3JHtAK99BhreGSVBfgnjGUbL7jn1` reached READY at Git commit `c66d5e8f9de68ade88671cdd2490c268d17fe2c2`. Build READY is **not** an HTTP/browser smoke test. Do not mark G3 or the live agent gate VERIFIED on build state alone.
