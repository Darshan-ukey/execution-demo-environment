# Unified Case & Communications Ledger — Operating Contract

Updated: 2026-11-20 | Product: generic Vendor Debit Agentic Execution Platform

## Volume and demonstration rule
**Five emails is an acceptance/demo scenario, not a cap.** The product sets no fixed lifetime maximum on emails per vendor, case, thread, mailbox or workspace. Ingestion is incremental. Operational limits may apply to each transport request (currently up to 20 messages and 260 KB) and result page (up to 200 records); these are not lifetime quotas and are handled by successive requests/cursors. Actual sustainable volume depends on storage capacity, retention, indexes, security and infrastructure scaling.

## Two intentionally distinct modes
1. **Request-scoped preview:** `POST /api/case-communications` accepts a supplied batch, correlates it and returns paginated case projections. This has no shared durable state. The current standalone demo continues to work without a database; it must not be represented as persistent intake. Sending all historical emails on every request is not recommended beyond small previews.
2. **Shared case ledger:** `POST /api/case-ledger` with `{type:"INGEST",message}` or a series of transport-sized batches ingests once into a dedicated PostgreSQL store. It uses a transaction, vendor/source advisory locks, a unique (workspace, source, messageId) constraint, case reference indexes and a unified case event journal. `GET /api/case-ledger` pages through cases; `GET /api/case-ledger?caseId=...&cursor=...` pages through one case's indexed correspondence. The browser's **Connect shared ledger** control activates this mode only when the server is configured, and the operator supplies a demo access token.
 
## Case matching contract
- Keep case identity stable across unrelated email threads when the vendor and strong business references match (case/debit/invoice/vendor-claim references). Normalize reference punctuation and case, but never assume subject alone proves identity.
- Index references from *all* prior messages, not only the first. Prefer deterministic match to the strongest indexed evidence.
- Different vendors never merge. Conflicting strong references or equally plausible candidates go to a separate HITL correlation task. No autonomous merge, case closure, debit issuance or vendor acceptance follows merely from interpreting an email.
- Retries use source + message ID and a content hash. Identical re-delivery is idempotent; changed content under the same key is rejected for investigation.
- Every accepted email and correlation decision is associated with a case ID, with task state and an append-only journal sharing that case ID.

## Deployment boundaries and prerequisites
- The database adapter is dormant until both `DATABASE_URL` and `DEMO_OPERATOR_TOKEN` are configured *server-side*. No other repository (especially Atlas) is used by default. Never put secrets in client JS, Git, or chat.
- Provision a dedicated PostgreSQL store (e.g. a Vercel Marketplace-managed Neon database), then apply `vendor-debit/db/001_unified_case_ledger.sql` once using an authorized migration client. The repository does not auto-migrate an unknown database.
- Set `VD_WORKSPACE_ID` (default `demo`) for workspace isolation. The demo token gates API access but **is not** enterprise identity, RBAC, per-user audit or multi-tenant authorization. Do not expose real confidential vendor communications until proper authorization, retention and audit controls are in place.
- No Gmail OAuth, inbound mailbox polling, vendor sending, settlement, ERP/API posting or live AP financial action is created by this ledger. Those require independently configured, authorized adapters.

## Test/acceptance gates
- Native: >1,500 email incremental correlation; pagination; source ID/hash idempotency; same-vendor cross-thread linkage; later-message reference reuse; cross-vendor separation; same-thread conflicting invoice HITL; case-task journaling; 240 messages across 12 API requests; authentication fail-closed; transaction/rollback API contract.
- Browser: five-email demonstration and mobile compatibility. The shared DB connection path needs a provisioned isolated PostgreSQL target before it can be marked database-integration verified.
- Real PostgreSQL verification still required: migration application, concurrent duplicate delivery, transactional rollback, worker restart, cursor paging, HITL update and readback, cross-region authorization. Passing mocked driver tests does not satisfy this gate.

## Next integration
Connect the case-engine's deterministic debit/dispute transitions to the same `vd_events` history, and define a connector-worker interface for Gmail intake. A read email alone is never sufficient evidence to authorize a financial action.
