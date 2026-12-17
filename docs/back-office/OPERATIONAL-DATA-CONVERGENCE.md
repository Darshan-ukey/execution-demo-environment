# Operational data convergence — owner direction, 17 December 2026

## Authority and scope
Extend existing Claude enterprise application (production baseline 779ce656) and current governed engineering branch. Database/backend/integrations first; defer product experience convergence until functional readiness. Reuse public case ledger and vd_ops; no parallel product, database or workbench. All external gates remain controlled; no production writes or activation authorized by this data work.

## Existing evidence
FO-03 checkpoint records 5 vendors, 2 countries, 118 products/mappings/prices, 9 programmes, 9 reseller/end-user/entitlement sets, 9 authorizations and requests, 4 order contexts and 2 promotions. Nine policies initially DRAFT. FO-02 restricted 53-file pack includes nine email/PDF/seed/oracle sets. BO-03 adds 13 tables (43 total) and generic independent seed: GBP1500 claim, GBP1300 matching credits, GBP200 residual, GBP400 unrelated credit. Later tests cover additional routes; test-local records do not establish populated operational workspace. Exact 8b0df46e CI 49993957178 passed native and Chromium steps. Restricted pack recovery and current database read-back outstanding in this session.

## Data convergence gates
| ID | Deliverable | Status | Exit evidence |
|---|---|---|---|
| CK-D01 | Recover restricted FO/BO packs and inspect existing schema, seed workspace and user/role records | IN_PROGRESS | Hashes, exact catalog and row counts, source disposition; no invented replacements |
| CK-D02 | Consolidate reference masters (vendor/product/customer/entity/employee or existing role equivalents), pricing, eligibility and versioned demo policies | OPEN | Referential and effective-date checks; explicit policy authority |
| CK-D03 | Operational transaction pack: connected lifecycle, independent entry, backlog, exception/recovery | OPEN | Independently authored source events and starting states, all ten LC families and applicable DTP extensions; no prewritten future results |
| CK-D04 | Reproducible isolated loader, validation, baseline manifest, safe reset | OPEN | Repeatable clone/load, conservation, no duplicate/orphan, workspace isolation, original baseline intact |
| CK-D05 | Private demonstrator reference workbook exported from canonical seed | OPEN | Exact identifiers, values, relationships, dates/currency, seed revision and lookup instructions |
| CK-D06 | Private pack of 20–25 ready-to-send messages with matching PDF where applicable | OPEN | Authorized sender/recipient configuration, scenario ID outside routing logic, exact data references, intentional exceptions distinguished, correction messages correlated to same case; do not send automatically |
| CK-D07 | Independent expected outcome catalogue and end-to-end acceptance | OPEN | Every message mapped to expected stages, checks, database changes, amount/quantity balances, routing, agent/human steps and terminal/hold state; test against actual persisted results |
| CK-D08 | Connected integration rehearsal and evidence | OPEN | Actual email and Gemini tasks after authorized activation; restart/replay/read-back; no unsupported provider or financial claims |

Generate workbook and email artifacts from the same versioned canonical input data; expected results remain independent test oracles and must not drive runtime. Maintain realistic identifiers, no real client or employee data in public repository. Keep restricted DTP mapping and detailed private demo pack outside public GitHub. One initial request per case; corrections only for deliberate clarification scenarios. Independent BO entries need not manufacture FO emails. Use existing workbenches and genuine case state transitions. Do not declare completion based on documentation or mock output.

Execution order: recover and inventory, disposition gaps, consolidate seed and validate, export synchronized private kit, execute full acceptance, then authorized integrations. Keep CK-D gates linked to FO-03B/C/E, BO-02/03B/C/E/04/11 and capability LC-01/02/03/10–29. Preserve existing holds and prior evidence.

## Execution breakdown — 17 December owner refinement
Status is evidence-based; dependency-open does not stop independent work. No UI redesign before engineering readiness. Existing FO/BO/LC gates remain controlling; this is the integrated sequencing layer, not a competing register.

