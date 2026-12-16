# Front Office governed engineering register
Date: 2026-12-16
Baseline: 779ce6560229696cf5bcad295b77beea81b45301
Scope: extend existing execution lab, not rewrite. Four representative workflow contracts, three operational entry routes, common dynamic workbench. Fictional data only. Source-specific confidential mappings must remain in restricted storage; do not commit source documents, screenshots, real customer data, or proprietary rule values to this public repository.

## Task register — bounded delta revision 2 (owner direction 16 December)
Retain the 17 work-package IDs, all 15 FO gates and DB-01–10. Disposition is scoped to this increment, not a claim that every existing component works. No new UI or parallel case engine. Source references below are relative to vendor-debit unless prefixed api/ or scripts/. Run exact baseline build/test/rehearsal before runtime edits (FO-00V subgate); historic green runs are not proof for 779ce656. If unavailable record blocker; document/design work may continue.

| ID | Disposition and bounded change | Status | Dependency / exit evidence |
|---|---|---|---|
| FO-00 | VERIFY scoped component audit; FO-00V fresh baseline smoke and unresolved component inventory | VERIFIED | Scoped source audit and FO-00V fresh exact frozen baseline build/native/browser PASS, run 49764285099 |
| FO-01 | REUSE restricted crosswalk and existing capability master; add only missing DTP requirements | VERIFIED (document coverage) | D01–40/T01–40, U01–10; no authority invented |
| FO-02 | EXTEND lifecycle scenario contracts (LC-S01–10 retained), four FO route contracts and independent input/oracle pack | VERIFIED (design and fixture consistency) | All D01–40 mapped; positive/negative/conditional test specifications; field/source/action/state schema, fictional assumption register, dependencies for FO-03 |
| FO-03A | CREATE additive operational schema; REUSE db/001_unified_case_ledger.sql, core/postgres-case-ledger.js and existing transaction/revision patterns | IMPLEMENTED (catalog verified) | Additive schema installed; 30 tables, 82 FK, 79 checks, 0 unvalidated; FO-03E certification open |
| FO-03B | CREATE reference data repository and seeded fictional masters; replace hardcoded lookup only for new route path in core/lifecycle-mail.js | IMPLEMENTED (offline reference/reset verified) | Actual missing/scope lookup negatives, pristine clone, configured supervisor reference preparation PASS; hosted activation and live unseen input deferred |
| FO-03C | CREATE independent bid/order/agreement/request/promotion and sales fixtures, not sales derived on FO submit | IMPLEMENTED (offline reference fixtures) | Nine original records and independent BO source seed/links verified; actual BO evidence admission remains BO-03D/08 |
| FO-03D | EXTEND erpAttempt/foReceipt via bounded operational adapter with independent reads/writes, queue transitions and receipt; do not create second case runtime | IMPLEMENTED (offline execution verified) | 4 generic integrated routes, 9 original SQL oracles, exact partial recovery, ACOP rollback, forbidden action and 9 idempotent replays PASS |
| FO-03E | VERIFY isolated DB migrations/seed and adapters | DEPENDENCY_OPEN | Standalone isolated DB checks verified; DB-08 agreement-controlled activity and BO admission now explicit BO-02/03C/D/04/08 bridge, hosted EXT-04 open |
| FO-04 | EXTEND foChecks and field schema in lifecycle-model/extraction with governed route rules and conditional action configuration | IMPLEMENTED (qualified offline rules verified) | 9 original reference positives and 84/84 typed negative/conditional variants, SO customer and distributor scope, registered document precedence, draft policy provenance; single-PDF contract retained, authoritative approval open |
| FO-05 | EXTEND api/model-admin.js, api/agents.js, core/model-assignments.js and mail reader prompt; reuse versioned publish/rollback/testDraft | IMPLEMENTED | Existing admin and UI extended opt-in, versioned configuration/draft tests; live publication/provider tests open |
| FO-06 | EXTEND lifecycle-gmail/intake/mail-ai/mail/extraction/orchestrator/steps/auto-coordinator; keep authorized mailbox and same-case clarification | IMPLEMENTED (candidate wiring) | Same-case source reply, targeted clarification, cited field confirmation/full revalidation and latest registered PDF tests PASS; live provider/mail/outbound deferred |
| FO-07 | EXTEND demo/lifecycle/lifecycle.js and lifecycle-screens.js; regenerate standalone using existing build | IMPLEMENTED (dedicated browser verified) | Dedicated mock authenticated API browser verifies exact-field confirmation, pending-load recovery, blocked submit and nonretryable hold; hosted UAT deferred |
| FO-08 | EXTEND lifecycle-store.act and lifecycle-model submit/advance to invoke governed operational adapter and verification | IMPLEMENTED (offline execution verified) | Four integrated PG generic routes and nine original typed SQL oracles, source-specific rollback/partial/replay, independent verification PASS; BO evidence admission open |
| FO-09 | EXTEND existing events/snapshots and Case 360 agents/history | IMPLEMENTED | Preserved pending/failed/success receipts and task-specific source/replay review history; full live trace audit open |
| FO-10 | EXTEND existing model admin/testDraft and agent run/evaluation controls | IMPLEMENTED (both model tasks) | Extraction and communication frozen replay tested with injected providers; deterministic controls tested independently; live prompt/provider evaluation deferred |
| FO-11 | VERIFY exact candidate with existing Node/browser/DB suites plus new route oracles | DEPENDENCY_OPEN (qualified offline acceptance) | Exact eca00058 run 49794046588: 566/566 native, 0 fail/skip, both Chromium and parity PASS; final route/field catalogue assertions passed; full live/unseen/provider and connected BO evidence deferred |
| FO-12 | VERIFY release via existing deployment path | DEPENDENCY_OPEN (release preparation complete) | Configuration checklist and rollback procedure prepared, exact candidate evidence pinned; actual preview/config/restore rehearsal and owner-approved deployment pending EXT-04/06 |

