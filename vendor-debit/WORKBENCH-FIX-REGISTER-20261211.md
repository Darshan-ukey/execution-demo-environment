Current remaining-lifecycle correction: LIFECYCLE-CHAT-CROSSWALK-20261211.md. Prepared Disputes/Collection/Reconciliation/AP records and controls implemented; current evidence and live limits supersede historical gaps below.

Back Office current crosswalk: BACK-OFFICE-CHAT-CROSSWALK-20261211.md. Prepared claim lines, repair trace, grouped debit documents and single Submit implemented; cross-case duplicate/entitlement and live provider validation remain open.

# Workbench correction register — 11 December 2026

## Settled demo direction

The owner explicitly superseded transcript-derived intake complexity: one designated PM/GTM sender emails the demo inbox; all loading facts are in the body; attached PDF supports vendor approval. No separate vendor email, forwarding-chain checks, additional source channels or PDF OCR is required. Missing required body facts or the supporting PDF produces a targeted clarification; a same-thread reply resumes the existing case. Low-confidence facts go to human review rather than a needless missing-data email.

One reusable operational screen per workbench: Front Office, Back Office, Disputes, Collection, Reconciliation and AP Posting. Case data, applicability, controls and actions vary by scenario. The scenario library is only a catalogue, not ten processing screens.

The existing LC-S01–LC-S10 families are retained. No additional scenario families were added following the audit. Business-rule details and synthetic numerical examples are still provisional pending operations input; retaining a family does not mean all its branches have passed acceptance.

| Family | Retained scope | Principal downstream gap |
|---|---|---|
| LC-S01 | Delta program / eligible sales / full recovery | Prior-claim and returns ledger |
| LC-S02 | New cost / missing load line | Richer multi-line extraction beyond bounded fixture reference |
| LC-S03 | Percentage and explicit price basis | Operations confirmation of vendor formula conventions |
| LC-S04 | Amendment / cumulative quantity | Additional amendment types and historical consumption across claims |
| LC-S05 | Missing field / clarification / resume | Successful actual mailbox/provider rehearsal |
| LC-S06 | Payee/type and omitted claim line repair | Row-level BO correction evidence |
| LC-S07 | Grouping / duplicate prevention | Independent grouped DNs and cross-case duplicate lookup |
| LC-S08 | Short credit / FO correction | Vendor dispute/resubmission/supplementary credit alternative |
| LC-S09 | CN allocation / AP wait | Actual allocation balances and unmatched-credit branch |
| LC-S10 | RTV replacement | Selectable CN alternative and accounting receipts |

## Workbench order and acceptance

| Order | Workbench | Current increment | Remaining acceptance |
|---|---|---|---|
| 1 | Front Office | FO-D01–12 chat-aligned shared form: agent-prepared work, per-field uncertainty review, one final Submit, conditional business inputs, automatic prepared clarification, source checks, pricing/amendment controls and receipt/handoff | Actual provider/mailbox run; broader arbitrary multi-line source extraction and additional amendment variants |
| 2 | Back Office | Existing shared claim screen retained; over-cap quantity guard added | Real claim lines, prior claims/returns, groups/DNs, financial approval and submission evidence |
| 3 | Disputes | Dedicated queue/view; short-credit cases route to Disputes | Formal FO/vendor tasks, dispute/resubmission/extra-credit and decision records |
| 4 | Collection | Dedicated queue/view | Due dates, follow-ups, rejection/no-response and actual downstream response extraction |
| 5 | Reconciliation | Dedicated view; signed residual retained (over-credit no longer hidden) | Credit/allocation ledger, unmatched and partial matching, separate clearing receipts |
| 6 | AP Posting | Separate posting form/acknowledgement screen returning to Reconciliation | Posting advice, reclass and GL/VD clearing tasks, proper accounting field dictionary |

The six screens are separated now; only the first workbench's detailed correction slice is being accepted in this increment. Do not mark all downstream audit gaps complete because navigation exists.

## Front Office implementation details