| Task | Dependency | Concrete output / exit | Status |
|---|---|---|---|
| CK-D01a | none | Locate canonical production and development baselines, identify isolated database and reference workspaces | VERIFIED |
| CK-D01b | D01a | Read-only live table/catalog and workspace population inventory; reconcile checkpoint counts | VERIFIED |
| CK-D01c | none | Recover original FO02 archive, BO01 crosswalk and BO02 contracts; verify recorded hashes and preserve privately | DEPENDENCY_OPEN (archive not found in file/Drive search) |
| CK-D01d | D01b | Column-level mapping of existing entities, business rules, case ledger and operator assignments against DTP scope; mark reuse/extend/missing | IN_PROGRESS |
| CK-D02a | D01d | Versioned vendor/product/customer/country/entity reference IDs, valid mappings and effective dates, preserve existing identifiers | OPEN |
| CK-D02b | D02a | Organization and operator/role/queue mapping; reuse existing assignment model before adding schema | OPEN |
| CK-D02c | D02a | Explicit demo-only pricing, eligibility, grouping, reporting, approval and financial policies; unresolved client rules held | OPEN |
| CK-D03a | D02a,c | Connected FO-to-BO transaction recipes; independent orders/sales/returns/reporting, no inferred sale from approval | OPEN |
| CK-D03b | D02a,c | Independent existing claim/payment-first inputs; PP/RTV/rebate/special claims, line evidence, credits and residuals | OPEN |
| CK-D03c | D03b | Backlog across six queues, age/owner/priority and linked transaction starting states; no fabricated future execution receipts | OPEN |
| CK-D03d | D03a,b | Exception/resolution inputs: missing, mismatch, duplicate, insufficient evidence, recovery, AP retry; independent expected outcomes | OPEN |
| CK-D04a | D02,D03 | Canonical manifest/version, isolated loader into new workspace on existing branch; original reference workspaces unchanged | OPEN |
| CK-D04b | D04a | Referential integrity, unique IDs, financial conservation, date/currency/scope and exact row reconciliation | OPEN |
| CK-D04c | D04b | Reset/reseed, no silent workspace switch, restart/replay and source baseline preservation | OPEN |
| CK-D05a | D04b | Private Excel export of exact canonical master identifiers and valid combinations | OPEN |
| CK-D05b | D04b | Private transaction reference workbook and demo playbook, starting state and expected next event per scenario | OPEN |
| CK-D06a | D05 | 20–25 ready-to-send messages, one initial PM/GTM request per case; explicit clarification corrections only; downstream independent records not forced into unsupported email route | OPEN |
| CK-D06b | D06a | Matching PDF evidence, exact body/document/seed values and hashes, private custody; email route and validity dates checked | OPEN |
| CK-D07a | D04,D06 | Full actual backend paths, database deltas, six workbench routing, financial/negative/restart controls and independent oracle comparison | OPEN |
| CK-D07b | D07a | Unseen valid input combinations; intentional invalid inputs held; no fixture-ID routing | OPEN |
| CK-D07c | D07a | Reconcile original FO/BO/LC registers and acceptance gates at exact tested revision; record remaining limitations | OPEN |
| CK-D08a | D02 | Inspect Gemini provider adapter, configuration/task contracts, tool permissions, orchestration and persisted provenance; finish missing offline engineering | OPEN |
| CK-D08b | D02 | Inspect authorized Gmail intake, PDF, dedupe, clarification and same-case resume; finish missing offline engineering | OPEN |
| CK-D08c | D08a,b | Owner completes required secure credential configuration/reauthorization; actual isolated mail/model tests with no real vendor send | DEPENDENCY_OPEN |
| CK-D08d | D07,D08c | Connected lifecycle rehearsal using actual agent tasks and simulated external adapters; inspectable human handoffs and data writes | OPEN |
| CK-D09 | D07,D08d | Product experience convergence against Claude production baseline; targeted UX refinements only after functional readiness | DEFERRED |
| CK-D10 | D09 | Exact revision regression, migration/release/rollback readiness, owner authorization then integrated deployment | OPEN |

### Live read-back receipt — isolated branch only
Project Agentic Execution Lab; branch fo03-isolated-development (non-default). PostgreSQL catalog returns 43 vd_ops base tables, 14 public application base tables, zero unvalidated vd_ops constraints. Seven vd_ops workspaces. Original references: fo03-reference-v1 (FO02-REFERENCE-20261216-v1) and bo03-generic-reference-v1 (BO-REFERENCE-1). The original FO seed is intact: 5 vendors, 2 countries, 118 products/mappings/prices, 9 reseller/end-user/entitlement/programme/policy/authorization/document/commercial/request/revision sets, 118 authorization/commercial/request lines, 4 orders/8 order lines, 2 promotions/104 lines, 0 business entities/sales events/claims/credits/allocations/recovery. BO original: 1 vendor/country/entity/product/mapping/reseller/programme/commercial/revision/line/order/order line/eligible sale/claim/claim line/payment report; 3 business events, 8 evidence, 3 credits, 2 payment lines; 0 allocation/recovery/policy. Original reference workspaces have no public case rows. FO policies remain 9 DRAFT in original; separate validation and adapter workspaces each have 9 APPROVED_DEMO, negative workspace 3 approved/6 draft. No dedicated employee master table observed; inspect assignment/auth model before schema additions. Other public cases exist in demo and test workspaces, not certified consolidated backlog. No mutation performed.
Archive lookup by exact name in accessible conversation/Library and Drive did not recover restricted FO/BO artifacts. Canonical business reference values can be recovered from database; original source-linked email/PDF/oracle content cannot be assumed reconstructed. Continue unaffected tasks; request original packs only for source traceability and exact oracle recovery. Do not publish private data or secrets. User does not need to supply fabricated master data.