Execution order: FO-02 first; FO-00V before any runtime edit; FO-03A/B/C and FO-04 contract work may progress together; FO-03D/E and FO-05/06 before FO-08 integration; FO-07/09 consume the same contracts; FO-10/11/12 follow. Each implementation must be a bounded diff against audited source with LC/D/gate IDs, test evidence and preservation checks. No blanket completion of reused features. Do not split the product into a parallel implementation.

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

## FO-02 closure checkpoint — 16 December
[Scenario contract receipt](FO-02-SCENARIO-CONTRACT-RECEIPT.md), commit f3f8532ac27e765fb6d27b0cfbe2c816fba1de1c. Four routes, nine input/seed/oracle sets, 40/40 DTP requirement coverage and 52 planned test specifications, all 15 FO and 10 DB acceptance gates mapped. Restricted pack SHA256 27c8085727b0f0d0d9c864cd140a0ab5c9bffd17589c52265b31e03020fafd3f. No runtime tests, assumption approval or deployment. Next FO-03A, with FO-00V exact baseline smoke before runtime edits. All existing lifecycle families and control boundaries preserved.

## FO-03 start — 16 December
FO-02 archive hash verified. Exact baseline 779ce656 CI 49070410723 passed build, standalone parity, coordinator, npm test and Chromium regression; no new replay run today. Neon PG18 application schema inspected read-only: 14 public application tables, no vd_ops. Isolated development branch created; production not modified. FO-03A may proceed with additive schema only; no existing application runtime changes. Fresh regression remains required before integration edits.

## FO-03 database checkpoint — 16 December
[Schema and seed receipt](FO-03-DATABASE-CHECKPOINT.md), commit 3dc4f7b767009ae3cccca93e3c132ec3628b98d0. FO-03A implemented/catalog verified on isolated Neon development branch; FO-03B/C initial fictional seed persisted, 9/9 source controls matched. All 9 policies DRAFT, no transaction intents or receipts. FO-03D/E and all runtime acceptance gates open. Reproducible loader/lookup, independent sales fixtures, policy/action contracts and negative/replay/concurrency checks still required. No production writes or application runtime edits.

