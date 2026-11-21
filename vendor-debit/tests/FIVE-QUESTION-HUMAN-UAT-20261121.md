# Frozen UX UAT — independent human acceptance script

Applies to PRD §§27–28 and the approved four-role, two-tower Case 360 design. **This is a test procedure, not evidence that UAT was conducted.**

## Mandatory human-agent five-question gate

For an IMEI dispute routed from AI to the human processor, open the case in its actual assigned worklist. Start a stopwatch when the case workspace becomes visible. Without reading raw JSON, opening another application, trainer hints or a screenshot cheat sheet, the tester must answer in their own words:

1. **Why has this case come to me?**
2. **What did the AI agents already complete?**
3. **What evidence supports their conclusions?**
4. **Exactly what decision or action is required from me?**
5. **What happens after I take that action?**

**PASS only if all five answers are accurate and independently obtained in 30 seconds or less**, using accessible visible content. A single incorrect, omitted or unverifiable answer fails this case UAT. Automated DOM text checks cannot substitute for comprehension measurement.

Capture tester role (no names or sensitive credentials in public artifacts), anonymized test case ID, region/vendor scenario, device/viewport size, measured seconds, five independent answers, PASS/FAIL per question, screenshot of initial workspace and confusion notes. Repeat for new/active, evidence hold, previously completed, reopened and cross-tower dispute cases.

## Required end-to-end journeys

| Persona | Human action sequence | Observable result |
|---|---|---|
| Processor | My Work → Debit Operations → case evidence → AI handoff → choose corrective action | Case task, event journal, both workspaces and Case 360 reflect one canonical case |
| Dispute specialist | Vendor response → Dispute Resolution → IMEI evidence → draft/review message → send or hold | Linked inbound/outbound history; no send claimed before provider confirmation |
| Processor + finance reviewer | STP validation/preparation → examine packet, amount, duplicate and source controls → 5 explicit verification checks → independent finance authorization → confirm mock posting | No mock posting without server authorization; version mismatch invalidates approval, idempotent repeat, distinct authorized/confirmed states |
| Supervisor | Operations Pulse → open handoff → sample synthetic STP work → reassign or escalate incorrect agent result | Correct task owner and audit; no model/prompt editing authority |
| Manager | Performance and region comparison → inspect a case and see dispute iterations | KPIs sourced to actual synthetic snapshots; missing SLA/quality measurements explicitly labeled |
| Admin | Agent feedback root-cause → compare prompts/models → governed publish/rollback → inspect case audit | Model/config changes versioned; no financial posting authority |
| Cross-tower | Debit → dispute rejection → evidence correction → revalidation → same case Debit → Case 360 | No second case ID; preserved original and corrected values, evidence, decisions, mail and outputs |
| Shared-queue | Login with enforced demo role → view persisted tasks → search PO/message reference → open canonical Case 360 | Server denies unauthorized mutations, navigation reflects server-assigned demo role |
| Mobile/accessibility | Repeat critical read/act flow at 390px with keyboard and screen reader where available | No horizontal overflow, keyboard-focus visibility, properly named controls, accessible state/status announcements |

## Negative controls

- An unreviewed or stale debit cannot produce a mock posting confirmation.
- Finance token matching any operational role token is rejected.
- Role-selected UI can never bypass server permission checking.
- Duplicate posting request does not post twice.
- Agent suggestion never automatically sends email or applies a financial action.
- Email approval without provider send must remain `APPROVED`, not `SENT`.
- Failed Gmail connection or missing credentials leaves draft and audit intact.
- An evidence correction invalidates the prior revision-bound authorization.
- Old replay versions do not silently overwrite other workers' changes.
- Source-hypothesis/V4 reference never becomes an executable financial rule without separate validation.

## Acceptance boundaries

Automated CI confirms synthetic code paths, not the timed human question gate, real Gmail, live PostgreSQL schema/migrations, identity/SSO, 200-user concurrent production operation, real vendor rules or ERP/settlement. Keep each external gate OPEN until independent evidence exists.
