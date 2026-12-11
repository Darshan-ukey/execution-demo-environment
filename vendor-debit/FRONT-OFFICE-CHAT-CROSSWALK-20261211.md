# Front Office — chat decisions, master register and demo crosswalk

11 December 2026. Scope: Front Office only. The owner's finalized directions in this chat take precedence over earlier transcript-derived requirements. The ten scenario families are retained. This document explains and tests the correction to the existing master; it is not a second capability master.

## Authority and acceptance

The authoritative capability master remains CAPABILITY-REGISTER-20261210.md. Its current rows and FO decision crosswalk are corrected in this increment; older dated implementation notes remain historical evidence. PR #27 carries the implementation. Review baseline: 9e54ce75fcb3a1607051ea5e7f530984be22c668.

A feature count or passing old lifecycle test is not acceptance of the owner's experience. Front Office acceptance checks the actual rendered source/form/review/submit path against the decisions below. Standalone prepared execution and live provider/mail execution are separate evidence tracks. Only the former may be accepted from a fully prepared HTML walkthrough; no actual model call or sent email is inferred from it. Owner visual acceptance remains open.

## Decision crosswalk

| ID | Finalized chat decision | Master/build before this correction | Correct Front Office behaviour | Evidence / remaining boundary |
|---|---|---|---|---|
| FO-D01 | One PM/GTM mailbox sends requests to the designated demo Gmail inbox | The master LC-05 main row still asked for contact role/vendor/country scopes and vendor-origin authority, despite the later simplification note | The configured sender represents PM/GTM for all fabricated vendors. No second vendor mail or forwarding-chain workflow is required | Existing PM intake tests and private preview configuration. Actual receiving/sending session rehearsal remains open |
| FO-D02 | Loading facts are in email; PDF is supporting vendor approval | Source viewer exists; earlier requirements still mixed attachment validation and authority discovery | Extract business facts from email. Show email and approval evidence with the work form. A dummy/illustrative PDF is sufficient for prepared HTML; actual attached PDF is viewable when connected. No OCR or hash-based authorization | Source/PDF view plus scoped attachment tests; live PDF retrieval not claimed from a mock |
| FO-D03 | AI prepares the work; human makes a final Submit decision | The FO screen required an extra blanket Validate applicable fields click before Submit | Clean prepared FO is immediately ready for one Submit. Server rechecks blockers and records that explicit human decision, then obtains simulated acknowledgement and routes to BO | front-office-chat-crosswalk.test.js; final browser rehearsal asserts no blanket FO validation button |
| FO-D04 | Human verifies low-confidence fields against source | No genuine uncertain field in the prepared FO correction; a global extraction-review action could mask the intended task | The completeness scenario has agent-repaired lines and a clearly uncertain reseller. Human confirms that field against its email quote. Confirming one field cannot clear another. Missing/failed fields cannot be waived as confidence exceptions | Per-field review and source-quote tests; browser modal confirms reseller only. Actual model confidence remains actual-provider data |
| FO-D05 | Missing information triggers automatic clarification and same-case resume | Standalone case waited for the human to click Request missing information | The prepared missing-basis case starts in WAIT_INFORMATION with the communication request already recorded. The response event resumes the same case. Connected outbox remains idempotent and separately reports actual delivery | Prepared simulated request is labelled; PM intake PostgreSQL/outbox test uses injected providers; successful real sending still open |
| FO-D06 | Fields vary by applicability; unused fields are NA and grey | Company code, program version, request type and SO became universal required email inputs | Company/version/type are system/reference context when not supplied. SO is required only for the order-specific amendment. Base cost is not requested for a simple supplied delta. Net cost, percentage/basis, prior/add and end-user fields follow their case rules | Typed-contract tests and shared FO form; missing required business facts remain MISSING, never NA |
| FO-D07 | Agents do preparation and calculation before the human review | The completeness case exposed a manual line-repair task as the default human job | Program preparation detects and restores the authorized missing line, records the before/after line counts and leaves only the uncertain reseller for human verification | Source/prepared arrays, preparation trace, exact arithmetic and negative line tests |
| FO-D08 | Submit simulates program loading and hands off to BO | Loading/handoff existed but followed the redundant validation click | Submit records the final decision, field confirmations, source references, checks and calculation; simulated acknowledgement retains actual prepared lines and revision; same case moves to BO | Durable action/replay and connected browser tests; actual ERP remains simulated |
| FO-D09 | Apply the agreed NA/applicability rule to RTV (implementation interpretation, not a new scenario) | RTV used the same Load program language as a promotion | RTV displays existing return authorization context. Promotional pricing/validity/reseller fields are NA; its action confirms context and routes to BO. It produces a context receipt, not a new promotional agreement | RETURN applicability and receipt/history assertions; broader RTV collection/accounting branches remain outside this FO correction |
| FO-D10 | Ten finalized demo families, multiple vendor cases, reusable workbench screen | Ten families/30 cases existed, but checks did not prove the finalized human experience | Keep LC-S01–LC-S10 and 30 prepared cases. One FO screen changes data, applicability and actions. Scenario catalogue does not create ten processing screens | Scenario-ID/count regression and all-30-case browser rehearsal |
| FO-D11 | Assisted and touchless paths, with explicit human handoff | Basic controls existed; touchless uncertainty did not naturally look like a ready human task | Uncertain prepared work is in Human review. The final FO decision is retained; resolved touchless work can hand off to the next agent. Assisted cases retain later stage human decisions | Control/task state tests; continuous background scheduling remains open |
| FO-D12 | Inspect what each agent received, checked, calculated and handed off | Source/history existed, but FO submission details were mostly prose | Submission history exposes structured field confirmations, check results, calculation and source references. Execution acknowledgement exposes the simulated receipt. Specialist JSON tasks remain separately inspectable | Native trace assertions and rendered history details. Prepared history is not labelled as an actual provider run |

