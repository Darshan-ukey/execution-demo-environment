# G3 implementation tracker — 2026-12-11
Authority: FINAL-ACCEPTANCE-GATES-20261211.md and CAPABILITY-REGISTER-20261210.md. This tracker supplements, not replaces, the master. Status: EXECUTING. Implemented means committed source, not runtime acceptance.

| ID | Planned deliverable | Implementation | Evidence commit | Verification |
|---|---|---|---|---|
| G3-01 | Bounded specialist coordinator | Implemented | 36b4a104 | Pending |
| G3-02 | Financial transition guard | Implemented | a855f127 | Pending |
| G3-03 | Case creation and human decision triggers | Implemented | 99284293 | Pending |
| G3-04 | Gmail intake and reply trigger | Implemented | 60127bdf | Pending |
| G3-05 | Bounded recovery sweep | Implemented | b748205a | Pending |
| G3-06 | Scheduler authentication | Implemented | d4f992ef | CI 4/4 security tests; hosted unauthorized 401 |
| G3-07 | Expired claim recovery and stale reevaluation | Implemented | c7ede65e | Pending |
| G3-08 | Coordinator tests | 15 written | 98bc977f | PASS 15/15; run 48766267072 |
| G3-09 | Scheduler activation and preview config | Partial: branch-only autonomy flag enabled | Vercel MjM4JHwvTadKNdYV | Recurring trigger pending |
| G3-10 | Workbench automatic progression status | Implemented | 4428123c | CI PASS; browser pending |
| G3-11 | API/Gmail integration and authorization tests | Partial | 6c847ff0 | Four scheduler security tests PASS; hosted pending |
| G3-12 | Full regression including PostgreSQL tests | Implemented | b64d6901 | PASS 454/454; run 48785734696 |
| G3-13 | Hosted autonomous lifecycle acceptance | Partial | fe5ca242 | READY; live schema query 200; unauthorized scheduler 401; positive execution pending |
| G3-14 | Master reconciliation and owner acceptance | Partial | this revision | Tracker reconciled; owner acceptance pending |

## Open engineering review
- Verify provider duration against function budget; sweep must not exceed host timeout.
- Verify expired claim recovery against actual database concurrency, not only mock runner.
- Verify stale task reevaluation, extraction/human handoff, financial gate and retry limits.
- Scheduler endpoint exists but no active schedule or configured secret is verified.
- Preview autonomy flag configured on lifecycle branch only; runtime readback pending. No production promotion.
- Gmail reauthorization and provider quota remain external live acceptance dependencies.
- CI run 48766267072: 15/15 coordinator tests and 450/450 full suite, zero skipped or failed, disposable PostgreSQL 17. Hosted acceptance remains open.

## Hosted evidence — 11 Dec 2026
Deployment dpl_9WEs5YRyiHY2vQBGNisYBvSbjAZ1, commit fe5ca242, READY. GET health=1&verify=1 returned 200 LIVE_SCHEMA_QUERY; unauthenticated autonomy-sweep returned 401 SCHEDULER_ACCESS_REQUIRED. CI 48785734696: 454/454, zero failures/skips. Connector cannot supply custom application authorization headers. No recurring scheduler or positive hosted execution certified. Production unchanged.

## 12 December engineering closure update
Latest tested revision 65ff0371cd6edf3118ee4e3b9eec5b543e37c164: [CI 48912148322](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/48912148322), 468/468 PASS, zero failures/skips; 15/15 coordinator, Chromium three journeys, dashboard and reset guard PASS. Positive authenticated scheduler integration with injected provider and persisted database passed; Gmail original-thread headers, sender/identity rejection and older duplicate replay tests passed. Workspace guard committed and full regression green; no claim of dedicated positive hosted workspace test. This supersedes earlier engineering counts, not live acceptance status. [Final live acceptance runbook](FINAL-LIVE-ACCEPTANCE-RUNBOOK-20261212.md) defines H01–H14 and release controls. Remaining: mailbox consent, usable model inference, recurring secure preview scheduler, authorized hosted execution and owner approval. Functional scope frozen; production unchanged.
