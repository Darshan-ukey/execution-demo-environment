Current remaining-lifecycle correction: LIFECYCLE-CHAT-CROSSWALK-20261211.md. Prepared Disputes/Collection/Reconciliation/AP records and controls implemented; current evidence and live limits supersede historical gaps below.

Back Office current crosswalk: BACK-OFFICE-CHAT-CROSSWALK-20261211.md. Prepared claim lines, repair trace, grouped debit documents and single Submit implemented; cross-case duplicate/entitlement and live provider validation remain open.

# Current FO owner-decision acceptance — 11 December 2026

Follow [FO-D01–12 chat/master/build crosswalk](FRONT-OFFICE-CHAT-CROSSWALK-20261211.md). Historical checkpoints below are retained as dated evidence.

- [x] One reusable FO screen; same ten scenario families and 30 prepared cases.
- [x] Prepared checks/calculations precede the human task; only uncertain fields require individual confirmation.
- [x] Clean FO uses one final Submit. No blanket Validate-all button or routine manual clarification/line repair.
- [x] System metadata is not required mail input; commercial fields use scenario applicability and grey NA.
- [x] Missing-basis case is already waiting on an automatic request; return context does not load a new promotional agreement.
- [ ] Owner visual acceptance and successful live provider/mailbox rehearsal.

---

# Lifecycle UI delivery checklist

10 December 2026. UI-first increment for PRD §31. This adds an isolated front-end route; existing workbench/backend routes are unchanged. The standalone HTML uses browser-local state and predefined simulated agent outputs. Real Gmail, provider, ERP or database calls are not made by this prototype.

## Implemented front end
- [x] 10 scenario definitions with 3 vendor cases each (30 unique cases).
- [x] Processor start-of-day assigned queue, search, scenario/status filters.
- [x] Front Office, Back Office, collection/dispute and AP/reconciliation queues.
- [x] Supervisor overview, stage distribution, team case list and reassignment with rationale.
- [x] Familiar navy/green source-versus-decision workspace; lifecycle rail and next owner/action.
- [x] Source email, illustrative approval document and independent simulated-system reference panes.
- [x] Stage-specific populated forms; green checks, review, failed and grey NA statuses; confidence separate from validity.
- [x] Editable FO values; conflicting quantity/rate/reseller blocks progression; review invalidated after edit.
- [x] Program funding, eligible-sale claim and recovery calculations; approved100/sold75 -> claim750.
- [x] Delta/new cost/percentage, quantity amendment and line completeness paths.
- [x] Missing information -> simulated clarification -> source reply -> same-case resume.
- [x] Claim repair, duplicate exclusion/grouping and partial-credit/FO adjustment path.
- [x] RTV replacement, delivery wait and no duplicate credit recovery.
- [x] AP acknowledgement/clearing gates; unresolved residuals do not close.
- [x] Assisted submit and touchless simulated policy; dependency events controlled by the presenter.
- [x] Stage routing events, current queue, editable assignment and end-to-end history.
- [x] Earlier stage snapshots retained read-only when stages are processed in this prototype.
- [x] Agent-work details distinguish predefined simulated results from actual provider calls.
- [x] Viewable debit/reconciliation outputs and case JSON export.
- [x] Browser-local save/resume and isolated demo reset.
- [x] Single-file offline HTML and reproducible build script.

## Verification performed
- [x] JavaScript syntax check.
- [x] 21 Node tests: 30 full lifecycle closures; source correction/clarification; calculation examples; policy, AP/residual/replacement gates; snapshot retention; UI render/action harness and storage reload.
- [x] Standalone generated from the same HTML/CSS/JS modules; no external runtime dependencies.
- [ ] Actual Chromium visual/interactivity checks on desktop and mobile. Local browser executable is missing; Playwright download was denied HTTP403. Node DOM harness is not a real browser test.
- [ ] Owner visual review and scenario refinements from operations.

