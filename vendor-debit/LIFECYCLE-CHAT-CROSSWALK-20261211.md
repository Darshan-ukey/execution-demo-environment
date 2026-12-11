# Remaining lifecycle: chat → master register → implemented work

11 December 2026. Complements the Front Office and Back Office crosswalks. Scope remains ten scenario families and six reusable workbenches. Reference systems, vendor responses, debit submission and accounting actions are simulated; actual model executions are recorded separately.

| Decision | Agreed experience | Earlier gap | Implemented record/control | Proof |
|---|---|---|---|---|
| LC-D01 | Approved versus actual eligible sales, including returns/cancellations | Zero-only fields | Gross 78 − returns 2 − cancellations 1 = eligible 75; preserved raw and net lines, 750 claim | Recovery unit + browser variants |
| LC-D02 | Prevent same business claim in another email/case | Within-case duplicate only | Workspace-locked claim admission checks vendor/company/program/invoice-line/material/currency; prior registered quantity counts against cap; admission and debit commit in same transaction | Persisted registry restart test; duplicate fails, unique over-cap fails, remaining 25 succeeds |
| LC-D03 | Vendor-dependent grouping | Scenario-only group label | Versioned synthetic vendor policy separates groups/period; real individual debit records. S07 120/80; S09 200/100 | BO + recovery tests |
| LC-D04 | Disputes workbench and FO dependency | One fixed adjustment flag | Original claim, vendor reason, investigation, FO source/version comparison and handoff retained; approved correction records revised version/rate without rewriting original debit | Recovery + browser variants |
| LC-D05 | Contest/resubmit when further credit is owed | Alternative absent | Same debit, residual-only correspondence; wait for supplementary CN; no adjustment or new original claim | 600 / 550 / further 50 closes; browser test |
| LC-D06 | Collection workbench with workflow | Await-credit flag | Submission/debit references, recipient, open value, sequenced follow-ups, next-review cue, credit receipt and dispute route | Bounded reminder + browser tests |
| LC-D07 | Reconciliation validates each credit and debit | Allocation text only | CN identity/vendor/payee/company/currency/program/invoice/quantity/price checks; unique per-credit/per-debit allocations; exact totals and signed residual | 300 → actual 200/100 documents; negative duplicate/currency/reference/excess checks |
| LC-D08 | Unmatched credit investigated | No continuation | CN40 excluded from allocations and blocks settlement until simulated vendor evidence identifies another program and transfers investigation; never counted as recovery here | Unit + browser variant |
| LC-D09 | Separate AP Posting workbench | Boolean acknowledgement | Instruction includes company/payee/currency, debit refs, allocation and adjustment rows, demo account mapping; finance-authorized acknowledgement binds exact instruction; changed or absent acknowledgement blocks closure | Unit + authenticated API/browser flow |
| LC-D10 | Reconciliation closes only after posting | Closure depended on flags | Independent posting and clearing records; original claim, matched credit, approved adjustment/replacement and zero residual retained | All 30 lifecycle closures; negative altered-allocation/fake-posting test |
| LC-D11 | RTV credit OR replacement | Replacement-only path | Route selection locks after evidence; original PO/RMA/replacement links; delivered/not-invoiced proof or CN500; mutual exclusion prevents double recovery | Both unit paths and credit-route browser variant |
| LC-D12 | Human reviews completed work, one Submit | Blanket validation at later stages | No blanket Validate action on workbench UI; Submit checks exact records and retains actor/decision; AP receipt remains explicit external event | Chromium standard + variants |
| LC-D13 | Workflow, supervisor and case history | Broad stage counters and prose | Six-workbench queue counts; dispute/collection/AP/reconciliation handoffs, structured investigation/communication/credit/allocation/instruction/receipt histories | UI/reload + connected persistence tests |
| LC-D14 | Specialist orchestration and configurable models | Generic downstream context | BO and recovery entity inputs supplied as JSON; dispute investigation and FO review specialist steps, provider tasks/version/stale/retry controls retained | Orchestrator tests; real provider rehearsal recorded separately |

## Field coverage by workbench

