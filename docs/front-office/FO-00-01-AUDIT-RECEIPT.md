# FO-00 / FO-01 — baseline audit and reconciliation receipt
2026-12-16 | frozen baseline 779ce6560229696cf5bcad295b77beea81b45301
Scope: targeted source-level audit of the current lifecycle, agent, data, and integration paths; not a fresh test run or complete repository tree inventory. Public-safe summary only. Do not store restricted source text or rules here.

## FO-00 component dispositions
| Component (paths relative to vendor-debit unless stated) | Observed source at baseline | Disposition / next package |
|---|---|---|
| CAPABILITY-REGISTER-20261210.md; FRONT-OFFICE-CHAT-CROSSWALK-20261211.md; LIFECYCLE-SCENARIOS-20261210.md | LC-01–37, FO-D01–12, ten families, 30 prepared cases | REUSE; add four FO route variants without deleting families; FO-02 |
| core/lifecycle-model.js fo/foFacts/foChecks/submitFo/erpAttempt/foReceipt | FO-3; checks date order, cap/version, exact money, source-to-prepared completeness, PDF presence; receipt generated within case; generic advance | EXTEND rule/applicability and action selection; FO-04/08; keep cap/RTV/retry |
| core/lifecycle-mail.js read/check/apply | email reader with fixed local vendor/product/reseller price list, new request type assigned, sales derived from approved quantity | EXTEND to database-resolved vendor/programme/current state; separate commercial reference from sales, no implied real sale; FO-03/06 |
| core/lifecycle-mail-ai.js read/validate/crossCheck | email-only prompt, limited fields, 50 line output cap; fallback rule-reader, exact quote checks | EXTEND typed document/line extraction, explicit provenance, configurable prompt and batching; FO-05/06 |
| core/lifecycle-extraction.js | fixture reference typed extraction/field validation | REUSE validators and contracts; extend to nonfixture reference and source evidence; FO-05/06 |
| core/lifecycle-gmail.js | fixture-match and nonfixture intake branches; registered vendor resolution partly fixture-bound | EXTEND dynamic routing; no scenario trigger; FO-06 |
| core/lifecycle-intake.js, core/gmail-session.js, api/gmail-oauth.js | authorized sender and session, existing message flow | REUSE, VERIFY actual consent; FO-06 |
| core/lifecycle-store.js intakeEmail/extractSource/sendClarification/act | PostgreSQL source + attachment metadata, guarded transaction/version/idempotency, email history, clarification and case lifecycle snapshot | REUSE persistence and controls; EXTEND actual attachment content processing and operational store coupling; FO-03/06/08 |
| db/001_unified_case_ledger.sql; core/postgres-case-ledger.js | workspace-scoped cases, refs, messages, events, snapshots; actual path vendor-debit/db (root README path stale) | REUSE ledger; CREATE additive independent operational schema and data repository, no replacement; FO-03 |
| core/lifecycle-orchestrator.js; core/lifecycle-auto-coordinator.js | durable specialist tasks, typed extraction branch, advisory summary/findings/nextActions, input hash/version and retry guards; current FO plan limited | EXTEND to named typed subtasks, dependencies and independent verification; FO-05/06/09 |
| core/lifecycle-steps.js | existing step/failure/retry/manual framework | REUSE and extend route-specific step state; FO-06/09 |
| api/model-admin.js; api/agents.js; core/model-assignments.js | versioned configuration/publish/rollback, run/evaluation/testDraft, model assignment and fallback; generic advisory contract; separate mail prompt | REUSE administration; connect FO agent prompt/model definitions and isolated replay; FO-05/10 |
| demo/lifecycle/lifecycle.js frontOfficeFields/frontOfficeLines/source/pdfEvidence/history/agents | common workbench, applicability, confidence, source pane, one final submit, case history | EXTEND conditional schema-driven fields/checks/action and receipts; FO-07/09 |
| demo/lifecycle/lifecycle-screens.js case360; demo/lifecycle/auto-pull.js | Case 360 and mailbox polling in latest change | REUSE/VERIFY; extend FO subqueue and detailed trace; FO-07/09 |
| api/case-ledger.js | existing authenticated case/scheduler/attachment endpoints and financial role controls | REUSE; preserve authorization and posting gates; FO-06/08 |
| core/lifecycle-model.js downstream functions; core/lifecycle-store.js act | existing downstream checks, claims, recovery, AP/clearing; cross-case claim lock | REUSE; no downstream rewrite; link verified operational record at handoff; FO-03/08 |
| package.json; scripts/build.cjs; tests/lifecycle-postgres.test.js; tests/lifecycle-auto-pull.test.js; existing browser suite | Node test/build/standalone generation; regression foundation | REUSE; exact baseline/changed candidate tests needed; FO-11 |
| existing knowledge library / Atlas boundary | historical reference documented; not executable authority | REUSE reference and traceability; separate executable rules; FO-04 |
| actual client system interfaces, full production policy | not established | DEFER; fictional operational environment only |

## Baseline evidence and limitations
- GitHub compare 65ff0371..779ce656 shows 23 newer commits; latest Case 360/polling code inspected. Historical 468/468 at 65ff0371 is not exact-baseline evidence.
- Exact baseline combined status reports Vercel success only; no fresh native/browser/hosted test performed here. Local git access failed DNS; source reads performed via GitHub connector. Full repository inventory unavailable; scoped audit covers identified FO path and dependencies, discovery of additional code during build must update this receipt. No live database schema or mailbox/model credentials inspected. FO-11 gates remain open.
- Critical delta: generic nonfixture ingestion exists; independent operational write/read-back, full programme-specific route classification, actual PDF content comparison, complete field applicability, typed specialist steps and controlled replay not demonstrated. Avoid replacing usable components.
- Source code audit is sufficient to plan FO-02/03; runtime claims must remain unverified.

## FO-01 restricted specification receipt
Restricted attachment: FO-01_Restricted_DTP_Crosswalk.md
SHA256: 43d92234a33556b482d7b99f466060b2c4c5a79bb86bc75d3718ae1768af86a7
Custody: returned privately in project conversation as downloadable artifact; not committed to public repository. It must be available to implementers through an authorized restricted channel. No actual client transaction records or screenshots copied.
40 atomic requirement IDs D01–D40 with page/section provenance, field applicability, expected disposition/action, existing LC mapping and planned test IDs T01–T40; 7 processing variant columns plus shared field/UI contract. 10 bounded uncertainty groups explicitly retained. Operational pages 5–23 rendered/reviewed, approval/revision and disclaimer included. Rules not specified/ambiguous are not claimed confirmed.
Four FO execution patterns augment existing ten LC scenario families. Existing owner decisions retained: one PM/GTM source, one common FO workbench, one final assisted Submit, confidence distinct from validation, clarification same case, RTV reference-only, financial guardrails. Actual PDF evidence extraction/comparison is a new scoped requirement; prior view-only support retained. The public master can link this receipt without disclosing rules.
FO-01 is requirements reconciliation complete at documented source coverage boundary; not business rule approval, scenario implementation, or UAT. Outstanding questions do not block configurable synthetic development; unresolved authoritative rules remain held or explicitly fictional. FO-02 to define scenario contracts and independent test fixtures; FO-03 to inspect actual schema/migrations and build additive operational environment.

## Disposition
FO-00 scoped source audit complete; runtime verification deferred to FO-11 and exact baseline smoke before runtime edits.
FO-01 source crosswalk complete; restricted specification custody must be preserved. Full production rules remain unresolved. No runtime changes, production deployments or data writes.
