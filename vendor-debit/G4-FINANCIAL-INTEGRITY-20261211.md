# G4 financial integrity — regression acceptance
Baseline tested commit 6c847ff0d9810ad9ea9a8d380312cec38c68de99. CI run 48785734696, 11 December 2026, Node 22 and disposable PostgreSQL 17. Full suite 454/454, zero failures/skips.
Evidence: https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/48785734696

| Control | Expected outcome | Actual passing TAP receipts |
|---|---|---|
| Duplicate and cap | Reject duplicate, altered, over-cap claims across cases | 215,216,232,269,333 |
| Amendment | Reject stale/conflicting revisions and cap below consumption; preserve entitlement | 234,246,247,249,276 |
| ERP retry | No acknowledgement on rejection; same identity retry; changed source rejected | 250,251,252 |
| Allocation and residual | Reject altered allocation, duplicate/foreign/excess credit; preserve outstanding | 261,265,266,430,447,450 |
| Independent posting | Agent/operator/admin cannot approve financial action; require evidence and human review | 95,105,341,344,355,360 |
| Clearing and closure | Require AP acknowledgement and resolved residual; all thirty fixture paths close validly | 100,224,226,273,281 |
| Provider failure | No financial action on provider error | 325 |

Disposition: G4 regression PASS for tested simulated financial boundary. Prior Chromium lifecycle and ERP/amendment variant evidence is documented in MUST-HAVE-CLOSURE-20261211.md; not a fresh browser run. No real ERP/AP writes. Latest hosted preview fe5ca242 has verified schema connectivity but no authenticated positive financial journey in this session. G3 autonomous transition interactions require dedicated hosted acceptance; owner walkthrough remains open. Do not represent this as full live acceptance or production approval.
