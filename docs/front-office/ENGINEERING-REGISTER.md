# Front Office governed engineering register
Date: 2026-12-16
Baseline: 779ce6560229696cf5bcad295b77beea81b45301
Scope: extend existing execution lab, not rewrite. Four representative workflow contracts, three operational entry routes, common dynamic workbench. Fictional data only. Source-specific confidential mappings must remain in restricted storage; do not commit source documents, screenshots, real customer data, or proprietary rule values to this public repository.

## Task register
Status vocabulary: OPEN, IN_PROGRESS, BLOCKED, IMPLEMENTED, VERIFIED. Implemented is not verified. Record exact commit, test receipt, dependencies, disposition and unresolved limitations for every task.
| ID | Deliverable | Status | Exit criteria |
|---|---|---|---|
| FO-00 | Baseline component audit | VERIFIED (scoped source audit) | Exact revision inventory; REUSE/EXTEND/CREATE/FIX/VERIFY/DEFER for UI, APIs, DB, orchestration, agents, knowledge, tests |
| FO-01 | Requirements reconciliation | VERIFIED (document coverage) | Restricted DTP crosswalk with page/section, rule, fields, applicability, evidence, test and disposition; reconcile existing master and PRD |
| FO-02 | Four scenario contracts | OPEN | Existing order request, amendment route A, amendment route B with downstream request creation, existing preload validation; positive and negative variants |
| FO-03A | Operational database design | OPEN | Inspect existing schema first; additive lifecycle-extensible entities and constraints |
| FO-03B | Fictional master data | OPEN | Consistent vendors/programmes, customer entitlement, products, mappings, prices; no actual client data |
| FO-03C | Fictional transactional data | OPEN | Existing bids, orders, agreements, requests and line records with consistent references |
| FO-03D | Operational system simulation | OPEN | Functional read/create/amend/approve/upload interfaces and transaction receipts |
| FO-03E | DB certification | OPEN | Integrity, persistence, idempotency, rollback/reset, replay isolation |
| FO-04 | Governed rule catalogue | OPEN | Versioned required/optional/prohibited/conditional field rules, calculation and action selection; unresolved rules block or explicitly fictional |
| FO-05 | Agent configuration | OPEN | Independent persona, versioned prompt, model, input/output schemas, permissions, thresholds, tests |
| FO-06 | Intake and orchestration | OPEN | Actual email and attachment processing; dynamic classification, routing, clarification and resume |
| FO-07 | Common Front Office UI | OPEN | Conditional field display, source evidence, extracted/expected/observed values, confidence, validation statuses, permitted actions |
| FO-08 | Agent-to-system integration | OPEN | Runtime actions persist in fictional operational store; no real client system writes |
| FO-09 | Case history | OPEN | Actual subtask receipts, rule versions, evidence, results, decisions, timestamps and execution verification |
| FO-10 | Agent test console | OPEN | Isolated subtask replay, prompt refinement and regression comparison |
| FO-11 | Certification | OPEN | All gates below passed on exact candidate; failures recorded and resolved |
| FO-12 | Deployment | OPEN | Certified release and input pack; preserve existing functionality |

## Scope and drift control
- Preserve existing Case 360, workbenches, Gmail, ledger, financial controls, Atlas boundary wherever usable; audit before editing.
- Business chain: approval, customer entitlement, product/quantity, commercial calculation, validity, transaction selection/execution, independent post-execution verification.
- Separate intake channel, business intent, processing route and programme rules. No scenario IDs as magic triggers. Common UI, not per-scenario screens.
- Maintain restricted traceability matrix: requirement ID, source locator, source wording/interpretation, confirmed/ambiguous/fictional, fields and applicability, expected action, existing component, disposition, test ID and receipt.
- Do not silently expand scope or change acceptance gates. Record deviations, rationale, approval and impact. Unsupported rules fail closed or route to human; no invented authoritative rules.
- Operations clarifications parallel; do not wait for nonblocking questions. Production integration is out of scope.
- Separate operational store, case ledger and knowledge logically; reuse physical database where justified. Design lifecycle extension for later workbenches, populate Front Office first.
- Do not weaken financial posting controls. Test and replay must not cause duplicate writes or outbound communications.
- At each material step update this register and evidence; do not claim completion without verification.

## Acceptance gates (all mandatory)
1. Live email intake.
2. Actual AI extraction.
3. Dynamic programme identification.
4. Commercial validation.
5. Exception management.
6. Execution determination.
7. Actual transaction persistence.
8. Independent read-back verification.
9. Human–AI handoff and resume.
10. Granular case history.
11. Previously unseen input variability.
12. Negative-path testing.
13. Independent agent configurability.
14. Controlled replay.
15. Regression protection.

## Database gates
DB-01 referential integrity; DB-02 actual runtime reads; DB-03 persistence across sessions; DB-04 duplicate prevention; DB-05 failed validations prevent writes; DB-06 independent read-back; DB-07 safe reset/reseed; DB-08 downstream extensibility; DB-09 replay isolation; DB-10 fictional data only.

## Initial evidence
Baseline branch created at exact SHA above. README inspected, but stale status language cannot establish runtime capabilities. Recent commit metadata reports Case 360 and mailbox polling; code-level verification pending. No runtime modifications or certification yet.

## 16 December closure checkpoint
FO-00 and FO-01 document/audit deliverables completed; see [audit and reconciliation receipt](FO-00-01-AUDIT-RECEIPT.md), commit 7b669213d470c31f959e950ddfa27dd3f8fde603. Restricted DTP crosswalk is in private conversation attachment, SHA256 43d92234a33556b482d7b99f466060b2c4c5a79bb86bc75d3718ae1768af86a7. Scope qualifications in receipt control: no exact-revision regression run or exhaustive repository tree, no live schema probe, no source-specific rules in public repository. FO-02 is next; all runtime/DB acceptance gates remain open. Before runtime edits obtain exact baseline smoke and retain all existing controls. Do not promote or deploy this documentation branch as certified.
