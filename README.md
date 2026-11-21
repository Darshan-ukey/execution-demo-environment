# Execution Demo Environment
**Priority 1: Ingram Vendor Debit agentic demonstration (site visit next week).**
**Priority 2: reusable independent execution-readiness test environment for Atlas.**
Status: **v0.1 mock workbench committed; not yet browser-tested.** No LLM runtime, external integration, or certification implemented.\n\n## First working artifact\nOpen `vendor-debit/demo/index.html` locally in a browser. It is a single-file, offline, synthetic Vendor Debit demo with three cases, six simulated agent roles, deterministic rules, HITL approve/reject, case state, audit trace and JSON export. No model calls, ERP connections, document parsing or production actions. This is a functional mock orchestration prototype, **not yet an agentic LLM implementation**.

## Mission
Build a lightweight, reusable, licence-conscious agentic demonstration environment. First design and then build a Vendor Debit workflow demonstration with mock ERP, simulated documents, rule validation, agent roles, human approval and auditable traces. Later consume Atlas execution-ready knowledge packages to certify compatibility with selected tool classes. **Atlas defines work; this external environment tests/executes simulated work.** Atlas does not evaluate live transactions, detect transactional exceptions, or determine live next actions.

## Verified baseline
As of 2026-11-19, **no Vendor Debit agentic prototype, runtime, integrations, test scenarios or validation have been built**. Prior discussions established the approach only. Any prior learning-studio HTML is not evidence of an agentic implementation and must be assessed separately if used.

## Delivery strategy
1. Ingram demo first: reuse Vendor Debit learning studio V3/V4 and the three agreed deliverables: (A) Process Understanding Model, (B) Execution-Ready Knowledge Model, (C) Site Validation Pack. The model is one logical Vendor Debit end-to-end spine; cross-reference APQC, SCOR DS and finance processes; APQC 9.0 is not the primary hierarchy.
2. Keep demo credible: synthetic data, explicit assumptions, human-in-the-loop, mocked interfaces, deterministic business rules, optional LLM reasoning, audit trail. No production enterprise integrations or real transactions.
3. Preserve extension points for Atlas without delaying Ingram: neutral process contract, versioned adapters, per-tool readiness evidence.
4. Atlas product development and Wave 3 universal database architecture remain in their own repository/workstream. No changes to Atlas main/live.

## Product boundaries
- Atlas: process/knowledge structure, activity decomposition, rules, controls, variations, dependencies, role definitions, execution-handoff specifications, and tool-compatibility certification.
- External execution demo: mock transaction context, agent orchestration, simulated decisions/exceptions/escalations, workflow state, HITL and traces.
- Do not mistake a mocked demonstration for production readiness.

## Candidate technology (not selected)
- Web app and API backend; deployment option Vercel.
- Model access via OpenRouter or an existing permitted open-model endpoint; credentials only in server-side environment variables. No API key in Git.
- Deterministic rule engine for business-critical checks; LLM for bounded interpretation/explanation.
- Mock ERP/data connectors; optional desktop automation specifications.
- Later: BPMN validation/open-source BPM, RPA desktop bots, digital-twin simulation. Evaluate free licences before committing.

## Workstreams
- **Vendor Debit**: site-validation questions, reference process, scenarios, mock data, agent roles, UI and demo runbook.
- **Shared runtime**: neutral contract, orchestration, adapter registry, audit/trace and tests.
- **Atlas compatibility (later)**: readiness levels, tool-specific profiles, evidence and mock handoff.

See PROJECT-NOTES.md, CHECKLIST.md, DECISIONS.md, ROADMAP.md and SITE-VALIDATION.md.


## Human-controlled mock posting and case-native email (feature PR #16)

The frozen MVP policy requires a human reviewer for every financial posting. Nonfinancial debit validation and preparation may remain automated. Actual ERP, AP, payment, and bank posting are **not** integrated.

Configure the following **server-side only** environment variables before activating the shared demo workflow:

- `DATABASE_URL`, `DEMO_OPERATOR_TOKEN`, optional `VD_WORKSPACE_ID`: existing protected PostgreSQL case ledger, with `db/001_unified_case_ledger.sql` applied.
- `VD_FINANCE_REVIEWER_TOKEN`: **new independent secret**, separate from the operator token. Required to authorize any mock ERP posting. Never set it equal to `DEMO_OPERATOR_TOKEN`; never place it in client bundles.
- `VD_FINANCE_REVIEWER_LABEL`: descriptive synthetic reviewer identity for audit, e.g. a configured demo role label. This is **not named-user SSO/RBAC**.
- `VD_EMAIL_REVIEWER_LABEL` and `VD_DEMO_FEEDBACK_ACTOR`: optional server-asserted labels for email review and AI quality feedback.
- Existing `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GMAIL_ALLOWED_MAILBOX`, `GMAIL_OAUTH_REDIRECT_URI`, `GMAIL_TOKEN_ENCRYPTION_KEY`, `GMAIL_OUTBOUND_ENABLED`: required for **real** Gmail draft send/receive. Google OAuth consent is still a required external setup step. Keep outbound disabled until testing and approval.

Lifecycle: save canonical synthetic case checkpoint → review posting packet (case/version/money/rule/evidence) → reviewer presents independent token and records rationale → ledger stores `MOCK_POSTING_AUTHORIZED` → explicit second user action → ledger stores idempotent `MOCK_POSTING_CONFIRMED`. The latter is **only** a simulated adapter confirmation; no external financial system is called. Changed case revision invalidates any prior authorization.

Email drafts, human approvals, final provider status, and indexed inbound messages are displayed in Case 360°. Without an authenticated ledger and configured Gmail mailbox, those controls show a non-operational/unavailable state rather than claiming email was sent.

**Security boundary:** The UI persona selector is for a synthetic multi-role demonstration only. Real named identity, production RBAC and 200-user concurrency certification must be delivered separately and are not established by test credentials or browser navigation.


### Governed V4 process reference

The complete structured work-definition library from the user-provided V4 HTML has now been extracted into `vendor-debit/knowledge/v4-process-reference.json`. It preserves **9 stages / 55 A5 work definitions / 36 rules / 24 exceptions**, variants, exceptions, workshop questions and original source relationships. The reference is **not executable, not an approved Ingram SOP, and not a replacement for the deterministic runtime**.

For privacy, `scripts/build.cjs` **does not publish** this JSON in the unauthenticated static folder. The authenticated read-only `GET /api/knowledge?view=v4` (header `x-demo-operator-token`) serves it to Case 360° → **Rules & SOP** when the shared demo ledger is connected. The UI provides stage browsing and searchable A5 decisions, rules, evidence, controls and provenance. VD-09 settlement and AP reconciliation are labeled **reference only**, excluded from execution in the MVP. Do not enable public static copies of the whole reference.
