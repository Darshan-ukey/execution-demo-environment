# Execution Lab — command/runtime MVP refresh, 2026-11-20

## Scope and reference discipline
Current source of truth: the checked-in Ingram vendor-debit canonical workflow, agent persona contract, case event records, and backend API. Malkom Command/Runtime exact screen assets were not found in the accessible repo/Drive/project sources during this work. This iteration therefore **does not claim to reproduce or implement the Malkom interface or production runtime**.

Independent design references:
- Camunda Operate: process-instance monitoring, incidents, variables and operator triage, https://docs.camunda.io/docs/components/operate/userguide/basic-operate-navigation/
- Temporal Web: persisted execution-event history and workflow inspection, https://docs.temporal.io/evaluate/understanding-temporal
- LangGraph interrupts: a human-in-the-loop decision should stop the workflow and explicitly resume, https://docs.langchain.com/oss/python/langgraph/interrupts

## Implemented UI surfaces
1. **Operations command center** — APAC/EMEA synthetic case counts, true-case event totals, recorded supervisor approvals needing decisions, case owners, exception distribution, open exposure and AP handovers. Click into workbench. Every metric is derived from the seven executed scenarios + any imported case, not mock KPI timings.
2. **Operations workbench** — existing search/filter, region queue, end-to-end six-stage case rail, vendor-response simulation, controlled source correction and supervisor approval; add JSON + Excel upload + downloadable workbook template.
3. **Case 360 / Agent analysis** — a named specialist is explicitly selected and requested. Read-only proposal, findings, next actions, provider/fallback mode and no applied actions appear alongside source and execution audit. Custom uploads are not sent to external models.
4. **Process twin** — existing event replay and before/after inspector remain canonical. Agent proposals are deliberately not shown as workflow events because they do not change the canonical state; no fabricated agent execution trace.
5. **Agent directory** — expanded from four to nine *defined*, bounded specialists: intake, evidence/IMEI, dispute, vendor communication, case orchestration, policy/variance, debit exposure, HITL briefing, and operations intelligence.

## Governance
- Deterministic runtime alone computes claim eligibility, rules, control gates, balances and mock handover.
- Human supervisor must approve or reject policy/HITL exceptions. Model outputs never approve or reject.
- Providers optional; with AI_DISABLED, UI shows deterministic fallback and no fake AI proposals.
- No Gmail intake, mailbox access, password handling, shared database, live Malkom adapter, real vendor sending or AP posting.
- Source documents are synthetic; not representative of validated Ingram policy.
- Server-side Excel parser accepts a single case per workbook with explicit Case / Documents sheets; formulas and unrecognized documents rejected.
- Native, headless and Chromium acceptance are release gates; production merge and deployment only after green.

## Deferred
Gmail OAuth and agent-based mailbox intake; cross-user persistence and concurrency; real Ingram trade source data; Malkom reference-specific screen alignment until the exact UI source can be inspected; multiagent automated routing that would require durable agent run/trace storage.