## What did not change

- The authorized sender/inbox pair already confirmed by the owner remains in private preview configuration.
- No extra source channels, vendor forwarding validation, OCR or generic workflow designer is added.
- No new scenario family, architecture rewrite or separate scenario screen is introduced.
- Real ERP/AP transactions remain simulated. BO, disputes, collection, reconciliation and AP detail corrections are not accepted by this FO review.

## Shared FO data contract

| Data group | Required source facts / applicable inputs | System or conditional context |
|---|---|---|
| Identity/approval | Vendor, program or original return reference, approval reference, country, currency and supporting evidence | One configured PM/GTM sender; no separate vendor-message origin chain |
| Products/customer | Material/VPN, authorized quantity; reseller for program cases | End user only when restricted; SO only for the order-specific amendment |
| Program validity | Start/end dates for new/amended discount programs | Not requested for an inherited RTV source context |
| Delta | Explicit approved per-unit funding | An unused base cost is NA rather than an additional PM question |
| New cost | Approved net cost and applicable base cost | Funding is calculated deterministically; do not ask PM to supply the same derived value again |
| Percentage | Percentage, explicit basis and applicable base cost | Funding is calculated from the stated demo formula; unknown basis pauses and requests clarification |
| Amendment | Prior quantity, additional quantity and resulting cap; order reference where applicable | Program revision and company are system context; preserve consumed/reserved cap checks |
| RTV context | Authorized return quantity and net unit value, original authorization reference | No new promotional pricing agreement is loaded; further return/credit/replacement details belong to the later workbenches |
| Load/review | Source/prepared line comparison, per-field confidence/check result, unresolved review fields | ERP/context receipt, program revision and ownership are generated/recorded by the workflow |

## Remaining acceptance items

- Successful real model extraction and actual send/reply/PDF rehearsal. Current production-scoped credentials are not proof of a working preview runtime.
- Simulated adapter failure/retry branch and downstream operational gap corrections.
- Owner review of the corrected FO experience. No row is marked OWNER_ACCEPTED merely because tests pass.

## Verification receipt

- Native suite: 401 tests, 399 pass, two skips, zero failures with isolated embedded PostgreSQL.
- Build: standalone regenerated; module syntax and static packaging checks pass.
- Chromium: explicit FO chat assertions plus all 30 lifecycle closures/reload/supervisor/mobile pass; connected authenticated API/PostgreSQL/finance/reconnect passes; zero page errors.
- FO-D09 is explicitly a business application of the owner's applicability rule; it is not represented as an additional verbatim owner instruction or a new scenario family.
- Master main rows were updated directly. Historical notes are retained with their original dates. Live provider/mail and owner visual acceptance remain open.

## Deferred platform generality — not extra FO demo requirements

Arbitrary new-program onboarding, free-form multi-line extraction beyond the bounded fixtures, amendment variants beyond the quantity example and a production-approved vendor rule catalogue are future platform work. They must not be introduced as additional blockers or extra scenarios for the agreed prepared ten-case demo.
