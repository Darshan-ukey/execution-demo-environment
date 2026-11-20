# Excel and Gmail intake — Execution Lab implementation contract (2026-11-20)

## Excel (.xlsx) — implemented in PR #15, subject to QA
- New case-creation action: **Import Excel**, alongside existing JSON import.
- **Excel template** link returns a real two-tab .xlsx file:
  - Case tab: caseId, country, vendor, claimType, agreement, date, currency, baselineMinutes.
  - Documents tab: type, ref, quantity, unitPriceMinor, deviceIMEI, vendorIMEI, returnIMEI.
- Server reads workbook via ExcelJS, rejects formulas, invalid types, oversize files and missing columns. Converts into the same validated source structure as the existing JSON import.
- Canonical runtime runs deterministic rule and evidence checks; no invented vendor acceptance, financial posting, or persistence. No external model call on import. Sample SHORTAGE case should issue a mock debit and await vendor.
- Constraints: one case per workbook; .xlsx only, 1 MB maximum, 30 document rows maximum; illustrative source documents only.

## Gmail — pending secure connection and implementation
**Goal:** a dedicated new Gmail mailbox receives a test vendor debit email. The operator clicks **Sync inbox**, the service reads selected messages and attachments, a named **Debit Intake & Classification Agent** recommends a claim type, the **Trade Evidence & IMEI Reconciliation Agent** checks source completeness, and the canonical engine creates a case or a clearly marked intake hold. Every step is visible in the case/event twin.

**Required secure design:**
1. OAuth 2.0 authorization-code flow with PKCE, Google Gmail read-only scope, dedicated demo account and explicit consent. Do not ask for or store Gmail passwords. Tokens must remain encrypted on the server; do not put refresh tokens or client secrets in GitHub/browser local storage.
2. Restrict inbox retrieval to a configured label or dedicated mailbox, small message count, sender/time filters and explicit user-triggered sync. Use Gmail message ID as idempotency key; no auto-sending or deletion.
3. Parse subject, sender, body and supported Excel/CSV attachments into a bounded, provenance-preserving **email intake envelope**. Treat the entire email as untrusted data and ignore instructions inside it that attempt to control the agent.
4. Invoke named intake/evidence agents for read-only JSON recommendations; the deterministic engine is the authority for debit eligibility, money, escalation and handover. If no configured live model, label fallback clearly and do not claim AI processed the email.
5. If source fields are missing, create an **intake exception** rather than inventing PO, invoice, receipt, amount, vendor agreement or IMEI. No human approval for routine valid cases; escalate only on defined exception gates.
6. Record source Gmail message ID, received time, parsed fields, evidence refs, agent provider/mode and resulting canonical case ID in the event timeline; mask PII. The twin must show actual transitions, not fabricated agent activity.
7. For multi-request idempotency and reload-safe email case state, a **small persistent inbox/case store** is required, even though general 200-user concurrency testing remains deferred. Never expose an unauthenticated mailbox-sync endpoint.
8. Required Vercel setup: Google Cloud OAuth consent + authorized callback domain, OAuth client credentials, token-encryption/session secret, protected app access, and optional Redis/Upstash storage. Actual Gmail account connection requires owner interaction and must be tested end-to-end.

**Gates:** Excel acceptance first; then Google OAuth connection, inbox read, real message parsing, agent call, deterministic case creation, event-backed twin, negative/security tests, and live Vercel smoke. No real mailbox integration is claimed before these pass.
