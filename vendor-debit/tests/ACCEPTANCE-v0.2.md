# Vendor Debit v0.2 — Acceptance Test Plan
**Status: NOT EXECUTED in a browser.** These are reproducible manual checks, not passing test evidence.

Open `vendor-debit/demo/index.html` in a modern browser, with network disconnected.

| ID | Action | Expected |
|---|---|---|
| T01 | Select VD-1001, Run | Complete; mock handoff prepared; no HITL |
| T02 | Select VD-1002, Run | Identifier mismatch; pauses for human approval |
| T03 | On VD-1002, Reject | Rejected; no handoff |
| T04 | Reset VD-1002, Run, Approve | Completes mock handoff; approval in trace |
| T05 | Select VD-1003, Run | Threshold escalation to HITL |
| T06 | Change EMEA threshold to 15000, reset and run VD-1003 | Completes without threshold escalation |
| T07 | Change VD-1001 identifier evidence to Mismatch, Run | HITL escalation |
| T08 | Export trace JSON | Contains case, policy, findings, outcome, timestamped events |
| T09 | Refresh page | Demo resets to reference sample cases; no persistence claim |
| T10 | Check browser network tab | No requests to LLM or ERP |
| T11 | Set threshold to negative number | Validation rejects input |
| T12 | Verify all UI policy text | Explicitly labeled synthetic/reference |

## Known limitations
No actual LLM, document extraction, persistent case storage, vendor-specific contract engine, ERP integration, role-based access or multi-user support. Human approval is simulated; production permissions and controls are not enforced. Reference rules require Ingram confirmation.

## Sign-off
Tester: PENDING
Browser/version: PENDING
Date: PENDING
Failures/evidence: PENDING
