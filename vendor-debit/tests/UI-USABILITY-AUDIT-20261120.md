# Vendor Debit Agentic Execution Platform — Pre-deployment usability audit
**Audit date:** 20 November 2026  
**Build under review:** GitHub source in `main` (not current production deployment)  
**Visual evidence:** [GitHub Actions 44773716365 — Chromium screenshots and 15 interaction journeys](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44773716365); screenshots saved in workflow artifact `vendor-debit-browser-evidence`, with filenames below. Additional regression evidence in subsequent CI runs.

## Product-brief alignment
The intended audience is an outsourced Vendor Debit team and regional supervisors managing APAC/EMEA case processing and disputes. The product should support case-level work, specialist agent orchestration, human approval, handoffs, durable case audit, process-twin visibility and AP-output handover **without representing external posting or settlement**.

**Verdict:** A useful source-faithful operations demo, materially improved in visual hierarchy and inspection after this audit, **but not yet a production multi-user, persistent, Malkom-class execution command center**. The source process remains a deterministic synthetic workbench. Persistence is opt-in through a separate restricted shared case ledger, while Communications and Agent Execution retain separate page shells.

## Screenshot-backed steps, findings and remediation
| Step | Screen and captured screenshot | Flow health | Findings and correction |
|---|---|---|---|
| 1 | Operations queue / selected S1: `workbench-operations-before.png` | **GOOD** | Four portfolio KPIs, country/vendor, stage, owner and exposure are clear. Old label “My work queue” implied named-user assignment even though it is demo; corrected to “Case work queue”. |
| 2 | Command Center: `workbench-command-center.png` | **GOOD / LIMITED** | Process spine, region cards, exception queue and 13 configured specialist roles support supervisor orientation. Event-derived **synthetic** counts are not actual multi-user operational throughput or live productivity. |
| 3 | Case Agent Analysis: `workbench-agent-console.png` | **PARTIAL** | Explicit agent selection, proposed findings and no financial side effects are comprehensible. Unconnected clients previously called a protected API and failed; now locally show an explicit no-action fallback and guide the operator to connect the shared demo ledger first. Connected synthetic requests authenticate to the model endpoint. |
| 4 | IMEI dispute / human approval: `workbench-s2-dispute-and-twin.png` | **GOOD** | Supervisor override, evidence correction, revalidation and resubmission have visible steps and event records. The supervisor selector is a **simulated persona**, not real identity/RBAC. |
| 5 | Global process twin: `workbench-process-twin.png` | **IMPROVED** | Event sequence is tied to actual synthetic steps, with actor and source refs. Technical JSON crowded the supervisor view. Replaced default inspector with before/after status deltas, audit actor/revision/evidence chips, and collapsible JSON, verified in Chromium. |
| 6 | AP handover outputs: `workbench-output-register.png` | **GOOD / SIMULATED** | Added a discoverable register of accepted/partially accepted cases with case drilldown, amount, prepared-not-posted label and downloadable synthetic AP JSON. Does not claim actual AP posting or reconciliation. |
| 7 | Mobile navigation: `workbench-responsive-mobile.png` | **IMPROVED** | At 390px old nav showed opaque, tiny, icon-only shortcuts. Replaced with labeled “Workspace” dropdown, preserving screen width and allowing direct jump to twin. Chromium verified no horizontal overflow. |
| 8 | Model and Prompt Administration: `admin-models.png` | **GOOD / DENSE** | Versioned model/prompt, draft test, outcome review and rollback are available. Thirteen-agent table became tall and difficult to scan; added agent search/filter, readable names and horizontal table scrolling. Dedicated admin secret is server-side; a shared token is not named-user RBAC. |
| 9 | Communications and Agent Execution: `browser-communication-and-handoff.cjs` Chromium journeys | **PARTIAL** | Both surfaces use different lightweight navigation shells. Added cross-links to Operations, Communications, Agent Execution and Admin. Full common shell and one persistent case 360 are **not yet delivered**. |

## Highest-priority remaining usability and capability gaps
1. **Identity and shared source-of-truth convergence:** Real named users, groups, review authority and connected worklist are absent. The main case workspace still starts with seeded synthetic scenarios; the shared ledger requires an explicit operator credential and opt-in checkpoint. A true 200-user pilot must restore/claim tasks and cases without a shared bearer token.
2. **Physical event-backed Command Center and Twin:** The UI process twin derives from the synthetic workbench journal; the PostgreSQL case journal and agent/human tasks are inspectable in APIs but not fully fed back into the cockpit as its only state source. Do not label synthetic dashboard events “live production”.
3. **Case-to-case / agent-to-agent automatic execution:** Source contracts exist for thirteen personas, but their end-to-end autonomous scheduling, retries, observation and business-value metrics are not yet demonstrated through one persistent UI workflow.
4. **External intake and vendor correspondence:** Gmail authorization, mailbox ingest/readback, OAuth consent, actual human-reviewed outbound sending and production security review are outstanding.
5. **SLA and accessibility:** Assigned-user urgency, SLA breach and queue aging need production timestamps and named-user context. Secondary type and color contrast were improved but only screenshot/manual visual checks were performed, not a WCAG certification or full keyboard/screen-reader audit.

## Tested scope and evidence
- Prior current-run [CI 44773716365](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44773716365): 280/280 Node tests PASS, **15 Playwright Chromium workbench scenarios PASS**, including authenticated synthetic checkpoint mock save-reset-restore; browser evidence uploaded.
- Restricted-role Neon source readback: `qa_output_20261120` base case `OPEN` projects `AP_HANDOVER` from persisted synthetic replay snapshot; financial posting remains `NOT_POSTED`.
- Additional changes are tested in subsequent GitHub CI, but **no production deployment was made or requested in this audit**. Their live URL cannot be assumed to include the revised UI.
- These are synthetic/isolated tests. No 200-user load, real OpenRouter message receipt, real Gmail traffic, actual debit/ERP/AP posting or owner sign-off was performed.

**Recommendation:** Retain the current clean, process-first information architecture. Avoid a visual rebuild. Complete the unified case state and identity/authorization spine first; then adjust layout only where supervised real use reveals friction.
