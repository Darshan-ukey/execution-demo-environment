# Connected lifecycle increment — implementation and evidence

10 December 2026. This increment connects the existing lifecycle interface to the existing PostgreSQL ledger and adds typed email extraction. It is not a claim that the entire planned multi-agent platform is complete.

## Delivered

- Shared `core/lifecycle-model.js` consumed by browser and server. Standalone HTML is generated from the same code.
- Lifecycle state stored as `vd_task_snapshots.state.lifecycle`, with shared `vd_cases` and `vd_events`. No new schema or database is required.
- Authenticated lifecycle API operations on the existing `api/case-ledger.js`; no additional serverless function.
- Server-owned state, optimistic version checks, exact action replay keys, conflicting-key rejection, finance approval checks and explicit simulated touchless policy.
- Connected UI with in-tab credentials, server updates and reconnect persistence. No credential storage in localStorage or case exports.
- Typed program extraction through OpenRouter or Gemini with exact source quotes, message-level offsets, confidence, applicability and independent reference validation. Missing or mismatched facts remain blocked; no prepared fallback substitutes for failed actual extraction.
- Scoped source-contact matching. Opt-in Gmail adapter attaches the existing indexed case to the lifecycle instead of creating another case. Prior intake/task state is archived; active financial executions are not silently migrated. Legacy mutation paths reject a lifecycle-managed case.
- Follow-up extraction combines prior facts and the new reply, with per-message citations. Repeated unchanged extraction uses the prior result.
- Missing/ambiguous facts produce a targeted clarification plan. Optional automatic Gmail send uses the existing approved outbox and explicit policy; only the mapped program-manager contact is eligible. SENT is receipt-backed; FAILED/SENDING is never automatically retried.
- Browser visual verification is now available. Compatible Chromium was installed in a temporary test runtime; no browser package was added to application dependencies.

## API

| Request | Operation |
|---|---|
| GET `/api/case-ledger?view=lifecycle` | List lifecycle cases in authenticated workspace |
| GET same, plus `caseId` | Load saved lifecycle state |
| GET `?view=lifecycle-status` | Non-secret connection/configuration booleans |
| POST `LIFECYCLE_CREATE` | Initialize a configured case, or attach a compatible indexed Gmail case using `fixtureId` + existing `caseId` |
| POST `LIFECYCLE_ACTION` | Action with `expectedVersion`, unique `key` and typed `action`; client actor/state are not authority |
| POST `LIFECYCLE_EXTRACT` | Extract a stored Gmail `messageId`; server retrieves the body and sender provenance |
| POST `LIFECYCLE_CLARIFY_SEND` | Send only a scoped prepared clarification under explicit outbound policy |

Financial SUBMIT at debit/clearing stages and ADJUST require the existing independent finance credential. Automatic steps require `VD_LIFECYCLE_AUTO_POLICY=DEMO-AUTO-001`; this policy permits simulated adapters only. They do not post to SAP or AP.

## Configuration

Reuse existing `DATABASE_URL`, `DEMO_OPERATOR_TOKEN`, optional role tokens, `VD_WORKSPACE_ID`, Gmail OAuth and server-side model settings.

- `VD_LIFECYCLE_ENABLED=true`: opt in to the Gmail-to-lifecycle adapter. Default is off, preserving current mailbox behaviour.
- `VD_LIFECYCLE_CONTACTS_JSON`: array of authorized demo contacts: `{email, vendorCode, country, role:"PROGRAM_MANAGER"}`. Do not infer vendor authority merely from a connected mailbox. Actual contacts still need to be supplied/confirmed.
- `AI_ENABLED=true` and a functioning server-side OpenRouter or Gemini key/model: typed provider execution.
- `VD_LIFECYCLE_AUTO_POLICY=DEMO-AUTO-001`: optional touchless simulated-action policy.
- Existing `VD_FINANCE_REVIEWER_TOKEN`, distinct from operator/role credentials: assisted debit/clearing review.
- `VD_LIFECYCLE_AUTO_EMAIL=true` plus `GMAIL_OUTBOUND_ENABLED=true`: opt in to actual nonfinancial clarification sending. Both must be present; scoped source contact and connected sending mailbox must also validate. Neither was enabled in production by this increment.

