# FO-03 — isolated operational database checkpoint
Date: 2026-12-16
Baseline application: 779ce6560229696cf5bcad295b77beea81b45301
Existing CI run 49070410723 at exact baseline PASS; no fresh regression replay performed in this session.
Restricted fixture pack: FO-02_Restricted_Scenario_Pack.zip, SHA256 27c8085727b0f0d0d9c864cd140a0ab5c9bffd17589c52265b31e03020fafd3f.
Operational migration: vendor-debit/db/fo03_operational_schema_v1.sql, blob 08d8959918fe145a5d64ac11c68cdc41e24ba40e.

## Isolation and preservation
- Neon development branch only; no production writes, deployment, email or model invocation. Existing application schema observed at 14 tables before and after. Additive vd_ops schema, separate from existing case ledger; no runtime edits.
- Workspace-scoped synthetic reference records. Private fixture payloads remain outside public GitHub. No financial posting authority.
- Schema installed; catalog read-back: 30 operational tables, 82 FK constraints, 79 check constraints, zero unvalidated constraints.
- Structural categories: workspace/country/vendor; customer/distributor/entitlement; programme/policy; product/mapping/price; authorization/document/lines; commercial records/revisions/lines; order/line/eligible sale; requests/revisions/lines; promotion/lines; action intent/transaction/load/verification receipt.
- Status: FO-03A implemented, catalog verified; adversarial constraint and migration replay certification remains FO-03E.

## Initial seed checkpoint
Separate calls inserted and read back nine independent fictional FO-02 reference sets. Reference source pack totals were recalculated independently: all nine authorization line counts and funding totals, and all nine prior request line counts and funding totals matched database read-back. No amounts or source-specific policy details published here.
- 5 vendors, 2 countries, 9 programmes, 9 policies (all DRAFT), 9 resellers, 9 end users, 9 entitlements, 1 distributor.
- 118 products, mappings, price records; 9 authorizations, document references and bids; 118 authorization and commercial lines.
- 9 operational requests, 118 request lines; 4 order contexts, 8 order lines; 2 promotions, 104 promotion lines.
- Queue distribution: 4 SO COP, 3 BID, 2 PRELOAD. All nine pending validation. All reference policies DRAFT, 0 APPROVED_DEMO.
- Zero eligible-sale events (source pack independently specifies zero), action intents, transactions, load rows or verification receipts. No post-execution result invented.
- UK source alias mapped to GB canonical code, source alias retained. Fixture IDs are seed references, not runtime routing triggers.
- Initial load is a bounded seed increment. It is not evidence of unseen input support, safe reseed/replay, runtime access, or exhaustive record-level reconciliation. Reproducible generator/loader, repository integration, additional independent sales-event fixture contract and detailed tests remain.

## Disposition and next sequence
FO-03A IMPLEMENTED (catalog verified, FO-03E certification open).
FO-03B IN_PROGRESS (initial masters loaded; reproducible seed/lookup and unseen references open).
FO-03C IN_PROGRESS (initial transactional starting states loaded; independent sales event expansion, broader record/line/revision reconciliation open).
FO-03D OPEN — operational adapter after governed FO-04 policy/action contract; no policy auto-activation, no financial authority.
FO-03E OPEN — DB-01–10, including negative constraints, runtime reads, independent writes/read-back, concurrency, duplicate/rollback/reseed/replay and downstream tests.
FO-00V fresh baseline regression replay still required before application runtime modifications; historical exact-revision CI evidence retained.
No FO runtime or DB acceptance gate is being closed by this checkpoint.