## Still pending after this UI increment
- [ ] Real Gmail body/attachment data adapters and actual automatic email send/reply handling.
- [ ] Real model extraction/proposals and server-side tool orchestration.
- [ ] PostgreSQL persistence and authorization; browser-local state is not a server ledger.
- [ ] Independent typed scenario field contracts shared with backend, dynamic vendor rules and prior-claim netting beyond the prepared fixtures.
- [ ] Production route integration, tested deployment and hosted acceptance.
- [ ] Additional supervisor SLA/reminder/escalation controls and robust long-running worker recovery.

## Run
Open `demo/lifecycle-standalone.html` directly in a browser. Alternatively serve `demo/lifecycle/index.html` with its CSS and JS. Use the queue to pick a case; verify only uncertain FO fields and use one final FO Submit (other workbenches retain their current validation gates); use simulated source/vendor/AP event buttons to advance dependencies. Use the mode button for touchless stage progression. Open Agent work for execution provenance; Full history for audit; Outputs for debit/reconciliation records.

Build: `node vendor-debit/scripts/build-lifecycle-standalone.cjs`.
Test: `node --test vendor-debit/tests/lifecycle-ui.test.js`.

The existing repository static build copies top-level demo HTML assets, so the standalone file is eligible for publishing when that build is deployed. The new nested module folder is a development source, not assumed published by the current non-recursive copy step. No deployment occurred in this increment.

## Self-audit improvement pass
- [x] Handoff brief with reason, completed work, decision and next step.
- [x] Human take-over / return-to-AI, guarded rework rejection/resolution and internal notes.
- [x] Exception-focused fields and source locator.
- [x] Correct queue-scope metrics and acting-person attribution.
- [x] Supervisor intervention counts, priority/age ordering and visible next action.
- [x] 21 local Node tests passing; no additional real-browser or live-provider claim.
- [ ] Actual visual/user validation, shared typed contracts, server-side control and configurable timers.
See UI-SELF-AUDIT-20261210.md for findings, source platforms and deferred gaps.

## Superseding connected increment
- [x] Actual Chromium desktop/mobile and30-case journey verification (browser runtime workaround resolved).
- [x] Server ledger bridge, shared model, versioned actions, source extraction/citation adapter and same-case Gmail opt-in route.
- [x] Connected Chromium/authenticated API/isolated embedded PostgreSQL and reload/reconnect test.
- [ ] Hosted successful model response, source contacts, independent finance setup and live send/reply acceptance.
See CONNECTED-LIFECYCLE-20261210.md. Prior statements that browser/server work was absent are historical checkpoints.

## Specialist workflow implementation — 10 December
- [x] Durable specialist tasks with structured JSON handoff and prior outputs.
- [x] Reuse governed per-agent model assignments; shared model draft setup.
- [x] Task start/finish, failure reason, retries, concurrency and stale-input protection.
- [x] Agent work tab task trace and run/retry actions.
- [x] Native integration tests including PostgreSQL restart and human handoff.
- [ ] Successful live provider run and real mailbox clarification rehearsal.
- [ ] Continuous background workflow runner; visual workflow editing deferred.
See MULTI-AGENT-WORKFLOW-20261210.md for precise scope and test receipts.

### 11 December — shared workbench direction
- [x] Separate reusable Front Office, Back Office, Disputes, Collection, Reconciliation and AP Posting views.
- [x] Retain the ten scenario families; no per-scenario processing screens.
- [x] First FO correction: explicit header/pricing fields and rule-based NA; net-to-extraction mapping; exact source locators; authorized/prepared line comparison and load receipt.
- [x] Simplified single PM/GTM sender plus body details and supporting PDF; targeted clarification and same-case reply tested with injected providers.
- [ ] Detailed downstream corrections, starting with Back Office, remain open in WORKBENCH-FIX-REGISTER-20261211.md.
- [x] Final first-workbench receipt: 391 native tests, 389 pass, 2 skips, no failures; build and both lifecycle browser rehearsals pass.
