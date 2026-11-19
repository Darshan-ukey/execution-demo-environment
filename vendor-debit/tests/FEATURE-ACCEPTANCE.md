# Feature acceptance matrix — maintained alongside implementation
A feature is DONE only after code is committed, automated tests pass, browser test passes (where applicable), and evidence is linked. **Implementation is not equivalent to acceptance.**

| ID | Feature | Test scenarios / failure modes | Build | Automated | Browser | Status |
|---|---|---|---|---|---|---|
| F01 | Case intake/queue | Select each of 3 cases; reset isolation; invalid data | v0.1 | Pending | Pending | BUILT / QA OPEN |
| F02 | Deterministic debit rules | shortage; no variance; negative variance; threshold boundary; identifier mismatch; invalid amounts | v0.2/API | Defined | Pending execution | Pending | BUILT / QA OPEN |
| F03 | HITL | approve, reject, no bypass, reset after decision, trace | v0.1 | Pending | Pending | BUILT / QA OPEN |
| F04 | Trace/export | event order, JSON valid, control findings, no credentials, no real posting | v0.2 | Pending | Pending | BUILT / QA OPEN |
| F05 | LLM investigation | valid JSON, malformed JSON, provider error, timeout, key absent, hallucinated approval, prompt injection, large payload | API v0.3 | Defined | Pending execution | Pending | BUILT / QA OPEN |
| F06 | API security | no browser key, POST only, bad region, bad threshold, oversized request, CORS, rate limiting | API v0.3 | Partial | Pending | Pending | INCOMPLETE |
| F07 | UI agent integration | success/fallback; user-visible provenance; no control bypass | v0.3 | Pending execution | Pending | BUILT / QA OPEN |
| F08 | Mock document handling | missing invoice, duplicate, mismatched receipt, malformed fields | Pending | Pending | Pending | NOT STARTED |
| F09 | Region/vendor rule management | boundary values, rule version, missing configuration, tenant separation | Partial | Pending | Pending | INCOMPLETE |
| F10 | Demo readiness | 3 end-to-end runs, no network fallback, restart, site assumptions clearly marked | Partial | Pending | Pending | INCOMPLETE |
| F11 | Atlas neutral contract | version, missing fields, adapter mapping, negative test, evidence | Future | Future | Future | DEFERRED |

## Additional scenarios introduced with v0.4
- F02-T13: Quantity variance exactly equals threshold: no threshold escalation.
- F02-T14: Quantity variance exceeds threshold by the smallest supported amount: human review.
- F02-T15: Negative variance and zero variance: hard stop, no draft.
- F03-T16: Approval before review: rejected.
- F03-T17: Rejection followed by draft: rejected.
- F03-T18: Duplicate draft event: rejected.
- F04-T19: Audit events append in sequence without mutating previous record.
- F08-T20: Missing PO, invoice or goods receipt: hold and request evidence.
- F08-T21: Malformed evidence type: validation error.
- F09-T22: Invoice quantity above ordered quantity: flag for human review.
- F10-T23: Draft output explicitly NOT_POSTED and AP consumer marked; no ERP write.
- F10-T24: Run full automated suite via GitHub Actions, record run URL and commit SHA.
All tests are specified; do not mark PASS until the corresponding run has been inspected.

## v0.4 architecture note
`vendor-debit/core/case-engine.js` is a standalone reusable deterministic module, currently **not yet wired to the HTML UI**. Its automated tests are defined in `vendor-debit/tests/case-engine.test.js`. This separation is intentional until UI integration and regression QA.

## v0.6 additional acceptance cases
- F09-T25: Change APAC threshold; reload; value persists for APAC only.
- F09-T26: Change EMEA threshold; reload; value persists for EMEA only.
- F08-T27: Mark invoice missing; reload; missing state persists; case must HOLD.
- F08-T28: Restore reference defaults; original synthetic evidence and thresholds return.
- F02-T29: IMEI mismatch with zero quantified debit: HOLD, not draft, even if reviewer would approve.
- F02-T30: IMEI mismatch with quantified debit: human review required.
- F10-T31: Browser storage disabled: workflow remains usable without persistence.
- F10-T32: Malformed local storage: ignored safely, reference defaults used.
**Execution and sign-off remain pending.**

## v0.7 acceptance cases — pending execution
- F01-T33: Complete VD-1001, reload page, state remains DRAFTED and cannot be drafted again.
- F03-T34: Pause a quantified mismatch for review, reload, approve, draft; no duplicate approval.
- F03-T35: Reject pending case, reload, reject state remains terminal until explicit reset.
- F08-T36: Edit invoice evidence reference; reload and verify value in exported packet.
- F04-T37: Export AP packet before draft: blocked.
- F04-T38: Export AP packet after draft: valid JSON with NOT_POSTED and downstream AP consumer.
- F01-T39: Reset a drafted case, reload, verify state is NEW.
- F01-T40: Select another case; original case state remains independent.
- F01-T41: Tamper with local storage record; verify safe handling and no unauthorized draft.
- F08-T42: Enter malformed evidence reference or unsupported type; reject without state corruption.
**Caution:** Browser-local persistence is not a secure audit ledger, shared database, or production case-management system.

## Release gate
- **Code gate:** repository commit and source review
- **Logic gate:** automated unit tests and negative tests executed and passing
- **UX gate:** browser acceptance on target demo laptop
- **Safety gate:** no live posting; credentials server-only; explicit HITL
- **Evidence gate:** test results with run date, version, failures and residual risks
- **Business gate:** reference assumptions distinguished from Ingram-confirmed facts

No feature may be marked VERIFIED solely because its implementation file exists.
