Update: cross-case claim admission, net returns/cancellations and versioned demo grouping policy are now implemented; see [remaining lifecycle crosswalk](LIFECYCLE-CHAT-CROSSWALK-20261211.md). The earlier OPEN statements below describe the prior BO checkpoint.

# Back Office: finalized chat → master → implementation

11 December 2026. This extends the existing ten scenarios and shared workbench. It does not introduce new scenario families or actual ERP transactions.

| ID | Finalized requirement | Earlier gap | Current correction / remaining limit |
|---|---|---|---|
| BO-D01 | One Back Office screen, case-dependent fields | Shared screen existed but values hard-coded | Shared form retained; actual FO program version and conditional return context |
| BO-D02 | Compare approved program with independent sales | Only header quantities | Synthetic source and prepared invoice lines with identities, SKU, reseller, date, currency, rate, quantity |
| BO-D03 | Claim actual eligible sales, show calculation and entitlement | Prior claims always display zero; cap header-only | Prior/reserved quantities included in cap; per-line exact minor-unit math; remaining entitlement. Current fixtures have no returns/cancellations; generalized netting open |
| BO-D04 | AI prepares repair; human validates completed work | Manual repair flag | S06 prepared third line restored (220→300), payee/type resolved; trace retained |
| BO-D05 | Vendor grouping and duplicate prevention | Two groups described but only one debit | S07 repeated source line excluded; two distinct debit documents 120/80 with actual lines |
| BO-D06 | Avoid duplicate claims | Message replay / boolean | Duplicate line within same claim blocks submission. Durable cross-case claim registry/reservation remains open; do not claim it is complete |
| BO-D07 | One final Submit | Blanket Validate then Approve | Submit runs checks and records decision. Existing API independent financial authorization retained |
| BO-D08 | Generate debit and route to collection | Single narrative output | Individual debit records with program version, vendor, payee, period, company, currency, quantity, lines and amounts; simulated vendor submission; same case routes to Collection |
| BO-D09 | Inspect agent work and handoff history | Generic completion prose | Structured checks, preparation trace and debit documents recorded with decision/generation events |

Validation: `lifecycle-back-office.test.js` checks all 30 contracts, 100→75/750, actual repair lines, separate grouped debits, and refusal of missing/mutated/duplicate/over-cap/out-of-window lines. Full regression: 407 tests, 405 pass, 2 skipped, zero failures. Build passes. Chromium: all 30 lifecycles, reload, supervisor and mobile pass without page errors.

Transcript support: `outputs/transcript-audit/05-Ingram_Vendor_Debit_Consolidated_Process_Discovery_v2.txt` paragraphs 299–305 (consolidated discovery section 10) describes payee/type repairs, omitted eligible lines, grouping, debit generation/submission and open-item tracking. Vendor-specific clubbing rules and inconsistent approval thresholds are not generalized into a new global policy. The chat remains authoritative for demo scope.

Still open: durable cross-case business duplicate and entitlement reservation; real SAP sales ingestion; nonzero returns/cancellations netting; configurable vendor grouping/approval policies; actual provider and outbound-mail rehearsal. Later workbench corrections are separate.