## Demo-first scope clarification — 16 December
Owner direction: dummy database is an enabling dependency, not a standalone enterprise database programme. Retain the nine FO-02 input sets and sufficient independent references for unseen valid requests; do not pursue arbitrary volume targets or redesign existing ledger. Prioritize operational lookup, governed action/verification and existing UI/agent integration. All 15 FO and 10 DB gates remain; tests scoped to synthetic demo, not enterprise scale. Keep unresolved real policies explicit and isolated.

## Demo-first implementation checkpoint — 16 December
[Lookup and validation receipt](FO-DEMO-FIRST-CHECKPOINT.md). Read-only database adapter committed; actual SQL readback on three reference routes, including 101 lines. Configurable deterministic validator added; 15/15 focused tests passed in isolated JS harness (not Node CI). Nine private policy configs remain DRAFT. FO-03B/C and FO-04 in progress; FO-03D/E and integration/real-provider/full regression gates open. No runtime wiring or production change. Prioritize operational actions and existing lifecycle integration over further dataset expansion.

## FO-03D operational action checkpoint — 16 December
[Action and verification receipt](FO-03D-ACTION-VERIFICATION-CHECKPOINT.md). All nine typed positive variations executed on isolated fictional test workspace with separate persisted verification, 9/9 PASS. Replay and conflicting/stale negative checks passed; original seed and production unchanged. SQL adapter implemented; internal Node wrapper added, not wired or certified. Test-only policy activation does not authorize demo runtime. FO-03E in progress, FO-04 remains in progress; prioritize FO-05/06 and existing lifecycle/UI integration. Fresh exact regression, actual AI/PDF, interruptible/partial/background behavior as applicable and all original acceptance gates remain open.

## FO-05/06 preparation checkpoint — 16 December
[Agent and evidence receipt](FO-05-06-PREPARATION-CHECKPOINT.md). Seven independent configuration contracts; typed model gateway, actual PDF-byte retrieval/decoder source, source-grounded extraction and preparation bridge added. 11/11 config/extraction + 5/5 bridge focused harness tests PASS with injected dependencies. Local text extraction of nine private PDFs matches all source line IDs (101-line stress included). New native PDF tests and one-shot baseline/focused CI workflow committed; no confirmed CI run yet. Existing admin, case lifecycle and UI not wired; no live provider, email, writes or deployment. All acceptance gates remain open; prioritize runtime integration after fresh regression.

## Integrated candidate checkpoint — 16 December
[Integrated candidate evidence](FO-INTEGRATED-CANDIDATE-CHECKPOINT.md). FO-00V exact frozen baseline PASS, run 49764285099. Runtime candidate 730d8d879beacbab2dce614bf0eed16e4b213e68, run 49766876777: 533/533 native tests, source parity/build and existing Chromium PASS. Opt-in existing admin/intake/case/UI/submit/verification/history wired, no parallel application. Focused lifecycle integration uses injected dependencies; real SQL adapter evidence separately 9/9. No normal demo policy activation, live provider/mail run or deployment. FO-04/06 bounded gaps, FO-specific browser/real integrated database test, live isolated preview and all acceptance gates remain controlling.

## External dependency hold and independent engineering continuation — 16 December
Owner direction: retain externally dependent items OPEN for now; complete unaffected engineering before consolidating user activation/decision requests. No acceptance gate waived; no live provider or mailbox execution, normal demo policy activation or production promotion authorized by this checkpoint. Keep all existing work-package IDs/statuses and scope controls.

### Independent engineering queue (not blocked by owner)
- FO-03B/C/E: bounded repeatable synthetic reset/reseed, unseen inputs, independent sales evidence for selected handoffs, concurrency/negative/recovery tests; FO-03D/08 partial/pending/failure and actual integrated isolated DB verification.
- FO-04: close remaining D01–40/T01–40 coverage and known rule/field omissions using restricted scenario pack; implement configurable alternatives, hold unsupported rules, no authoritative inference.
- FO-06/09/10: communication and same-case clarification/resumption, human review and granular task receipts, isolated replay of failed subtask using frozen inputs, draft comparison and publish controls.
- FO-07: dedicated FO browser/usability tests in existing workbench; FO-11 exact candidate regression, four routes/nine variants, negative/unseen cases, 15 FO/10 DB gate evidence as far as permitted offline/isolated; FO-12 prepare preview configuration and rollback plan without production promotion.
- Do not use pending external dependencies as reason to stop these activities. Do not treat component tests as live runtime certification.

