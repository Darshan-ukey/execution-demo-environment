# Vendor Debit functional closure — synthetic implementation and QA evidence
Date: 2026-11-19 (IST). Scope: **backend/headless business features only**; UI frozen by owner instruction.

## Canonical code changes
- Structured source-record intake: core/transaction-intake.js. Takes synthetic PO, invoice, receipt, return, IMEI and confirmation JSON records; validates source refs and fields. Does not parse PDF binaries or create HTML upload controls.
- Debit basis: core/debit-triggers.js plus two new illustrative pricing/return rules in core/domain-rules.js. Integer minor-unit computation; no monetary inference by LLM.
- Shared workflow: core/workflow-runtime.js reuses core/demo-orchestrator.js, core/shared-case-events.js and core/assignment-routing.js. Routine validation → mock issuance → mock submission is automatic. Vendor outcome requires provided synthetic source evidence. Disputes, real corrections, resubmission and partial AP handover are governed.
- Escalations: IMEI mismatch, synthetic policy threshold and second vendor rejection trigger pending review; an ordinary rejection creates an investigation work item, not automatic HITL.
- Audit and twin: RULE_HOLD, RECORD_CORRECTION and REASSIGN_CASE events record sources, reasons and before/after frozen state snapshots; no historical financial figures invented.
- Weighted workforce forecast: core/weighted-productivity.js; APAC/EMEA case mixes, stage times, review and rework, AP excluded, productivity uplift separate from labor-hour reduction.
- Named personas: core/agent-personas.js; Intake & Classification, Trade Evidence & IMEI Reconciliation, Vendor Dispute Investigation and Vendor Correspondence Drafting. api/agents.js receives their role mandate; core/agent-workflow.js plans bounded read-only advisory work from actual case state; GET api/agent-personas.js publishes non-secret descriptions.
- Repeatable acceptance fixtures: fixtures/structured-synthetic-cases.json, scripts/rehearse.cjs and npm run rehearse as mandatory CI step.

## Verified automated evidence before final documentation commit
- [GitHub Actions run #199](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44552836486): **SUCCESS**, PR #13 feature branch commit 6e0b348c18cb319d2ede6e02c5f6ffc3082d4304.
- Native Node 22: **149/149 PASS**, 0 failed, 0 skipped.
- Headless acceptance: **7/7 PASS**. S1 routine shortage, S2 IMEI dispute/correct/resubmit, S3 partial acceptance/open balance, S4 missing evidence/threshold, S5 missing agreement/correction, P1 price variance and R1 return. No real ERP/vendor/AP actions.
- Original browser regression: **5/5 S1–S5 Chromium PASS**. Admin/AI/routing/cockpit/trace/evidence browser regression: **3/3 PASS**. Zero page errors.
- Browser HTML script validation and embedded-credential guard PASS.
- New backend pathways were tested headlessly, not through new UI controls. UI files deliberately unchanged.
- Regression corrections made during build: initial run #179 had 3 test failures (legacy holds/correction assumption and price threshold fixture). Resolved by preserving auditable holds, enforcing meaningful correction and appropriately approving high-value pricing. Run #182 green 141/141 and 8 browser; run #194 green with seven-case rehearsal; run #199 green with role dispatcher.

## Exact acceptance boundary
**Accepted by automated CI:** synthetic deterministic backend capability, role classification/advisory contracts, mock provider tests, original HTML regression.
**Not yet accepted:** live OpenRouter (no real handshake), shared Redis model assignment on the new deployment, protected authenticated HTTP smoke, model usage/spend limits, policy/threshold validation with Ingram, redesigned MSP case management UI, user demonstration/UAT.
**Owner deferred:** multi-user case persistence and concurrent-load testing, and all UI changes until separate review.
**Out of scope:** actual AP reconciliation, ledger postings, settlement, vendor communication transmission and real enterprise readiness.

## Deployment provenance (read-only connector check)
- User-designated URL: https://agenticexeclab.vercel.app
- Vercel project: execution-demo-environment, project ID prj_6BXSzUEtNt9aen2RzQgFLqrQ1yjy.
- Before PR merge, the Vercel deployment resolved to main commit 4e095d2beda3191624b388b7a9e0607784658184 and state READY. The project listed **zero configured environment variables**. No secrets were read, copied or committed.
- A Vercel READY deployment validates build state only. Its live AI and functional URL acceptance has not been claimed. Configure a replacement provider key directly in Vercel if live demo inference is desired, not through the conversation.


## Post-merge deployment readback — 2026-11-19
- PR #13 **MERGED** to main via squash, merge commit **94cd91a48e722b3acff519bc0501a382833f359b**. PR: https://github.com/Darshan-ukey/execution-demo-environment/pull/13
- Final pre-merge feature head **6c73ab202cc8abaea5d77aa587d87bca5ed7f716**, GitHub Actions run **#208 PASS**: https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44553718605. Native 149/149; headless rehearsal 7/7; original Chromium journeys 8/8; zero page errors.
- Readback from the *user-designated* alias https://agenticexeclab.vercel.app through Vercel deployment metadata: deployment **dpl_93Y11o6hcz559jNjwE1F4EWWTNxq**, state **READY**, main commit **94cd91a48e722b3acff519bc0501a382833f359b**, alias error **null**.
- The alias points to the current source revision. **READY is not an authenticated functional HTTP test or a live model request**; no such acceptance is claimed.
- PR changed-file inspection confirmed **zero modified HTML/CSS files**, preserving the owner's UI freeze.
- External configuration blocker remains: empty environment-variable list on the connected Vercel project at the last inspection. No key was used, echoed or stored in source files/evidence.