| Workbench | Required extracted/prepared data | Validation/reference | Human / handoff |
|---|---|---|---|
| Back Office | FO agreement/version/approval; invoice line/date; SKU/reseller; quantity/gross/returned/cancelled; rate; currency; payee/type; grouping policy; prior/reserved/available quantity | Independent synthetic source lines and program cap; line identity once; vendor policy; exact minor-unit total | Prepared repairs and exclusions visible; final Submit generates debit(s) and routes Collection |
| Disputes | Original DN and source/version; CN, vendor reason, difference; loaded/source rate; FO finding/handoff; decision, actor/rationale, revision or residual resubmission | Original financial history preserved; adjustment only supported 50 correction; resubmission cannot duplicate original debit | Review correction or contest; pending credit remains open |
| Collection | Vendor recipient; submission/evidence status; debit refs; outstanding amount; reminders; next review; received credit; dispute/recovery route | Separate submission, receipt and settlement; bounded sequenced reminders; no invented actual vendor receipt | Incoming simulated event resumes same case; financial residual routes Disputes |
| Reconciliation | CN/DN refs; vendor/company/payee/currency; invoice; quantity/unit rate; allocations; unmatched CN; adjustment; residual; AP/clearing refs | Credit unique; exact per-document allocation; no over-recovery; unassigned value remains investigation | Final submit only after exact posting match and zero residual |
| AP Posting | Instruction, company, payee, vendor, currency, mapping, debit/credit allocation rows, adjustment/replacement route, posting ref | Independent finance authorization on acknowledgement; exact instruction fingerprint retained | Simulated receipt routes Reconciliation; no real accounting entry |

NA is used only for inapplicable credit/replacement/adjustment/serial fields. Missing information remains a blocking exception. Monetary values and configured demo policies are fabricated; source transcripts do not approve a global grouping, tolerance, tax or GL matrix.

## Source validation and boundaries

Consolidated discovery paragraphs 299–315 support payee/type repair, omitted eligible lines, grouping, DN submission/tracking, CN matching and AP-dependent closure. Paragraphs 346–367 support exception automation. APAC VDD supports the separate replacement/credit recovery concept. Owner chat controls the expanded lifecycle demo regardless of actual operational ownership.

Live provider inference, actual Gmail indexing/clarification delivery and owner acceptance require their own evidence. A passing injected-provider test or prepared HTML does not establish live operation. Real ERP, real accounting posting, production skills/capacity WFM and unconfirmed Ingram-specific thresholds remain outside this demo.

## Verification checkpoint

- Native suite: **423 tests; 421 pass; 2 skips; zero failures** (isolated PostgreSQL/PGlite enabled).
- Build: server/client syntax, HTML packaging and TypeScript checks pass.
- Chromium: all 30 standard lifecycle closures, reload, supervisor and mobile pass; four additional netting/dispute/unmatched/RTV-credit variants pass.
- Chromium → authenticated API → isolated PostgreSQL: finance-controlled lifecycle and reload/reconnect pass. Stable instruction comparison survives database JSON key ordering.
- Persisted cross-case test: duplicate rejected after service restart; unique over-cap claim rejected; unique remaining 25 accepted; workspace separation retained.
- Live provider checkpoint before this deployment: existing production probe returned `DETERMINISTIC_FALLBACK / PROVIDER_HTTP_ERROR`; no successful inference claimed. Provider/OAuth configuration targets have been enabled for preview without copying secret values into source. Live rehearsal follows the preview deployment.

## Deployed financial rehearsal and provider diagnosis

At commit `65ef61bbf06c0aae3824be668bc7452ee97bf9d1`, the protected Vercel preview completed a synthetic case through actual authenticated API and deployed PostgreSQL: authorized100 / eligible75 / DN750 / CN750 / allocation750 / independent finance posting / clearing / closed. Receipts: `POST-VD-LIVE-REHEARSAL-20261211` and `CLR-VD-LIVE-REHEARSAL-20261211`. Financial external systems remain simulated.