### Explicit external dependency register (all OPEN / deferred until appropriate activation gate)
| Dependency | Blocks | Closure condition / owner input |
|---|---|---|
| EXT-01 Demo assumption approval | FO-04 normal demo policy activation; FO-11 live scenario certification | Owner reviews restricted A01–A10 proposals (pack checksum in FO-02 receipt), confirms or corrects fictional-only interpretations; unresolved paths held. Operations answers U01–U10 desirable, not prerequisite to independent engineering. |
| EXT-02 Authorized mailbox access | FO-06/11 live Gmail intake, actual attachment retrieval, same-case reply | Verify existing designated sender/receiving mailbox and consent; request reauthorization only if needed. Owner sends prepared test emails/PDFs and replies when asked during rehearsal, unless already authorized test mechanism exists. No credentials in chat/repo. |
| EXT-03 AI provider availability/configuration | FO-05/06/10/11 actual model invocation and quality/replay | Verify existing configured server-side provider and model access first; owner assistance only if missing, expired or billing/quota restricted. Publish reviewed versioned demo agent configuration. |
| EXT-04 Isolated hosted demo activation | FO-11 live integrated runtime, FO-12 preview | Validate isolated DB/workspace/preview and existing server-side configuration; owner authorization for any missing access or explicit demo-only activation. No client ERP access required. |
| EXT-05 Outbound clarification authorization | FO-06/11 actual communication/resume | Explicit confirmation that scoped nonfinancial test clarifications may be sent to authorized demo requester; existing outbox, consent and delivery receipt retained. No real vendor recipients. |
| EXT-06 Owner UAT and release approval | FO-11 owner acceptance; FO-12 production promotion | After engineering and internal certification, guided live rehearsal, review scenario outcomes/agent trace and accept exact candidate/rollback. Preview not equivalent to production approval. |
| EXT-07 Real operational clarifications / production scope | Authoritative production rule claims only; not fictional demo engineering | Restricted U01–U10 and real ERP/migration/authorization interfaces remain open. No production integration or client policy certification in this increment. |

Do not request information already supplied. Existing sender, receiver, fictional data direction and four-route/nine-variant scope are retained. Check configured access before requesting intervention; never solicit secret values in chat. Provide one consolidated activation/UAT request after independent engineering; if a genuine earlier blocker arises, continue unaffected work and record the blocker. Restricted rule values and source-specific mappings remain outside public repository.

## Independent engineering checkpoint — 16 December
[Rule, communication and replay receipt](FO-RULE-COMMUNICATION-REPLAY-CHECKPOINT.md). Exact runtime candidate 1797d7652ed5842a9417885ac8549a6855709e26, CI 49769985274: 552/552 native tests, actual disposable PostgreSQL representative indexed intake/hold/corrected reply/commit/concurrency/restart and failed-line verification hold, dedicated FO and existing Chromium PASS, source parity PASS. Earlier 9/9 isolated route tests retained. No normal demo policies enabled (9 DRAFT), no actual mail/model or deployment. All EXT-01–07 remain OPEN/deferred. Continue bounded independent engineering: remaining route/attachment and conditional rule coverage, pending/partial/background recovery, reset/unseen inputs and independent sales links, full subtask trace/replay scope, final acceptance reconciliation. No owner input required now.

## Back Office DTP convergence — 16 December 2026
Owner-authorized [Back Office engineering register](../back-office/ENGINEERING-REGISTER.md) now controls the new BO source-driven increment. Preserve prior LC/FO scope and external holds. External business events are independent fictional database inputs only, not additional workbenches or simulated teams. Verified FO transaction is not automatic claim creation; retain existing stage-1 hold until appropriate independent BO evidence and action gate. Allow existing claim and payment-first entry. Additive vd_ops migration and generic read-back verified on non-default isolated branch; no runtime/production changes or new certification implied. BO-02 in progress, BO-03B/C/04 next. Existing FO residual work remains open; all EXT-01–07 deferred.

