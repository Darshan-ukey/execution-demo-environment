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
