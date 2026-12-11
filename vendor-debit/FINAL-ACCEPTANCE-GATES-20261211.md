# Final operational acceptance — 11 December 2026

Owner approved the seven-gate recommendation. Freeze functional scope; correct failed gates only. Preserve existing six workbenches, ten scenario families, financial controls and simulated ERP boundary. Baseline preview commit 35319d9e6f2132d427c5c559d909b26b106d7365. Existing capability register remains authoritative for requirements.

| Gate | Required evidence | Initial disposition |
|---|---|---|
| G1 coverage | Map mandatory LC requirements to exact code/test receipts and current hosted revision; explain skips | Prior evidence available; revalidation open |
| G2 live | Authorized sender email/PDF, actual model output with provenance, targeted clarification, reply on same case | Gmail reauthorization and provider quota blocked |
| G3 autonomy | Intake triggers durable progression; agent handoffs and human submit resume automatically; no manual agent triggers; restart and duplicate delivery safe | Open |
| G4 integrity | Duplicate/cap, stale amendment, ERP retry, allocation, unauthorized posting, clearing and closure negative tests | Prior evidence available; revalidation open |
| G5 usability | Operator completes three journeys using business evidence, recommendation, decision and single submit; technical trace secondary | Open |
| G6 value | Instrument actual human decisions, agent completions, elapsed and waiting time; compare with explicitly labeled manual assumptions; no unsupported FTE savings | Open |
| G7 resilience | Hosted exact revision, controlled isolated reset, repeatable fixtures, integration health and visibly labeled prepared fallback; no real financial writes | Open |

## Rehearsal
1. Happy path: approved program, eligible sales, debit, credit, reconciliation, authorized simulated posting and closure.
2. Missing information: targeted clarification, same-case reply, automatic revalidation, legitimate human hold.
3. Financial exception: dispute, correction or contest, residual credit, exact allocation, authorized simulated posting and clearing.

For each gate record exact commit, environment, case IDs, expected/actual, timestamp, evidence locator, status and residual risk. Distinguish prepared fixture, injected integration, actual provider and actual operator observation. Never substitute a simulated pass for live acceptance. Preserve previous evidence and do not promote production until review. No real vendor or financial messages; live clarification only to the agreed authorized test sender. Owner walkthrough remains required.