## Outstanding independent engineering checkpoint — 16 December
[Closure and gate reconciliation receipt](FO-OUTSTANDING-ENGINEERING-CHECKPOINT.md). Exact tested runtime ad86a5a15f0333f83da475d2c4e6d8dfd44c08e7, run 49777905511: 562/562 native, 0 failure/skip, source parity, legacy + FO Chromium PASS. All four generic integrated routes and nine original typed SQL oracles verified; pending/reviewed recovery and non-destructive reference reset verified; cited human confirmation and both model-role isolated replay tested. Keep FO-11/12 open, no production/activation; exact source-specific negative catalogue, new UI click paths and live gates not blanket verified. BO-02 remains in progress; BO handoff evidence admission belongs to BO scope, not invented sales. EXT-01–07 remain OPEN/deferred. No owner action required now.

## Remaining independent acceptance — 16 December
[Qualified FO acceptance and source catalogue reconciliation](FO-REMAINING-ACCEPTANCE-CHECKPOINT.md). Exact candidate 1716d3dc83b3ef14aabc5f9c766263f9aca58c64, run 49790628724: 564/564 native PASS, zero failures/skips, both Chromium suites and standalone parity PASS. Additional 84/84 original reference typed variations PASS, actual scope lookup negatives, 9 idempotent original replays, source-specific atomic rollback, forbidden action and exact failed-line recovery PASS. Supervisor reference preparation tested; no automatic workspace switch. Draft source metadata verified, source version uncertainty retained. Bounded independent FO work ready for BO convergence; FO-03E/11/12 remain open for downstream and external gates, no blanket live acceptance or all exact T/X subvariant claim. All EXT-01–07 OPEN/deferred. Resume BO-02 then BO-03C/04; no owner intervention now.

## Independent FO freeze and connected BO direction — 16 December
Final exact assertion candidate eca00058c53e4eebb42f0d4db2b61ff9d797abcb, CI 49794046588/job 153408745905: 566/566 native, zero failures/skips, existing and FO-specific Chromium and source parity PASS. Added independent T02/T39 queue/state/programme/country assertions across all four generic registered routes, individual T16/27/28/31/34 validity/customer/line and late-invalid hold assertions; all pass. Prior 84/84 original typed variations and 9/9 SQL route evidence retained. No assertion of exhaustive all-source live variants or actual provider/mail. Agreed single-PDF and simulated ERP scope unchanged. [FO-12 release preparation and rollback checklist](FO-12-RELEASE-PREPARATION.md) completed offline. Independent implementation/preparation scope frozen; FO-03E/11/12 remain dependency-open (live and BO integration, actual deployment/rollback). All EXT-01–07 unchanged. Owner directs one explicit Simulate Commercial Activity action after verified FO completion, bound to agreement and approved fictional recipe, existing case screen only, no automatic claims on FO submit. [BO-02 bridge contract](../back-office/BO-02-COMMERCIAL-ACTIVITY-BRIDGE.md) controls new implementation and IBT01–08. BO-02 active; no bridge runtime code, deployment, or live activation in this checkpoint.

## Connected activity progress — 16 December
[BO commercial activity checkpoint](../back-office/BO-02-03-COMMERCIAL-ACTIVITY-CHECKPOINT.md). Exact 6df8d2e9 run 49796985401 566/566 native and both browser suites PASS. Verified FO action now supports explicit fictional sales/return/reporting event generation and independent committed read-back in the existing case. First generic connected recipe tested; actual BO claim admission and DB-08 certification still pending BO-03C/D/04/08. FO standalone scope unchanged; FO-03E/11/12 and EXT-01–07 dependency-open. No deployment or live activation.

## Connected BO and Collection progress — 16 December
Exact candidate 55123e8b, CI 49828605859, 566/566 native, parity and both browser suites PASS. Existing verified FO agreement, fictional activity, independent claim admission and actual reviewed matching now tested together against disposable PostgreSQL; verified BO claim routes to Collection. [BO evidence](../back-office/BO-03-CLAIM-MATCHING-CHECKPOINT.md) and [BO register](../back-office/ENGINEERING-REGISTER.md). Full multi-route DB-08, FO-03E/11/12 and EXT-01–07 remain dependency-open. No deployment or live activation.
