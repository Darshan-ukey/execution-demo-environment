# Current evidence — Ingram Vendor Debit synthetic MVP incremental acceptance
Date 2026-11-19 (IST). This file supersedes earlier QA PENDING statements for the *automated scope only*, not the live/provider gates.

## Latest verified implementation snapshot
- GitHub Actions **run #159**, job `135623690711`: https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44542335510
- QA commit: `b01a4ab142ebb829ab9bf014733448f0566191f0` (QA trigger branch from main, plus regex correction test-only commits).
- Node 22 native `npm test` **113/113 PASS**, no failures/skips.
- Chromium S1–S5 **5/5 PASS**; extended Admin / Case 360 AI / routing + cockpit / twin / source-evidence **3/3 PASS**; **0 page errors**.
- HTML syntax validation (original, integrated and admin) PASS; demo credential scan PASS.
- Screenshot + results artifact: https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44542335510/artifacts/14539322266 (11 files, 3.3 MB).

## Implementation cross-check
- **VD-24 AI admin:** Four agent assignments, primary + fallback model, enable/disable, synthetic test, privacy-safe health counter, shared Redis revisioned publish and audit trail. Bearer-token and mock Redis/Gemini/OpenRouter tests pass; production Redis/identity/provider not tested.
- **VD-17 agent assistance:** Read-only Case 360 AI findings, evidence references, model attribution, mock-provider HTML/XSS safety check, explicit guidance acknowledgement/rejection, stale response detection, deterministic no-action fallback. Financial lifecycle state remains unchanged by guidance.
- **VD-01 operating queue:** region, country, vendor, owner, status, age and exposure filters; owner override and re-derivation from case state, visible filtered counts and next action; no external task store.
- **VD-15 digital twin:** event-driven previous/next and row-selected replay; immutable before/after event-state inspection, source evidence and process event aggregation. No invented historical monetary snapshot.
- **VD-07 evidence:** vendor/return/device IMEI comparison S2 and missing vendor confirmation S4 with case-source references; existing domain matcher remains authoritative.
- **VD-13 routing:** country fallback, exact-vendor precedence, supervised override, queue projection; missing/conflicting routing covered natively, not yet explicitly as a separate browser journey.
- Original S1–S5 engine workflow, mocked vendor outcomes, partial financial balance invariants and AP-ready boundary retain regression PASS.

## Important limitations (not VERIFIED)
1. **Vercel live provider / model admin:** A protected Vercel project and build exist, but no `GEMINI_API_KEY` or `OPENROUTER_API_KEY` has been entered, `AI_ENABLED=false`, and no Upstash Redis env/credentials or `MODEL_ADMIN_TOKEN` are configured. No live provider handshake, Redis read/write or published model change has run.
2. **API security:** SSO deployment protection enabled; per-user admin identity and request throttling, spend quotas, resilient provider telemetry still needed before public access or 200-user pilot.
3. **Domain completeness:** Intake document normalization, pricing/return triggers, resolution breadth, actual source-custody, approval identity/roles, multi-user persistence, weighted productivity scenarios and process-twin causal attribution remain partially implemented.
4. No real Ingram policy, debit posting, vendor transmission, financial clearing or AP reconciliation is claimed.
5. Browser and model HTTP test servers are synthetic mocks; 8 passing Chromium journeys are not live production UAT.

## Reproducibility
`npm test` for native units and `node vendor-debit/tests/browser-journeys.cjs` plus `node vendor-debit/tests/browser-admin-ai.cjs` after Playwright Chromium installation. Evidence files live at `vendor-debit/tests/browser-evidence/` in the GitHub Actions artifact, not in runtime source.

## Final protected Vercel deployment checkpoint
- Project: `ingram-vendor-debit-mvp` (`prj_sJykAyD8n6l9J1HJo7rShBVsfokq`).
- Production URL: https://ingram-vendor-debit-mvp.vercel.app/ (deployment-protected; Vercel-authenticated access required).
- Latest recorded deployment: `dpl_75gFstFkyBhNbmkuoibEZzn2tYL1`, Git commit `fc7a60d342899b6e584f7ff5ffa1830c2da2d334`, **READY**, build output completed successfully.
- Node engine pinned to `22.x` to align with the CI runner; latest build logs contain no drifting-engine warning.
- Protected build availability is verified. An authenticated live HTTP route, real provider request or persisted Redis model change **was not executed** and remains blocked on configuration/access.
