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

## Release gate
- **Code gate:** repository commit and source review
- **Logic gate:** automated unit tests and negative tests executed and passing
- **UX gate:** browser acceptance on target demo laptop
- **Safety gate:** no live posting; credentials server-only; explicit HITL
- **Evidence gate:** test results with run date, version, failures and residual risks
- **Business gate:** reference assumptions distinguished from Ingram-confirmed facts

No feature may be marked VERIFIED solely because its implementation file exists.
