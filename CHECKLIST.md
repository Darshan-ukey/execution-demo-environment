## Build checkpoint — v0.8 (committed; CI result not yet verified)
- [x] Implement replay verification for browser-persisted workflow state
- [x] Reject forged DRAFTED, approved, altered amount and invalid sequence states
- [x] Verify restored case evidence and identifier state match current saved inputs
- [x] Add six integrity regression tests
- [x] Compile inline browser JavaScript with syntax checker during development
- [ ] Obtain passing GitHub Actions run for latest commit and record run URL
- [ ] Run interactive browser tests including reload, forged storage, HITL and AP packet
- [ ] Replace local storage with authenticated multi-user backend before real deployment

## CI failure investigation — 2026-11-19
- [x] Read failed GitHub Actions run 44505121805 and job logs
- [x] Root cause: 1/23 tests failed in old commit 2eb10d8 because zero-value identifier mismatch expected HUMAN_REVIEW, while corrected control returned HOLD
- [x] Verify current test source has updated expectation and separate quantified-mismatch HUMAN_REVIEW test (commit a60dcd5)
- [x] Add browser JavaScript syntax compilation to CI and update Node runtime to 22
- [ ] Inspect new push-triggered CI run and confirm tests + browser syntax check PASS
- [ ] Execute interactive browser acceptance scenarios (not covered by Node CI)
- [ ] Do not declare release VERIFIED until all required gates pass

# Action Checklist
## Baseline
- [x] Owner confirmed: no Vendor Debit agentic prototype has been built; planning only
- [x] Define initial executable demo scope in PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md (requirements only; no runtime built)

## Build checkpoint 2026-11-19 — v0.7 (implementation only)
- [x] Persist synthetic case-engine records and decisions in browser-local storage
- [x] Restore pending review, blocked, drafted and rejected case states on reload
- [x] Add evidence-reference metadata editing (not file parsing)
- [x] Add export of AP draft packet, gated on DRAFTED state, with NOT_POSTED marker
- [x] Make explicit Reset Case clear persisted workflow record
- [ ] Execute browser reload/recovery and AP packet export tests
- [ ] Add mock document upload/parsing (current implementation is metadata only)
- [ ] Implement durable server storage and multi-user access controls (local storage is per browser)
- [ ] Verify GitHub Actions automated tests; capture pass/fail evidence

## Build checkpoint 2026-11-19 — v0.6 (code committed; QA pending)
- [x] Add browser-local persistence for synthetic evidence, identifier state and region thresholds
- [x] Add restore-defaults control for repeatable site demos
- [x] Fix zero-value identifier dispute: HOLD rather than draft debit after approval
- [x] Align API zero-debit control with core engine and add regression scenario
- [ ] Execute automated test suite and browser regression tests; record evidence
- [ ] Persist workflow states and audit traces across reloads (currently settings only)
- [ ] Implement mock document ingestion and richer case queue management
- [ ] Consolidate duplicate local fallback logic with authoritative case engine

## Build checkpoint 2026-11-19 — v0.5 (committed; acceptance pending)
- [x] Wire reusable case engine into the offline HTML workflow
- [x] Add synthetic evidence register with toggles for PO, invoice and goods receipt
- [x] Route HITL approve/reject through protected case state transitions
- [x] Include engine record, evidence and rule evaluation in trace export
- [ ] Browser-test integrated engine for normal, mismatch, threshold and missing-evidence cases
- [ ] Reconcile offline and server-side rule semantics into a single authoritative policy
- [ ] Persist independent cases and document evidence across refreshes (safe local demo storage)
- [ ] Verify automated test suite results and record run links

## Build checkpoint 2026-11-19 — v0.4 (committed; test results pending)
- [x] Create reusable pure-JavaScript case state machine independent of any LLM
- [x] Add evidence completeness checks and draft-only AP handoff contract
- [x] Add deterministic no-debit, negative-variance, identifier and threshold controls
- [x] Add state transition protections against approval bypass and repeated drafting
- [x] Add 14 case-engine automated test definitions
- [x] Add GitHub Actions CI workflow to execute Node tests on pushes/PRs
- [x] Add versioned synthetic reference-policy file
- [ ] Confirm GitHub Actions run passes; attach run evidence before marking tests verified
- [x] Connect core state engine to browser UI (v0.5; browser acceptance pending)
- [ ] Add synthetic document upload/parsing and evidence UI
- [ ] Add durable case storage, concurrent-user handling and access control for 200-user target
- [ ] Implement vendor-specific rule overrides, approval authorities and version audit
- [ ] Execute end-to-end browser acceptance and regression suite
- [ ] Complete API authentication, rate limiting, CORS and security verification

