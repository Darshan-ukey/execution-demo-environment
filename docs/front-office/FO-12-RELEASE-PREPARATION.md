# FO-12 — Independent release preparation and rollback checklist
Status: PREPARED / NOT ACTIVATED. 16 December 2026.
Extends vendor-debit/FINAL-LIVE-ACCEPTANCE-RUNBOOK-20261212.md; preserves all H01–H14 and EXT-01–07. No actual hosted change or secret read, no approval implied.
## Release unit and evidence
- Known passing runtime baseline 1716d3dc83b3ef14aabc5f9c766263f9aca58c64, CI 49790628724 (564 native, zero failures/skips, parity and both browser suites). Final independent assertion candidate eca00058c53e4eebb42f0d4db2b61ff9d797abcb passed CI 49794046588 / job 153408745905: 566/566 native, zero fail/skip, source parity and both Chromium suites PASS. Choose final combined FO/BO runtime SHA only after all relevant tests. Record immutable deployment ID, environment, Git SHA, migration digests, evidence manifest, isolated workspace, config revision and approval receipt.
- Do not treat documentation-only commits as a new certified runtime. Re-run exact candidate after BO changes. Retain prior tested build.
## Configuration checklist (names only; values server-side)
| Check | Requirement before activation | Gate |
|---|---|---|
| Database | DATABASE_URL targets isolated preview DB; VD_WORKSPACE_ID uniquely identifies fresh fictional workspace; never use production connection; backup/restore proof and 43-table schema catalogue | EXT-04 |
| Migrations | In disposable environment run public ledger prerequisites then fo03_operational_schema_v1.sql, fo03_operational_actions_v1.sql, bo03_operational_extension_v1.sql, ops_reference_clone_v1.sql; validate all applicable existing migration dependencies and FK; don't reapply non-idempotent schema/seed to existing schema | EXT-04 |
| Reference setup | Pristine fictional reference, no cases/actions/allocations, clone via existing supervisor reset; VD_FO_REFERENCE_WORKSPACE and VD_FO_REFERENCE_RESET_ENABLED only scoped to preview; record clone receipt; no automatic workspace switch | EXT-01/04 |
| FO routing | VD_FO_OPERATIONAL_ENABLED=true, VD_FO_OPERATIONAL_MODE=DEMO only for authorized demo workspace, VD_LIFECYCLE_INTAKE_MODE=PM_GTM_MAIL, VD_LIFECYCLE_ENABLED=true; verify authorization and no fallback into legacy path for registered operations. Default off until approval. ISOLATED_TEST policies cannot authorize DEMO | EXT-01/04 |
| Policy | Explicit approved fictional scope, current revision, exact restricted source/assumption digest; retain DRAFT for unapproved rules; activation_scope AUTHORIZED_DEMO_RUNTIME only after owner approval; no production-policy claims | EXT-01 |
| Mail | GMAIL_ALLOWED_MAILBOX and VD_LIFECYCLE_PM_GTM_SENDER already agreed; verify OAuth server-side and scope; GOOGLE_OAUTH_CLIENT_ID/SECRET configured securely; no secrets in repository or chat; confirm read-only intake first | EXT-02 |
| AI | AI_ENABLED=true only after verified provider access; GEMINI_API_KEY and configured model or existing provider settings available server-side; publish reviewed seven-role config; record model version, actual run receipt and typed evidence; missing provider fails closed | EXT-03 |
| Outbound | VD_LIFECYCLE_AUTO_EMAIL and GMAIL_OUTBOUND_ENABLED remain false until explicitly authorized scoped clarification delivery; verify same-thread allowed recipient and outbox idempotency; no vendor recipients | EXT-05 |
| Access | VD_ACCESS_MODE, DEMO_OPERATOR_TOKEN and VD_FINANCE_REVIEWER_TOKEN configured in secret store as applicable; existing supervisor/agent/finance role boundaries tested; separate review/post authority | EXT-04/06 |
| Automation | VD_LIFECYCLE_AUTONOMY and VD_LIFECYCLE_AUTO_POLICY inactive until exact isolated scheduler/workspace test; preserve existing policy and human holds; no production cron activation | EXT-04 |
| UI | Standalone parity; existing case screen and all six benches; verify source preview, holds, reviewed recovery, replay, reset and prepared fallback; no unsupported live labels | EXT-06 |
## Preflight and activation order
1. Verify final exact runtime CI, all relevant source and transaction acceptance gates, and restricted data scope. Confirm no confidential DTP/real records in public artifacts.
2. Record existing production deployment ID and current configuration baseline without revealing values; take isolated DB backup or branch recovery point; confirm restore in a separate disposable workspace before any candidate activation.
3. Deploy only isolated preview from exact SHA (no alias promotion); validate health, protected access, wrong-scope denial, inactive policy and no financial/outbound effects.
4. Review fictional assumptions with owner, activate only selected programme revisions in fresh preview workspace; publish reviewed role config and verify model/authorized mailbox. Use approved secrets and access only.
5. Execute existing H01–H14 with additional FO/BO handoff checks. Real provider and mail required where specified; simulated ERP/financial activity only. Keep source-specific T18 multi-attachment selection outside agreed single-PDF scope. Record all actual receipts and unresolved exceptions.
6. Release only after explicit owner approval of exact build, scope, migration evidence and rollback plan. No automatic production promotion. Rehearse exact candidate; verify no cross-workspace or duplicate financial effects.
## Rollback decision and procedure
Trigger: wrong workspace, authorization or scope failure, incorrect quantity/funding, duplicate write/send, stale agreement, invalid handoff, data corruption, provider misrepresentation, or broken prior lifecycle.
- Stop new demo processing: disable operational, scheduler and outbound configuration in the affected preview only; suspend further simulated actions. Do not delete cases, overwrite histories, reverse financial entries silently, or rerun failed sends blindly.
- Record failing deployment/workspace/case/action IDs, UTC time, evidence and current state. Preserve committed receipts and capture backup/branch snapshot.
- Reassign preview to last known-good immutable deployment through existing release mechanism; restore previous configuration securely. Validate that previous code is compatible with the additive schema. If not, use a fresh isolated reference workspace on prior compatible branch. Do not apply destructive down-migrations to shared or production DB.
- Reconcile already committed operations with independent read-back; previous valid receipts retained. Route unreconciled state to supervisor. Never replay a transaction merely to repair UI state.
- Run health/access rejection, source parity, prepared fallback and transaction smoke in isolated environment. Document actual recovery and test receipts. Only owner-authorized controlled reactivation afterward.
## Completion boundary
Checklist and rollback procedure prepared offline. No preview deployment, hosted backup/restore rehearsal, secret validation, policy activation, production change, or owner acceptance performed. FO-12 preparation subtask closed; deployment and actual rollback rehearsal remain dependency-open. EXT-01–07 unchanged.
