# Final live acceptance runbook — 12 December 2026
Authority: CAPABILITY-REGISTER-20261210.md and FINAL-ACCEPTANCE-GATES-20261211.md. Engineering baseline 65ff0371cd6edf3118ee4e3b9eec5b543e37c164; CI 48912148322: 468/468, zero failures/skips, three Chromium journeys and injected dashboard/reset PASS. No production promotion. Functional scope frozen.

## Activation prerequisites
A1 owner renews scoped Gmail consent; verify allowed receiving mailbox and sender, read and approved clarification scopes, successful refresh without exposing credentials.
A2 verify successful configured model inference with typed output, provider/model/run receipt; no fabricated or fallback response classified live.
A3 configure secure recurring preview scheduler; verify expected workspace lifecycle_preview_20261210, authenticated tick, recurring execution and rejection of wrong workspace. Never activate production cron for preview.
A4 authorized operator and independent finance reviewer access; do not share tokens in chat or logs.

## Hosted acceptance matrix
| ID | Procedure | Expected evidence |
|---|---|---|
| H01 | Record exact READY preview revision, workspace, health, model and mailbox readiness | HTTP200 schema check; authenticated status; no production mutation |
| H02 | Authorized PM/GTM sends complete program request with approval PDF | One case, original message and attachment provenance, typed fields, live model receipt |
| H03 | Replay same email and restart/reload | Same case and revision; no duplicate action or financial output |
| H04 | Send incomplete request; allow scoped clarification | One authorized threaded reply with actual Message-ID and original subject; case waits |
| H05 | Reply with missing field in same thread | Same case, new source revision, preserved history; no old-message overwrite |
| H06 | Observe scheduler without manual continuation | Durable specialist completions and eligible automatic stage transition; recurrence receipts |
| H07 | Human review, correction, return to AI | Decision persisted; stale proposal rejected; resume correct revision |
| H08 | Submit eligible program and execute BO calculations | Exact entitlement, claim cap and line math; duplicate rejected; simulated debit receipt |
| H09 | Dispute and correction; credit allocation | Exact residual, traceable recovery; invalid or excess credit rejected |
| H10 | Attempt unauthorized posting then authorized simulated posting/clearing | Rejection without mutation; independent reviewer approval; exact clearing and closure |
| H11 | Observe provider failure and explicit retry; changed source | No financial side effects, bounded retry, obsolete failure does not block new input |
| H12 | Supervisor dashboard and refresh | Recorded decisions, specialist durations, autonomous vs policy transitions; no unsupported effort/FTE claim |
| H13 | Offline fallback, reload/reset and connected reset guard | Prepared mode labeled; repeatable fixture reset; hosted cases preserved |
| H14 | Owner walkthrough and release decision | All receipts linked to Master; explicit approval or documented residual rejection |

For each H test record UTC time, deployment commit, workspace, case ID, source/message/task IDs where applicable, expected vs actual, evidence location, PASS/FAIL/BLOCKED, defect and retest. Redact credentials and personal content. Only synthetic business amounts and simulated ERP/AP operations; no actual vendor financial messages. Clarification only to authorized PM/GTM sender.

## Release controls
Require H01–H14 pass or explicit owner disposition; G2/G3 actual live acceptance cannot be substituted by injected tests. Confirm production environment variables and workspace separation, database recovery/backup evidence, rollback deployment ID, secret scope, access controls, provider failure behavior and no real ERP/AP writes. Obtain owner approval before promotion. After authorized release, smoke test health, access rejection, prepared fallback and isolated test case; rollback on critical failure. No production release in this runbook preparation.

## Current disposition
Engineering regression PASS. H02–H12 positive hosted tests remain unexecuted pending A1–A4; H13 prepared/injected PASS, hosted owner rehearsal pending. H14 owner approval pending. Do not mark live or production accepted.