The preview branch has an isolated workspace `lifecycle_preview_20261210` and the simulated-action policy. Production settings were not changed. Production-only model/finance credentials are not assumed available in previews.

## Verification

- Full native suite: **373 tests, 371 pass, 2 skipped, 0 failures**, including the lifecycle PostgreSQL test using isolated PGlite (embedded PostgreSQL), not deployed Neon.
- Existing build and seven original headless rehearsals pass.
- Six original Chromium suites pass: legacy journeys, admin/AI, workbench, communication/handoff, Gmail lifecycle and common processing.
- New Chromium suite: all 30 lifecycle closures, saved reload, supervisor and 390px mobile overflow check; zero page errors.
- Connected Chromium test: real local HTTP/authenticated API/isolated embedded PostgreSQL, 30 case initialization, independent finance gate, final closure and reload/reconnect persistence; zero page errors.
- SQL-backed checks: restart of store object, replay/idempotency, stale revision and conflicting-key rejection, workspace isolation, source authorization, typed extraction persistence and repeated-extraction reuse. Provider responses in these tests are injected fixtures.
- Production database read-only health probe: HTTP200, `verified: LIVE_SCHEMA_QUERY`.
- Production bounded synthetic agent probe: HTTP200 with `DETERMINISTIC_FALLBACK / PROVIDER_HTTP_ERROR`; a run was journaled. **No successful live provider inference is claimed.** No live email was sent in this run.

Local Node was 24; repository/CI target remains Node22. The normal CI path executes the optional SQL integration test against its PostgreSQL17 service. No new application dependency was added for the isolated embedded database/browser test tools.

## Remaining acceptance and build work

1. Confirm authorized dummy sender/contact mapping, restore a successful live model response, and run hosted Gmail-to-fields UAT. Current provider HTTP failure needs diagnosis; it is not relabelled as AI success.
2. Configure/verify independent finance review and consented outbound clarification; prove actual send/reply/resume on the same case. The adapters are implemented but live acceptance is open.
3. Expand from actual intake extraction to persistent provider-backed specialist runs at every relevant stage. Remaining program/claim/vendor/AP events use the prepared scenario/reference model and simulated adapters.
4. Refine per-vendor rules, line-level grouping, source schemas and scenarios with tomorrow's operations input. The current reference library is a bounded demo configuration, not a general Ingram rule catalog.
5. Durable background scheduling/leases, configurable reminder/SLA timers, notifications and production identity/concurrency remain further work. Gmail opt-in processing currently runs within sync; use bounded demonstration batches, not a production worker claim.
6. Owner review of the hosted preview and final BU-head rehearsal before production promotion.

## Hosted preview receipt
- Deployment: dpl_A3rnmRnnxkaDU1DxnxKmdGMjx9po; status READY; target preview (API target null).
- Exact application commit: 5b593237dd5f6ffaaf312a3c04ea6f15bf1e3f9a.
- URL: https://execution-demo-environment-6zaul5qdm-ukeydarsh-2051s-projects.vercel.app/vendor-debit/demo/lifecycle-standalone.html
- Hosted HTML: HTTP200, expected lifecycle document returned.
- Preview database health: HTTP200, verified LIVE_SCHEMA_QUERY.
- Preview workspace: lifecycle_preview_20261210; simulated-action policy enabled for this branch only.
- Production alias/main was not promoted or changed. Hosted case-write/provider/email acceptance remains distinct from static/schema readiness.
- Pending user input: authorized dummy sender email for scoped live intake/clarification. Existing production OpenRouter probe failed with PROVIDER_HTTP_ERROR; no replacement key is presumed.