## Build checkpoint 2026-11-19 — v0.3 (code committed, QA not executed)
- [x] Implement server-side bounded investigation endpoint with optional OpenRouter model
- [x] Validate API inputs and preserve deterministic control authority over model output
- [x] Provide deterministic fallback on missing credentials, provider error or invalid model JSON
- [x] Connect browser investigation panel to API with local offline fallback
- [x] Add automated API test definitions and feature-level acceptance matrix
- [ ] Execute node automated tests and attach results
- [ ] Execute browser scenarios and attach evidence
- [ ] Validate model-connected behavior with authorized API credentials
- [ ] Add server-side authentication, rate limits and production-safe CORS before any public deployment

## Build checkpoint 2026-11-19 — v0.2 (committed; browser QA pending)
- [x] Add editable regional approval thresholds and identifier evidence to workbench
- [x] Add structured validation findings and hard-stop for unsupported debit basis
- [x] Include policy and findings in exported trace
- [x] Add 12-case browser acceptance test plan (tests not executed)
- [ ] Execute browser test plan and record observed results
- [x] Add optional LLM investigation call behind server-side proxy (requires deployment and authorized credentials for real-model verification)

## Build checkpoint 2026-11-19 — v0.1 (implemented, not yet browser-tested)
- [x] Create standalone Vendor Debit HTML demo with synthetic case queue and case detail
- [x] Implement deterministic simulated multi-role workflow (intake, evidence, rules, investigation, control, handoff)
- [x] Add HITL approve/reject on mismatch or threshold scenario
- [x] Add audit trace and downloadable JSON evidence
- [x] Add three synthetic cases (shortage, identifier mismatch, high-value shortage)
- [x] Keep all operations mocked; no API keys or enterprise writes
- [ ] Run interactive browser acceptance tests and fix defects
- [ ] Replace reference assumptions with Ingram-confirmed rules after site validation
- [ ] Build actual configurable agentic LLM runtime (not present in v0.1)

## Immediate — before Ingram
- [x] Create separate private GitHub repository
- [x] Preserve scope, decisions, roadmap and boundaries in versioned notes
- [ ] Review prior Vendor Debit discussion and any available reference learning-studio HTML; do not assume an agentic prototype or V4 exists
- [ ] Extract reusable process, rules, variations, exceptions, controls and site questions without inventing details
- [ ] Confirm Ingram site/demo date and available machine/network constraints
- [x] Specify five contrasting synthetic scenarios in PRD (not implemented/tested)
- [ ] Implement and test the five scenarios on a common workflow engine
- [ ] Create process understanding, execution-ready knowledge and site-validation packs
- [ ] Validate APAC/EMEA headcount, vendor/country assignment, EMEA dispute count versus rate and rule precedence
- [ ] Validate AP-ready handover fields and exclude AP reconciliation/settlement execution
- [ ] Configure regional/vendor agreement rule matrix and routing/ownership precedence
- [ ] Build separate Vendor Debit Operations and Dispute/Resolution work towers with shared case record
- [ ] Implement partial acceptance, open balance, operational closure versus financial settlement distinction
- [ ] Build weighted Vendor Debit-only productivity model against 52% target (exclude AP labor)
- [ ] Identify reference vs site-confirmed facts; maintain assumption register
- [ ] Decide model access (OpenRouter or existing permitted alternative), cost ceiling and fallback
- [ ] Implement lightweight runtime, deterministic rule evaluation and mocked tools
- [ ] Implement agent roles, human approval UI, trace and evidence ledger
- [x] Implement three synthetic case records (document attachments and actual document parsing pending)
- [ ] Build demo UI and narrative focused on automation potential, not framework mechanics
- [ ] Add unit tests, negative paths, offline fallback and repeatable scripted run
- [ ] Perform dry run; record evidence and unresolved gaps
- [ ] Update notes/checkpoints after each milestone

## Later — Atlas tool-compatibility
- [ ] Define neutral, versioned execution-readiness package
- [ ] Build mapping validators for agentic AI, desktop RPA, BPM, digital twin and human work management
- [ ] Define readiness levels, evidence requirements and certification expiry/versioning
- [ ] Test tool-mappable and simulation-validated status with independent harness
- [ ] Reuse Wave 3 contracts and completed asset reconciliation
- [ ] Select five distinct connected LTL processes from canonical universe
- [ ] Validate LTL/Ocean knowledge package compatibility
- [ ] Feed evidence into Atlas certification UI on separate Atlas development branch

## Operating discipline
Do not touch Atlas main. Do not store credentials in Git. Do not claim mock tests equal production execution. Keep checked items evidence-backed.
