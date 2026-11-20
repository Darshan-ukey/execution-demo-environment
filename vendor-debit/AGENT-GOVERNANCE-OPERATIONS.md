# Agent Model and Prompt Governance — Operator Guide (MVP)

This guide applies to the generic **Vendor Debit Agentic Execution Platform**. It is not an assertion of production-grade identity management, live customer data compliance or an Ingram-validated operating policy.

## Access and boundaries
- Admin page: `https://agenticexeclab.vercel.app/admin/models.html`
- Admin authorization: Production `MODEL_ADMIN_TOKEN` (dedicated credential in Vercel). Never place this token, the OpenRouter key or Gmail tokens in GitHub, case records or chat messages.
- Production model configuration uses the `vd_agent_config` and `vd_agent_config_history` tables. Changes are scoped by `VD_WORKSPACE_ID`, atomically revision-checked and accompanied by an actor/reason.
- Thirteen configured advisory agents: Intake, Evidence/IMEI, Debit Preparation, Vendor Response Interpretation, Dispute Investigation, Resolution/Escalation, Case Management, Policy Analysis, Exposure Analysis, HITL Briefing, Quality/Control Monitoring, Operations Intelligence, and Correspondence. All roles are bounded proposal-only agents; independent live-model execution is not claimed.
- Models may **suggest** findings and next actions; they cannot approve claims, post debit entries, send vendor messages or financially settle AP. Deterministic controls and explicitly authorized humans own workflow transitions.
- The existing operations UI structure is retained. Pre-deployment usability fixes add AP Outputs, discoverable administration, mobile workspace selection, a human-readable Process Twin inspector and an opt-in synthetic PostgreSQL checkpoint. No wholesale layout redesign or named-user portal is claimed.

## Governed correction cycle
1. **Inspect** the Quality and Correction Queue and recent run records. Select the agent and compare model/prompt revisions. A model HTTP success is not an accurate-decision score.
2. **Diagnose** groundedness failures, safety/policy failures, unsupported proposed actions, high deterministic fallback frequency, latency, and reviewer usefulness ratings. Review only internally authorized synthetic test outputs.
3. **Change** the primary/fallback model and/or bounded operational prompt guidance. The core system-level financial and safety instructions remain immutable. Any changed prompt must carry a **new prompt version**; unversioned edits are rejected.
4. **Test unsaved draft** with the synthetic QA fixture before publishing. This exercises only the candidate model/prompt; it never changes the published configuration or business journal.
5. **Review and rate** candidate or published synthetic results against source evidence, factuality, policy safety and usefulness. Quality ratings use 1–5 and require reviewer identity and rationale. Do not rate a run without reviewing its output or ground truth.
6. **Publish** with a named actor and change reason, if it is safe. Server-side revision compare-and-swap prevents a stale administrator from overwriting another administrator's change.
7. **Monitor** behavior by model/prompt revision. If results worsen, **restore a prior revision**. Rollback publishes a NEW audit revision and preserves previous records.

## Current review thresholds
| Signal | Action |
|---|---|
| Any human-confirmed policy/safety failure | Flag `NEEDS_REVIEW` |
| Two or more evidence-grounding failures | Flag `NEEDS_REVIEW` |
| Human mean quality score below 3.5 across at least three rated runs | Flag `NEEDS_REVIEW` |
| At least five calls and fallback rate ≥30% | Flag `NEEDS_REVIEW` |
| Fewer than three reviewed runs and no safety signal | `INSUFFICIENT_RATED_EVIDENCE`, not a pass |
| Sufficient evidence with no flag | `MONITOR`; does not mean business-rule accuracy proven |

Telemetry records agent ID, provider/model, config and prompt versions, latency, usage counts when provided, outcome category, SHA-256 input digest, and for **trusted synthetic QA only**, a bounded output for reviewer inspection. The application does not store provider API secrets or raw live source emails in model telemetry.

## Verification and remaining acceptance
- Source validation: `npm test`, `npm run build`, `npm run rehearse`, administered through GitHub Actions.
- Database: Neon migrations 001–007, restricted role checks, isolated config and scored-run readback; a real two-writer revision race produced exactly one winner.
- Operational failures must continue to HITL; never automatically send vendor correspondence or fabricate settlement.
- **Not yet accepted:** named-user RBAC, end-to-end browser-to-authenticated API execution with the latest deployment, billable real OpenRouter inference readback, approved data residency, real mailbox OAuth and email intake, production ERP/AP integrations, concurrency/load at 200 users, and owner UAT.
- Production GitHub code and Vercel deployed SHA are different until a READY release is verified. Do not treat the latest green CI as production availability.

Source-of-truth evidence: `vendor-debit/tests/PRD-COMPLETION-REGISTER-20261120.md`.
