# VD-48–VD-51 Continuous Correspondence — QA Evidence Checkpoint

Date: 2026-11-20
Implemented commit: `890a7dd34f54ae9cc24827774169735c11058c6e`
Source run: https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44684557308
Result: **PASS for checked-in CI scope; real isolated PostgreSQL validation NOT EXECUTED.**

## Executed evidence
- Node 22 native: **200 passed, 0 failed, 0 skipped**.
- Headless seven canonical vendor debit scenarios: **PASS**.
- Chromium: S1–S5 workflows, admin/AI/routing, process-first workspace and communications/agent handoffs on desktop and mobile: **PASS**.
- The communications browser journey checks the five-email demo, then connects to the shared-ledger API using an injected **memory-backed test repository** and submits a sixth email; no hidden five-email cap or UI regression. This tests the UI/API contract, NOT PostgreSQL persistence.
- Native `unbounded-communications-ledger.test.js` validates >**1,500 distinct emails** indexed to one case, **240 emails across 12 API requests**, later-message reference reuse, duplicate suppression, conflicting-invoice HITL, case/task journal linkage and pagination.
- Native `postgres-ledger-contract.test.js` validates transaction boundaries, advisory-lock query invocation, idempotent delivery response, rollback on injected failure and task snapshot/event query issuance against a mock SQL client. It does **not** prove that migration SQL runs or that a live PostgreSQL transaction succeeds.
- Protected API fails closed when no `DATABASE_URL` or `DEMO_OPERATOR_TOKEN` exists; it cannot silently claim durable storage.

## Requirement disposition
| Requirement | Status | Evidence and remaining acceptance |
|---|---|---|
| VD-48 | **PARTIAL** | Incremental API, no total-message count cap and 1,500+/240-message tests pass. Live long-running mailbox adapter and infrastructure-scale soak tests outstanding. |
| VD-49 | **PARTIAL** | Indexed correlation across all messages, ambiguous HITL and paged history pass in memory. Physical PostgreSQL readback and concurrent writers outstanding. |
| VD-50 | **PARTIAL** | Email/task/case events share case IDs in memory; Postgres adapter/schema and rollback contract exist. Canonical debit business-state events are not yet appended to the same durable ledger. |
| VD-51 | **PARTIAL** | Sample-overrun and pagination regression passed. Worker restart recovery, migration verification, concurrent duplicate load and isolation/security verification remain unexecuted. |

## Outstanding external dependency
Provision a **dedicated** PostgreSQL/Neon datastore for this application (do not reuse Atlas). Apply `vendor-debit/db/001_unified_case_ledger.sql`, configure `DATABASE_URL` and `DEMO_OPERATOR_TOKEN` server-side, then run migration smoke, independent restart, concurrent ingestion and readback tests. The database was NOT provisioned or populated in this checkpoint. No live vendor email or finance posting was performed.

## Deployment discipline
One feature commit was pushed to the GitHub-connected `main` branch. No manual Vercel preview deployment was invoked. Automatic deployment behavior is governed by the existing Vercel Git integration.
