# Demo-first continuation checkpoint — 16 December 2026

Owner direction: keep the fictional database proportionate to the demo. Do not pursue enterprise-scale data volumes or a database redesign. Retain acceptance gates, preserve the existing lifecycle, and prioritize actual end-to-end execution.

## Delivered
- 723f80be9357bef483a836d26efbadff2598a557: engineering register updated with demo-first scope.
- 0e623c061014887106313aeed3c5024233fb6517: new read-only reference module vendor-debit/core/fo-operational-reference.js, parameterized workspace/request/approval/revision/date lookup, rejects unrelated approval.
- 38c699149f6ce1264b8b47c6555e5b79259a3388 and 2f5de98da013f008d467db7f08616f7ec6b9ee81: configurable deterministic validation module, per-check results, action readiness and control totals; existing order and preload lines independently compared. New modules are not yet called by the legacy lifecycle.
- dbc23df94cb4a35f25918fe4dfc01fb8192f7b06 and a43c013acb73521fb1eb9d989da1648950c6cdee: focused test suite.
- Nine existing policy configurations updated in the isolated Neon workspace, all DRAFT and explicitly DEMO_ONLY / PROPOSED_DEMO_ONLY. Actual source-specific policy values remain private; no approval or production authority inferred.

## Evidence
Actual SQL query read-back on three independent seeded requests: SO COP (2 lines), ACOP amendment (2 lines), preload stress (101 lines). Each returned exactly one context with matching commercial scope, one entitlement and document, effective price candidates and expected line counts. No writes performed by the reference adapter.
15/15 focused tests passed by loading the committed source and tests into an isolated JavaScript harness using a minimal assertion shim, not Node CI. Covers positive generic SO COP, unknown/mismatched lookup, draft policy, missing PDF content flag, incorrect funding, prohibited populated field, stale revision, duplicate lines, expired authorization, wrong customer, missing price, unresolved applicability, inconsistent order lines and missing request line. No actual provider extraction, PDF processing or all-route execution tested.
Existing workflow CI is configured for other branches; latest focused commit has no push run. Local GitHub checkout failed DNS. Full fresh Node/Chromium regression remains open.

## Status
FO-03B remains IN_PROGRESS: actual reference lookup module added, selected live reads and focused tests passed; seed reproducibility/reset, unseen input and lifecycle wiring remain.
FO-03C remains IN_PROGRESS: initial nine independent starting sets retained; no need for arbitrary record volume; downstream sales events to be seeded only when required by complete demo journeys.
FO-03D/E OPEN: actual transaction application, independent post-write readback, replay/isolation and negative checks remain.
FO-04 IN_PROGRESS: draft configuration and initial deterministic validation engine implemented; exact route applicability, source-field/evidence contracts, all nine positive/negative validations and formal demo-policy activation remain. Do not equate content-read flag with actual document extraction; must be established by trusted intake.
FO-05–12 OPEN, unchanged. No full demo certification.
No production change, no live email, no AI provider invocation and no deployment in this checkpoint.
