# Vendor debit specialist workflow — 10 December 2026

## Implemented

A durable orchestrator now sits above the existing lifecycle store and model-governance service. The existing financial workflow remains the authority for calculations, human decisions and simulated postings.

| Step | Specialist configuration | Handoff / stop condition |
|---|---|---|
| Indexed email extraction | intake | Typed field values, exact quotes and independent field checks; unauthorized sources blocked |
| Missing or uncertain information | communication | Unsent request proposal; waiting for source or human confidence review |
| Program validation | policy_analysis | Program terms and recorded control findings |
| Claim preparation | debit_preparation | Deterministic amount, eligibility, duplicates and readiness proposal |
| Collection review | vendor_response | Recorded response and recovery evidence; no invented receipt |
| Reconciliation | exposure_analysis | Credit allocation, remaining balance and AP dependency |
| Closure quality | quality_control | Final conformance proposal before separate closure |

`LIFECYCLE_AGENT_NEXT` executes one bounded task at a time. The authenticated caller supplies case ID and expected revision; the server selects the specialist. Completed tasks are reused for unchanged inputs. At the next request after stage specialists complete, Touchless cases may advance through the existing DEMO-AUTO-001 simulated action policy. Assisted cases retain their human decision. Missing credit, source reply, AP acknowledgement or financial adjustment cannot be invented by the model.

Task traces contain task ID, predecessor task ID, input revision and digest, source data and validated extraction, rule/contract versions, previous specialist proposals, output JSON, provider/model/run ID, attempt and timestamps. State is persisted in the existing workspace-isolated PostgreSQL snapshot, with start/finish events. A source or human-control change during inference makes the result STALE, not executable.

Provider failure and malformed output are FAILED, never successful synthetic fallbacks. Explicit retry is required, with three attempts per unchanged step input. Concurrent calls cannot invoke a second worker. Interrupted read-only tasks can be retried after two minutes; their previous attempt remains recorded as interrupted. Provider calls stay outside database transactions. Outbound delivery retains the existing idempotent outbox and separate configuration.

The case's Agent work tab displays tasks and expandable JSON handoffs, and offers Run next agent / Retry failed agent. Agent Administration retains the existing per-persona model, fallback and prompt registry; a new Apply to all drafts action sets a shared provider/model without publishing automatically. Different OpenRouter models can share one server-side key; direct Gemini uses its own server-side key. Typed intake now reads the governed intake primary model when database configuration is available. Its extraction prompt remains a fixed typed contract and it does not silently change models on failure.

## Boundaries and remaining work

- Fixed lifecycle workflow with per-step model configuration; a drag-and-drop workflow designer is deferred.
- Request-driven execution, not a continuously running background scheduler. Run next agent advances the durable sequence; email sync still initiates the existing typed extraction route.
- Specialist results are bounded proposals. Structured field extraction is typed; downstream narrative findings are not new independently verified source facts.
- Communication produces a proposal. The existing separately prepared, scoped clarification and outbox controls govern actual sending.
- No successful live provider inference or actual clarification send has been verified. Earlier provider probe failed. No keys or mailbox settings changed in this implementation.
- ERP, debit delivery and AP posting remain simulated demo adapters.
- Ten scenario definitions remain provisional pending operations validation.

## Validation

Native suite: 377 tests, 375 pass, 2 skips, zero failures (Node 24 locally). Includes embedded PostgreSQL restart, task failure/retry, concurrent-call exclusion, stale proposal rejection and human-control protection; authenticated API permission/AI-disabled guards; all existing lifecycle and legacy tests. Build validates syntax and standalone packaging. Browser receipts recorded separately after final build.

Final browser checks: all 30 offline lifecycle closures/reload/supervisor/mobile layouts passed; connected authenticated API + isolated PostgreSQL + finance-controlled lifecycle/reconnect passed. Both reported zero page errors. Shared-model draft setup was also added to the existing administrator browser rehearsal.
