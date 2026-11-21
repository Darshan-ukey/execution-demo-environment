# Frozen UI requirements — implementation and test coverage
Date: 2026-11-21 IST. Scope: feature branch `feature/role-towers-case360-uat-20261121`, draft PR #16. Canonical requirements: `PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md` §§27–28, retaining VD-01–VD-51 and all earlier UI requirements.

## Status definitions
- **SOURCE_BUILT / QA_PENDING**: code exists on feature branch; current full browser CI and owner UAT not yet verified.
- **SYNTHETIC_TEST_PASS**: automated synthetic CI/browser observed PASS at specified commit, not production acceptance.
- **PARTIAL**: source implemented in part; end-to-end requirements not complete.
- **OPEN**: no implementation of required behavior in this increment.
- **PRESERVED**: existing functional module is not rewritten; previous evidence remains scoped to its tested commit.

| Frozen UX clause | Feature or acceptance | Current disposition | Test or remaining evidence |
|---|---|---|---|
| §28.1 | Debit and Dispute workspaces separate navigation, queue context and case controls | SOURCE_BUILT / QA_PENDING | New Playwright workbench dispute route, existing debit flows |
| §28.2 | Shared Case 360 end-to-end event-backed case lifecycle | SOURCE_BUILT / QA_PENDING | S2 debit→dispute→revalidation→handover→Case 360; source event labels only |
| §27.3 | Five answers consistently visible across selected case tabs | SOURCE_BUILT / QA_PENDING | Exactly five labels on S2 even after Audit selected; actual 30-second human comprehension UAT OPEN |
| §27.2 | Four human roles, distinct landing views | PARTIAL | Manager/Admin synthetic summaries, Operator/Specialist/Supervisor persona switch; real named identity/role-bound actions OPEN |
| §27.3 | Case evidence/IMEI, timeline, status and source revision | SOURCE_BUILT / QA_PENDING | Existing evidence/inspector reused, new Case 360 sections; screenshot and role UAT required |
| §27.1, §28.2 | Case-native communications and output history | PARTIAL | Case 360 reads actual indexed messages and versioned output statuses via authenticated ledger when connected; no fabricated sends; full compose/edit/approve/send and seamless identity remain OPEN |
| §27.4 | Global case reference search | PARTIAL | Keyboard-enter local fixture search across case/vendor/docs/IMEI; persistent cross-workspace indexed source and task search OPEN |
| §27.4 | Digital twin, inspector, output registry, productivity/value lab | PRESERVED | Existing module and regression paths retained, no claim of unified live engine |
| §27.4 | Process Knowledge V4, full A5 / SOP contextual access | OPEN | Must reuse existing V4 reference, not invent tasks or duplicate engine |
| §27.4 | Enterprise visual density, accessibility/mobile | SOURCE_BUILT / QA_PENDING | Light enterprise token overrides, collapsible/scrollable navigation, 390px Chromium no-overflow test |
| §27.5 | Agent performance correction, model/prompt versioning | PRESERVED / PARTIAL | Existing Admin model page retained; process health is synthetic summary; true observed quality and named role approvals OPEN |
| §28.4 | Financial preparation STP, *all* financial effects gated by human authorization | **OPEN critical** | Existing deterministic engine auto-prepares/issues a mock memo; no external posting is possible. New human authorization→mock-post state, server checks, bound approval, idempotency and negative tests are not implemented by this UI slice. Do not assert §28.4 complete. |
| §27.6 | One complete end-to-end processor UAT without other tools | OPEN | Needs user-observed desktop/mobile flow, evidence corrections, posted mock authorization and connected case email |
| §27.6 | 200-user pilot, live Gmail consent, model inference, authenticated concurrent workflows | OPEN / external | Never represented as passed by synthetic browser tests |

## CI checkpoints
- **Historical first PR CI run 44852689101**: native/headless and original Chromium PASS; new browser FAILED because handoff only showed on Overview and not the Audit tab. Corrected by lifting the five-question handoff above case tabs. Historical failure retained.
- **Second PR CI run 44852856170**: earlier failure fixed, later browser FAILED on duplicate Debit Operations buttons in Case 360 test selector. Redundant header action removed; historical failure retained.
- **Current HEAD CI**: PENDING. Record exact run, tested commit, 284+ native results, headless outcomes, new/legacy Chromium outcome, screenshot artifact and page-error count after execution. Do not promote to PASS before readback.

## Test routes added to existing browser-workbench.cjs
1. Dispute-specific queue/brief plus the five-question handoff on non-Overview tab.
2. Case 360 cross-tower event history, source/IMEI evidence, communication status, output status and audit inspector.
3. Cross-tower navigation and global reference search retaining the same case.
4. Manager/Admin synthetic landing views without invented live SLA/model telemetry.
5. Authenticated case-linked message and output registry rendering using explicitly synthetic browser test fixtures.

## Known limitations and owner acceptance
This is **an implementation increment**, not all frozen objectives completed. No production merge or live deployment authorized. Existing independent communication/agent pages remain separate; Case 360 embeds indexed history but full action handling must be consolidated. Financial mock posting control, real identity, stable multiuser case/task visibility and target 30-second five-question user test are mandatory next gates. Recheck all original 51 PRD rows and do not overwrite the canonical completion register or historical QA results.
