# Execution Lab — process-first Vendor Debit operations workspace
Date: 2026-11-19. Scope: demonstration experience for a managed-service-provider operator using the existing synthetic canonical engine. Not the Atlas knowledge platform; Atlas-produced process definitions remain a future adapter.

## 1. Research-informed UX principles (external patterns; not Ingram-validated policy)
- **ServiceNow CSM Playbooks** document stage-by-stage, contextual activities in a unified agent workspace rather than making an agent assemble progress across dashboards. Sources: https://www.servicenow.com/docs/r/customer-service-management/setting-up-csm-playbooks.html and https://www.servicenow.com/docs/r/customer-service-management/csm-playbook-layout.html
- **Pega Case Lifecycle** separates normal stages from alternate exception/rejection stages and permits reentry after correction. Source: https://docs.pega.com/bundle/platform-241/page/platform/case-management/stages-case-life-cycle.html and https://academy.pega.com/topic/case-lifecycle-design/v7
- **Supplier-side debit note** guidance (as opposed to customer-side AR deductions) ties vendor claims to PO, receipt, invoice, return movement, acknowledgement and inspection evidence. A rejected supplier return remains on dispute hold until supported resolution. Source: https://docs.monakerp.com/docs/en/monak/SOPs/SOP-22_Purchase_Return_and_Debit_Note
- **Customer-side deduction management** references corroborate the value of matched evidence, reason codes, clear ownership and tracking outcomes; they are an analogous pattern, **not** evidence of Ingram's actual vendor debit policy. Example: https://www.iabllc.com/the-deduction-research-process/

### Application decisions derived from these patterns
1. One primary **case queue** grouped/filterable by region and exceptions, with case ID, supplier, exposure, owner and current state.
2. One **six-step flow**: source intake → rule/evidence validation → mock debit issue → vendor response → optional resolution branch → AP-ready handover.
3. **HITL only on escalation:** deterministic invoice/PO/receipt checking and issuance auto-progress. Source hold creates a correction task but not automatic approval. IMEI mismatch, synthetic threshold and repeat rejection create a supervisor task. An ordinary vendor rejection creates a specialist investigation work item, not a default signoff.
4. **Contextual one-step actions**, not a dashboard of every possible transaction operation.
5. The **case twin** replays append-only events with before/after state, actor, source IDs and revision; the process twin aggregates actual recorded event counts. Do not invent execution times, delays, model autonomy or settlement.
6. Keep **agent assistance conditional** on observed state. Four specialist personas are sourced from the backend manifest, with external LLM calls optional. An agent proposal can never issue a debit, accept a vendor dispute, send an email or hand over money.
7. **Productivity lab** consumes the canonical deterministic weighted projection, explicitly labels APAC/EMEA volume/AHT assumptions as synthetic, and distinguishes 52% productivity uplift from ~34.2% hours reduction.

## 2. Application architecture
- New public entry point: vendor-debit/demo/workbench.html + workbench.css + workbench.js, referenced by the root rewrite in vercel.json. All new assets are first-party and do not load external scripts or fonts.
- The previous integrated UI remains at vendor-debit/demo/mvp1-integrated.html for regression and historical reference.
- New stateless server function: api/workbench.js (GET catalog, POST command replay, POST forecast).
- **Source of business truth:** core/workflow-runtime.js, core/demo-orchestrator.js, core/shared-case-events.js, core/domain-rules.js, core/weighted-productivity.js, core/agent-workflow.js. No duplicate monetary state machine in browser.
- For each command, the server rebuilds the case from a trusted synthetic fixture or a bounded imported structured JSON source, replays the bounded command history, and returns a projection. The browser holds the command sequence only for the active session. Reload resets the scenario by design. This is explicitly **not persisted case management, named-user authorization, tamperproof case custody or 200-user load readiness**.
- Vendor response references are entered as illustrative simulated external evidence. No vendor/API messages are transmitted.
- GET catalog returns seven test scenarios, model persona metadata and true current synthetic execution state. The UI never treats historical events as dynamic animation.
- Browser JSON import accepts only structured synthetic JSON records up to 30KB. No PDF/OCR parser, no actual attachment persistence or real source ingestion. Custom records are **not sent to external LLMs** by the UI.
- POST forecast uses core/weighted-productivity.js rather than duplicating finance/productivity formulas in UI.

## 3. Product states and visible controls
| Current execution state | Primary operator presentation | Permitted synthetic control |
|---|---|---|
| AWAIT_VENDOR | Routine auto-processing complete; external vendor response pending | Record accept, reject, partial (mock response reference) |
| SOURCE_OR_RULE_HOLD | Source or policy verification failed | Correct supported synthetic source; revalidate |
| ESCALATED_HITL | Explicit control needs supervisor | Approve/reject with rationale, using visible synthetic supervisor persona |
| DISPUTE_INVESTIGATION | Vendor rejected, case remains open | Specialist evidence correction/resubmission, optional AI investigation |
| ESCALATION_APPROVED_REQUIRES_RESOLUTION | Repeat rejection approved for investigation, not settled | Supported correction and revalidation |
| AP_HANDED_OVER | Vendor accepted and AP-ready output created | Export evidence/money packet as mock JSON |
| AP_PARTIAL_HANDOVER_OPEN_BALANCE | Accepted portion handed over; residual remains open | Export partial AP package, no false financial closure |

## 4. QA plan
- Native API tests: seven cases, documented source refs, routine path without review, IMEI review, vendor rejection and correction, partial acceptance, rule holds, simulated reassignment, invalid command rejection, owner/amount/event invariants, forecast.
- Chromium test: root UI rendering, S1 no-HITL acceptance, S2 supervisor→reject→correct→review→resubmit→accept, S3 partial, S4/S5 source hold, case twin real replay, productivity scenario, four agent names, structured JSON import and XSS-like content safety.
- Existing 8 Chromium S1–S5 + Admin/AI/Cockpit/Twin/Evidence journeys remain mandatory.
- Deployment: only mark UI ready when PR native/browser QA and production-alias Vercel build/readback pass. Real OpenRouter, Redis admin persistence and site-specific Ingram rule validation are separate gates.