The preview model probe returned actual OpenRouter HTTP **402** for `openai/gpt-4o-mini`; this is not successful inference. An explicit preview-only free mode now selects `openrouter/free` separately for each specialist, without a paid fallback. Existing paid or custom assignments remain available; default production behavior is unchanged. Requested router and resolved model are both retained when supplied by the provider. The free router is documented at https://openrouter.ai/openrouter/free and https://github.com/OpenRouterTeam/docs/blob/main/guides/routing/routers/free-router.mdx . Free inference availability is subject to provider limits, not guaranteed by UI completion.

Updated native checkpoint: **424 tests, 422 pass, two skips, zero failures**. Scoped preview model/OAuth configuration and independent finance credential are configured server-side. The owner-authorized missing-information reply flags are enabled only on this branch preview; no real email has been sent as part of these checks.

## Live readiness correction

The existing designated receiving inbox is connected in the original workspace, but its OAuth grant was absent from the isolated preview workspace. A server-only connection-workspace setting now explicitly reuses that same mailbox grant; case, outbox and agent records remain isolated. Access still requires the configured allowed mailbox. Simple PM/GTM-mode inbox queries are constrained to the one permitted sender. No consent grant or refresh token is copied into source.

The free router failed the first proposal check (provider/schema error, not successful inference). The explicit free demo configuration now uses the current OpenRouter public model catalog's structured-output-capable `liquid/lfm-3-1.7b:free` primary and `google/gemma-4-26b-a4b-it:free` fallback. Separate specialist prompts/tasks are retained; no paid fallback. Bounded provider timeout/schema diagnostics identify failure without exposing raw content. Latest unit checkpoint before deployment: 425 tests, 423 pass, 2 skips, zero failures.

## Current external limit

On ready preview `b4340d079d471e76ce0876402a9f8f9d7dd7b26a`, the scoped existing inbox connection is visible. The explicit free-model attempt returned HTTP429 (OpenRouter / free Gemma fallback), following the paid-model HTTP402 and router failure. These are recorded as failed tasks, never agent execution success. No further automatic quota retries, paid purchases or real vendor financial messages were attempted. Usable provider quota/credits or an alternative valid API key remains external; the completed prepared-demo lifecycle and deployed financial rehearsal remain independently reviewable.

Mailbox status now offers an authenticated, read-only profile verification: refresh existing grant and check permitted inbox identity without reading message bodies or sending mail. Outbound delivery remains separately unverified.

## Final admission and mailbox readiness audit

A new email/custom case may not inherit an already-issued debit from a later-stage fixture. Alias cases now start at FO, with distinct debit/credit IDs and no inherited load/debit/recovery receipts; indexed Gmail attachments also reset historical financial flags. Canonical prepared cases retain their agreed seeded stage context. Persisted regression includes the late-template bypass check.

Read-only Gmail verification against the deployed preview returned HTTP503, so the presence of an existing authorization record does **not** establish usable mailbox access. The endpoint now distinguishes expired grant/reconnect, rejected OAuth client, missing connection and generic network/profile failure using bounded codes. No real email was sent. Live mail rehearsal remains an external readiness item until that check passes.

Final local regression after admission and readiness fixes: **427 tests; 425 passed; two skipped; zero failed**. Build passes. All 30 prepared lifecycle browser paths and four alternative journeys remain validated; later changes are confined to server-side admission/readiness/configuration and their regression tests.

## Final hosted readiness result

Ready preview at code commit `106a060e57c6d4f0c5c2f0ed71010b80781cf5b7`: https://execution-demo-environment-r2bjd6fpw-ukeydarsh-2051s-projects.vercel.app/vendor-debit/demo/lifecycle-standalone.html . Hosted HTML returned HTTP200 with the recovery contract and workbench actions.

The authenticated mailbox verification returned **GMAIL_REAUTH_REQUIRED**, readVerified:false. Google rejected the existing refresh grant; the mailbox owner must reauthorize using the existing Gmail connection flow. A stored connection record alone is not a valid live-read proof. No real email was sent. Live inference remains blocked by observed paid-model402 / free-model429 outcomes.

The prepared demo capabilities are implemented and reviewable. Live gates remain deliberately open for provider quota and mailbox reauthorization; owner review and optional P1/P2 platform scope are not implied by automated test passes. Production has not been promoted.
