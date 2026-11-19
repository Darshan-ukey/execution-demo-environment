# Execution Lab — process-first Vendor Debit workspace acceptance
Date: 2026-11-19 IST. Owner-authorized visual phase after backend feature closure.

## Final tested source checkpoint (supersedes earlier QA snapshot below)
- **GitHub Actions run #258 SUCCESS**, feature commit e13d8d2eec1c735de5013615c13bfa82ea684c46: https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44562606352
- Native Node tests **163/163 PASS**, no failures.
- Headless business rehearsals **7/7 PASS**.
- Original Chromium journeys **8/8 PASS** (S1–S5 5/5 and Admin/AI/Routing 3/3).
- Process-first workspace Chromium **10/10 PASS**, including **390px mobile responsive**. Zero browser page errors.
- Evidence artifact: https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44562606352/artifacts/14549023507.
- Responsive QA confirmed the fixed mobile navigation: no horizontal page overflow at 390px. The layout uses bounded mobile navigation tracks, not hidden page overflow.
- After the tested code snapshot, only documentation/evidence updates were made. PR merge and production HTTP readback remain distinct acceptance gates.

## Implementation footprint (no parallel monetary engine)
- Root app: vendor-debit/demo/workbench.html / workbench.css / workbench.js. Existing mvp1-integrated.html unchanged and retained for historical regression.
- API: api/workbench.js, stateless replay of bounded synthetic actions against existing vendor-debit/core/workflow-runtime.js, demo-orchestrator.js, shared-case-events.js, domain-rules.js and weighted-productivity.js. No user/case database or actual vendor/ERP/AP posting.
- Source: seven documented synthetic records (S1–S5, pricing P1, return R1). Bounded synthetic structured JSON import for an eighth case; no PDF/OCR parser.
- Experience: case queue, search/region/exception filters, current workstep and next permitted action, six-stage executed process flow, conditional dispute branch, supervisory HITL only on control-triggered exceptions, evidence grid and IMEI, owner/reassignment, source revision, AP-ready JSON export, case and aggregated process twin, four named agent personas, forecast lab.
- Source controls: original IMEI/source fields remain visible even when the current normalized case revision changes. Missing vendor confirmation becomes a clearly labelled *synthetic correction*, not a fabricated original vendor document.
- External UX research: vendor-debit/PROCESS-WORKSPACE-RESEARCH-AND-DESIGN-20261119.md (ServiceNow/Pega lifecycle and supplier-side debit note).

## Latest fully completed code QA prior to responsive-layout addendum
- **GitHub Actions run #240 SUCCESS**: https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44560886158 at feature commit 9fefd33496e8ea8bc65bb2e94e97783de28e22c2.
- **163/163 Node native tests PASS** (0 failures/skips).
- **Seven of seven headless business rehearsals PASS**, independent of the UI.
- **Original S1–S5 Chromium regression 5/5 PASS + original Admin/AI/Cockpit/Twin/evidence regression 3/3 PASS**.
- **New process-first Chromium workspace journeys 9/9 PASS**: routine flow without review, S1 AP handover, S2 IMEI dispute + correction/resubmit + HITL, S3 partial exposure, S4/S5 source/policy correction, event-backed twin replay, weighted productivity recalculation, four named agents, JSON import with XSS-like untrusted vendor content. Zero browser page errors.
- New screenshots and JSON results attached in run artifact: https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44560886158/artifacts/14550295574.
- HTML/JS syntax validation and credential scan pass. UI test uses an HTTP server wired to the **actual API handler**, not a stubbed outcome engine.

## Responsive QA addendum
- A new 390px Chromium layout gate detected **65px horizontal overflow** (document width 455px vs viewport 390px) caused by the old width:100% navigation button geometry. The test pinpointed overflowing main-nav buttons.
- CSS fix: mobile navigation has explicit fixed 36px tracks; active shortcut labels hidden only in phone layout; narrower viewport hides the wordmark if necessary.
- **Resolved and independently verified in run #258.** A mobile screenshot is included in the test artifact.

## Acceptance limitations
- All supplier, region/country and threshold rules are explicitly **SYNTHETIC**, not authenticated Ingram/OEM policy.
- UI simulated persona selection is **not** named-user identity or authorization. Case action logs exist only in browser memory and are recomputed server-side from fixtures per request. Browser refresh resets the case. No multi-user persistence or concurrent-user test, per owner deferral.
- No live OpenRouter or real Redis model-admin testing, real vendor outbound communication, real ERP/AP posting, financial settlement, scanned document/OCR ingestion or genuine Atlas process-definition adapter.
- Live provider credentials must be newly configured in the user's Vercel project, with protective auth/rate/spend controls; no chat-exposed key reused.
- Vercel READY only confirms build; final alias/GET API readback and owner visual acceptance remain separate gates.


## Post-merge release readback and external blocker — 2026-11-19
- PR #14 MERGED to main with squash commit c5f80373f36dd52e7a0f42dd2f7a7fa4507e925b: https://github.com/Darshan-ukey/execution-demo-environment/pull/14.
- Final acceptance: GitHub Actions run #258 SUCCESS, 163 native tests, 7 headless scenarios, 18 Chromium journeys (8 legacy and 10 new including mobile), zero browser page errors; screenshot artifact https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44562606352/artifacts/14549023507.
- Target production Vercel alias agenticexeclab.vercel.app still maps to older READY deployment dpl_D6sdWAF1cZxuiMFAqxssJot2Jpto at commit 8d3e8fcb757e0dfb5dd29d80f60b5c5f0bcc75e4, not the merged interface.
- Explicit production deployment request for reviewed main commit c5f80373 was rejected with HTTP 402 api-deployments-free-per-day (over 100 deployments/day; retryAfter 86400 seconds). No release build was created and no live workbench claim is made.
- No CLI fallback was available with a linked local project and credentials. Do not promote an older preview containing an untested commit.
- After quota permits: deploy the exact reviewed main commit or a docs-only descendant to project execution-demo-environment, target production, then verify alias commit/READY, hosted root HTML and /api/workbench GET response. Mark production released only after that readback.
- No exposed or new OpenRouter credential was used, stored or committed. Live provider/Redis and owner visual UAT remain independently pending.
