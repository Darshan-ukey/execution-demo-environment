# Implementation readiness and existing-work audit
10 December 2026. Reviewed main 9810cfa3fccf2159868044212903d85912f57cba and planning PR #27 head e0e2b997a2b3a3b9edf18b62273614f27d0d1905.

## Verdict
Start bounded implementation now. No architecture redesign or additional operations meeting is a prerequisite to stable schemas, mock system adapters, reference fixtures, stage form shell and agent orchestration.
Do a short runtime baseline/configuration smoke first. Tomorrow's operations input refines vendor rules/fixtures; it does not block common capabilities.
This audit and golden fixture are preparation, not implemented runtime features.

## Quantified status, with correct denominators
Historical 51-row register: 11 SYNTHETIC_PASS, 36 PARTIAL, 4 DEFERRED. Those are dated historical statuses with narrower requirements. They do not mean 11 accepted live features or 22% completion of the new scope.
Current 37-row lifecycle register: 6 REUSE, 20 EXTEND, 8 NEW, 3 DEFER. All new-scope engineering/acceptance boxes remain open. These row counts are not effort weights or completion percentages.
The public /api/workbench returned HTTP200 and seven older SYNTHETIC_DEMO_ONLY cases in this audit. Authenticated mailbox, database and real model execution were not tested. Documentation PR #27 remains open/unmerged; production main is still the November baseline.

## Reusable implemented foundations
- Existing case queue, source/decision workbench, stage rail, Case360, synthetic event twin and exception/human-task views.
- Gmail OAuth/session, ingestion/correlation and replay safeguards; approved outbox components.
- PostgreSQL case/message/task/event storage and synthetic snapshot/replay components.
- Exact minor-unit calculations for existing shortage/price-variance/return/IMEI cases, rule holds and mock financial gates.
- Vendor rejection/partial response, evidence correction, human decisions and AP-ready output.
- Agent persona/contract/provider routing, admin model/prompt configuration, model telemetry/fallback and test suites.
These remain subject to new-scope integration/UAT. Existing building blocks should not be recreated.

## Concrete engineering constraints
| Code | Current behaviour | Required adaptation |
|---|---|---|
| api/gmail-oauth.js REGISTER_COMMON_EXECUTION | Passes batch:null with vendor/type candidate | Real body extraction -> typed validated payload -> current shared execution path |
| api/agents.js parseResult/invokeSingle | JSON summary/findings/nextActions, not arbitrary business field output; read-only prompt | Add a versioned typed extraction/proposal contract and validators; do not use narrative advice as authoritative fields |
| api/agents.js public handler | Allows narrowly whitelisted synthetic context; does not accept arbitrary mail body | Server-side authenticated case-context retrieval and bounded body handling; preserve existing access/privacy checks |
| core/durable-agent-coordinator.js run | Requires vd_demo_replays and throws SYNTHETIC_REPLAY_REQUIRED; advisory only | Add durable orchestration for real demo-email cases; reused ledger/run keys; validated tool outputs and pause/resume |
| core/agent-workflow.js plan | Schedules optional intake/evidence/dispute/communication advice | Stage-driven task dispatch, completion dependencies and automatic progression |
| core/transaction-intake.js | Four older claim families; one document per type | Program/sale/claim/credit entity contracts and multi-line data, preserving old adapters |
| core/debit-triggers.js/domain-rules.js | Four older deterministic triggers, six synthetic rules | Promotional modes/basis/amendment/eligibility/grouping; explicitly seeded rules |
| core/workflow-runtime.js | apExcluded:true; acceptance goes to mock AP handover | Separate actual demo CN receipt/allocation, posting/reclass/clearing acknowledgements and financial closure |
| Gmail workstep/finance policy | Processor route cannot invoke common engine's finance approval | Reachable assisted finance task and explicit touchless simulated-action policy; no accidental bypass |
| Gmail outbox | Human-approval-gated send; real outbound status unknown | Scoped automatic clarification authority to designated test contacts, deduplicated outbox and response resume |
| Gmail attachments | xlsx/csv supported, PDF unsupported | Lightweight source evidence viewer if needed; PDF parsing/hash authorization is not a critical-path requirement |
| Existing in-memory ledger | Explicitly memory-only | Keep persistent PostgreSQL authority for deployed case histories and restart/resume |

## Preparation delivered now
1. Capability/register/scenario/plan audit and priorities in PR #27.
2. This evidence-based readiness note and integration constraints.
3. Machine-readable golden fixture DEMO-GOLDEN-LC-S01.json: complete fictional program/sale/claim/credit sequence, email bodies, exact expected values, routing, assisted/touchless expectations and negative tests.
4. Shared acceptance principles: same engine for both modes; independent fixture/reference data; field-level confidence/check split; no invented closure; model failure not mislabeled success.
The golden fixture is a specification/test oracle, not a runtime bypass, generated provider result or sent email.

## Short prerequisite checklist, then coding
- [ ] Create implementation branch from reviewed baseline, carrying current planning docs; do not let stale root notes override PRD §31.
- [ ] Run existing build/native/rehearsal checks; inspect known baseline failures before changes. Browser checks at first integrated UI increment.
- [ ] Read configuration names/presence securely (never print secrets); verify isolated PostgreSQL schema/access.
- [ ] Verify authenticated Gmail session and a successful bounded provider call with recorded model/prompt/output.
- [ ] Confirm outbound availability and designated test contacts before live clarification UAT; use unsent queued messages until authorized test routing exists.
- [ ] Define additive migration and repository adapter contracts for program/line, sale/invoice, claim/line, credit/allocation, task, run policy and mock acknowledgement.
- [ ] Pin scenario-specific field schema and exact formula/currency/rounding rules, based on provisional fixtures; ambiguous real rules remain demo assumptions.
- [ ] Confirm existing human task APIs expose required finance action and persisted actor/revision checks.
- [ ] Establish isolated run IDs/reset procedure; never erase unrelated mailbox/ledger history.
These are engineering checks we can perform, not new permission requests or a reason to delay all development.

## First implementation slice
Persisted Gmail source -> authorized contact check -> typed AI field extraction -> per-field validations -> FO delta program -> simulated ERP acknowledgement -> independent sale75 -> deterministic claim750 -> touchless demo-policy or assisted finance step -> DN -> credit750 -> simulated AP/clearing -> closed.
Include minimum stage routing and history from the first slice. Then add clarification wait/reply/resume and the remaining nine scenarios.
Do not begin with a new generic workflow builder or wholesale UI redesign.

## Decisions already settled
- All ten applicable case lifecycles are P0. Real AI preparation is P0, not an optional post-demo layer.
- One email channel; numerical data in body; source evidence shown beside stage-specific form.
- Authorized source/contact/scope is the control; PDF receipt is not authorization.
- Review/NA/missing/failed/valid statuses are distinct. Humans correct only what requires attention.
- Explicit assisted/touchless mode policy controls simulated actions; existing real financial boundaries remain.
- Basic automatic stage/exception routing P0; richer supervisor/agent management P1.
- Org ownership does not constrain lifecycle coverage; queues remain useful to explain progression.
- Scenario details provisional for 11 Dec; no need to wait to implement common contracts.

## Residual risks
Three days is tight because agent-to-tool orchestration and FO/reconciliation models are new. Complete one real vertical journey first; green old synthetic tests do not establish this scope. Real mailbox/provider configuration may need a user session if unavailable, but fixtures, schemas, deterministic tools and UI work can continue independently.