- Uses the same screen and conditional field set for all ten families. Current authority is FRONT-OFFICE-CHAT-CROSSWALK-20261211.md; its FO-D01–12 decisions supersede the earlier FO-2 UX.
- The typed contract distinguishes source business facts from system metadata. requestType/programVersion/companyCode are system/reference context when absent; salesOrder applies only to the order-specific amendment, endCustomer only when restricted, and prior/add only to amendments. Invoice/sold facts are not required to load a program.
- DELTA uses approved per-unit funding; NEW_COST derives base minus approved net; PERCENT derives base minus discounted basis under the stated demo rule. The derived rate has calculated provenance, not invented model confidence.
- The `net` extraction maps directly to the net-cost card. Currency/base and individual dates now have source-linked cards. Missing required facts stay review/missing, while inapplicable fields are grey NA.
- Calendar and date-order checks, currency format, amendment version/cumulative quantity and consumed/reserved-cap guards are enforced.
- Source/prepared arrays govern line comparison. In prepared HTML the program agent repairs the omitted line before human review, records its work and hands over only the uncertain reseller for confirmation. The human does not perform routine line loading or blanket validation.
- One final FO Submit records the human decision and a simulated ERP receipt with agreement/version, actual prepared lines, count, quantity, currency and authorized funding. Historical program context remains on the case.
- A single configured sender can represent PM/GTM across the fabricated vendors. Contact/domain complexity remains outside this simplified mode.
- Registered PDF metadata is attached to the case. The authenticated viewer fetches only the requested case's registered PDF, with size/type limits. PDF content is not parsed to infer loading fields or automatically certify authorization.
- Missing input/PDF prepares a targeted same-case request; explicit auto-email configuration invokes the existing idempotent outbox. Low confidence alone creates a human review rather than sending an unnecessary clarification.
- The bound-demo program reference must be in the body or subject; sample emails include it in both. Unrecognized/unidentified program references remain held rather than guessed.

## Configuration

Set `VD_LIFECYCLE_ENABLED=true` and `VD_LIFECYCLE_INTAKE_MODE=PM_GTM_MAIL` on the isolated demo environment. Set `VD_LIFECYCLE_PM_GTM_SENDER` to the owner's sending mailbox. If absent, a unique address in the existing contacts configuration is accepted as the PM/GTM sender. `GMAIL_ALLOWED_MAILBOX` is the receiving inbox, not the sender.

Actual clarification transmission additionally requires `VD_LIFECYCLE_AUTO_EMAIL=true`, `GMAIL_OUTBOUND_ENABLED=true`, a working Gmail session and the existing outbox schema. Keys and mailbox credentials remain server-side. No production configuration or real outbound message is changed by this code increment. The agreed sender/inbox pair is already configured privately on the isolated preview branch.

## Verification

Native suite with isolated embedded PostgreSQL: 391 tests, 389 pass, two skips, no failures on the final Front Office acceptance run. New tests cover conditional fields/derived rates, missing/duplicate/altered load lines, amendment/cap/date guards, exact money and signed over-credit, PM sender scope, PDF evidence/viewer, and low-confidence review.

The PM intake integration uses injected model/mail providers with actual PostgreSQL persistence: indexed PDF -> request only missing basis -> outbox confirmation/replay -> source reply correlated to same case -> extraction citation points to reply -> FO validation/load receipt. It sends no real email and is not evidence of successful live inference.

Browser rehearsals verify all 30 lifecycle closures and the connected API/PostgreSQL flow with a distinct AP screen. Final build passes. Chromium: all 30 lifecycle closures/reload/supervisor/mobile and connected authenticated API/PostgreSQL/finance/reconnect pass with zero page errors.

Confirmed sender/inbox pair is configured on the isolated preview branch using private environment settings. Actual model and Google OAuth credentials are production-scoped in the existing project; live preview inference/mailbox rehearsal remains pending. Existing saved cases receive additive FO projection upgrades; stale version-1 extraction must be refreshed before loading.

## Current FO chat alignment

The original FO-2 pass did not fully match the finalized human experience. The primary master rows and the FO-D01–12 crosswalk now correct that drift. Do not use the earlier generic Validate-all workflow or universal metadata requirements as the FO demo baseline. RTV confirms prior return context, with promotional fields grey NA and no new promotional agreement. Standalone/prepared evidence and connected/injected-provider evidence remain separate from successful live model/mail and owner acceptance.
