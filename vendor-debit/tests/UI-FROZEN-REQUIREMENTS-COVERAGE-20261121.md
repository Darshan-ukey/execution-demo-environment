# Frozen UI requirements — implementation and test coverage
Date: 2026-11-21 IST. Scope: feature branch `feature/role-towers-case360-uat-20261121`, draft PR #16. Canonical requirements: `PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md` §§27–28, retaining VD-01–VD-51 and all earlier UI requirements.

## Status definitions
- **SOURCE_BUILT / QA_PENDING**: code exists on feature branch; current full browser CI and owner UAT not yet verified.
- **SYNTHETIC_TEST_PASS**: automated synthetic CI/browser observed PASS at specified commit, not production acceptance.
- **PARTIAL**: source implemented in part; end-to-end requirements not complete.
- **OPEN**: no implementation of required behavior in this increment.
- **PRESERVED**: existing functional module is not rewritten; previous evidence remains scoped to its tested commit.

| Frozen UX clause | Feature or acceptance | Current disposition | Test or remaining evidence |
|---|---|---|---|
| §28.1 | Debit and Dispute workspaces separate navigation, queue context and case controls | SYNTHETIC_TEST_PASS | New Playwright workbench dispute route, existing debit flows |
| §28.2 | Shared Case 360 end-to-end event-backed case lifecycle | SYNTHETIC_TEST_PASS | S2 debit→dispute→revalidation→handover→Case 360; source event labels only |
| §27.3 | Five answers consistently visible across selected case tabs | SYNTHETIC_TEST_PASS (rendering only) | Exactly five labels on S2 even after Audit selected; actual 30-second human comprehension UAT OPEN |
| §27.2 | Four human roles, distinct landing views | PARTIAL | Manager/Admin synthetic summaries, Operator/Specialist/Supervisor persona switch; real named identity/role-bound actions OPEN |
| §27.3 | Case evidence/IMEI, timeline, status and source revision | SYNTHETIC_TEST_PASS | Existing evidence/inspector reused, new Case 360 sections; screenshot and role UAT required |
| §27.1, §28.2 | Case-native communications and output history | PARTIAL | Case 360 reads actual indexed messages and versioned output statuses via authenticated ledger when connected; no fabricated sends; full compose/edit/approve/send and seamless identity remain OPEN |
| §27.4 | Global case reference search | PARTIAL | Keyboard-enter local fixture search across case/vendor/docs/IMEI; persistent cross-workspace indexed source and task search OPEN |
| §27.4 | Digital twin, inspector, output registry, productivity/value lab | PRESERVED | Existing module and regression paths retained, no claim of unified live engine |
| §27.4 | Process Knowledge V4, full A5 / SOP contextual access | OPEN | Must reuse existing V4 reference, not invent tasks or duplicate engine |
| §27.4 | Enterprise visual density, accessibility/mobile | PARTIAL; RESPONSIVE PASS | Light enterprise token overrides, collapsible/scrollable navigation, 390px Chromium no-overflow test |
| §27.5 | Agent performance correction, model/prompt versioning | PRESERVED / PARTIAL | Existing Admin model page retained; process health is synthetic summary; true observed quality and named role approvals OPEN |
| §28.4 | Financial preparation STP, *all* financial effects gated by human authorization | **OPEN critical** | Existing deterministic engine auto-prepares/issues a mock memo; no external posting is possible. New human authorization→mock-post state, server checks, bound approval, idempotency and negative tests are not implemented by this UI slice. Do not assert §28.4 complete. |
| §27.6 | One complete end-to-end processor UAT without other tools | OPEN | Needs user-observed desktop/mobile flow, evidence corrections, posted mock authorization and connected case email |
| §27.6 | 200-user pilot, live Gmail consent, model inference, authenticated concurrent workflows | OPEN / external | Never represented as passed by synthetic browser tests |

## CI checkpoints
- **Historical first PR CI run 44852689101**: native/headless and original Chromium PASS; new browser FAILED because handoff only showed on Overview and not the Audit tab. Corrected by lifting the five-question handoff above case tabs. Historical failure retained.
- **Second PR CI run 44852856170**: earlier failure fixed, later browser FAILED on duplicate Debit Operations buttons in Case 360 test selector. Redundant header action removed; historical failure retained.
- **Current tested UI HEAD**: commit `53d69b320909db8d3d7072d19861ee09f63e8b3d`, [GitHub Actions run 44853514305](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44853514305) **SUCCESS**. Build 39 server/client JS modules + 3 HTML entries PASS; **284/284 native Node tests PASS** (0 failures), **7/7 headless deterministic rehearsals PASS**, original S1–S5 Chromium 5/5 PASS, original Admin/AI/routing 3/3 PASS, **new process-first workbench Chromium 19/19 PASS** (including new distinct Debit/Dispute and Case 360 scenarios, indexed case email and output response mocks, role landing checks, 390px responsive), independent communications and handoff browser desktop/mobile scripts PASS (5 synthetic emails and 7 task events). Browser evidence artifact [14686985383](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44853514305/artifacts/14686985383). No failed CI steps. Screenshot review confirmed two-column human handoff answers and responsive mobile navigation. These are synthetic tests; named-user UAT and physical backend payment-post gate remain OPEN.

## Test routes added to existing browser-workbench.cjs
1. Dispute-specific queue/brief plus the five-question handoff on non-Overview tab.
2. Case 360 cross-tower event history, source/IMEI evidence, communication status, output status and audit inspector.
3. Cross-tower navigation and global reference search retaining the same case.
4. Manager/Admin synthetic landing views without invented live SLA/model telemetry.
5. Authenticated case-linked message and output registry rendering using explicitly synthetic browser test fixtures.

## Known limitations and owner acceptance
This is **an implementation increment**, not all frozen objectives completed. No production merge or live deployment authorized. Existing independent communication/agent pages remain separate; Case 360 embeds indexed history but full action handling must be consolidated. Financial mock posting control, real identity, stable multiuser case/task visibility and target 30-second five-question user test are mandatory next gates. Recheck all original 51 PRD rows and do not overwrite the canonical completion register or historical QA results.

## Observed 2026-11-21 UI screenshot verification
- `workbench-dispute-specific.png`: separate dispute queue, objection context, source comparison, event inspector; five question answers across two columns, no fabricated pending action on an already completed case.
- `workbench-case360-cross-tower.png`: shared canonical case timeline, debit/dispute towers, AP status and provenance.
- `workbench-responsive-mobile.png`: 390px Process Twin readable without horizontal page overflow (automated assertion PASS); this does not replace WCAG/keyboard/screen reader testing.
- Frozen-safety defect remains **OPEN CRITICAL**: `ISSUE_MOCK_DEBIT` is still emitted by the legacy deterministic synthetic S1–S5 runtime without a separately documented posting authorization event. No actual money/ERP/API payment occurs, but §28.4 is not fully implemented. Next implementation must add a server-validated human mock debit/posting gate and reconfirm scenario outcomes, with explicit negative tests for approval bypass, stale evidence, repeated submission and post-dispute recalculation.
- The existing 51-row PRD register was not altered because source-backed rendering tests do not close its financial, real identity or actual Gmail/LLM acceptance.


## Implementation increment 2 — 2026-11-21, controlled source build (PR #16)
This addendum supersedes the **OPEN critical at source** statement above, which documents the earlier increment and remains retained as history. It does not retrospectively change first-slice testing results.

| Frozen requirement | Increment-2 source implementation | Verification / blocker |
|---|---|---|
| §28.4 financial gate | **BUILT**: independent reviewer credential, revision-bound reconciliation and packet digest, PostgreSQL audit events for human authorization and explicit idempotent mock posting. No external ERP/payment/ledger write. | New `posting-review.test.js` and `posting-ledger.test.js`; automated browser approval-bypass negative and positive mock-post path; latest CI PENDING. Requires `VD_FINANCE_REVIEWER_TOKEN` (distinct from operator) in target environment before live demo. |
| §27.1 case-native email | **BUILT**: Case 360 compose → save draft → human approve → provider-consented send, alongside indexed vendor messages and outbound history. Server binds reviewer label. | Browser mock integration added. Real Gmail sync/send depends on OAuth consent, configured allowed mailbox and outbound enablement. Mail send is never asserted from a draft. Attachments remain metadata-only. |
| §27.2 four-role navigation | **BUILT for synthetic persona**: role-filtered sidebar and role-specific default page (Agent, Dispute Specialist, Supervisor, Manager, Admin), financial controls hidden from oversight roles. | Browser role journeys; **NOT production RBAC/SSO or actual named human**. Supervisor posting requires independent finance reviewer token; forged browser role cannot bypass server. |
| §27.6 shared cases | **BUILT**: saved action replay restored on connect/refresh, persisted actions use optimistic expectedRevision compare-and-swap, append-only audit retained; remote indexed vendor cases have source-event-backed Case 360. | Browser synthetic ledger mock + server replay tests. Actual simultaneous 200-user load certification and live DB end-to-end await target environment. |
| §27.4 V4 knowledge | **PARTIAL**: executable rule, evidence and SOP stage context are now visible inside Case 360, retaining source provenance. | Full 55 A5 V4 reference was located in Project Files but raw-byte materialization was unavailable; do **not** claim 55 definitions imported. |
| §27.5 agent improvement | **BUILT**: human correction records root-cause category (model/source/rule/discretionary), rationale, agent and actor to canonical event ledger; Admin sees event-backed counts, not invented accuracy. | Browser and ledger source tests; real agent quality assessment needs actual evaluated cases and prompt-version test evidence. |
| §27.3 five-question UAT | **BUILT and source-tested**: persistently visible human-readable answers, state-aware for completed cases. | Actual independent user timing test answering all five within 30s remains OPEN. |
| §27.4 global search | **PARTIAL**: in-session vendor/case/document/IMEI search and persistent case explorer. | Full unified cross-email/task/agent search drill-down needs production identity and comprehensive UI browse flow. |

**Implementation claim discipline:** Source-level features are not equivalent to feature acceptance, operational SSO, Google consent, physical database readback, accessibility certification or true financial-posting integration. The source branch is not merged, and production deployment remains unchanged. New code has no path to a real ERP or payment API.

## Final verified increment-2 regression — 2026-11-21

**Tested source commit:** `8572449cfd78c174c49ca14241c34d1151f97c91` (all code changes through posting-status reconciliation).
**Result:** [GitHub Actions run 44855579113](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44855579113) **SUCCESS; zero failed CI steps**.

- Build PASS: 40 server/client JS modules and 3 HTML entries validated; Neon TypeScript policy config/function checked.
- Node PASS: **289/289**, zero failures, including mock posting authorization/idempotency, review evidence/revision negative paths.
- Seven synthetic deterministic lifecycle rehearsals PASS.
- Main workbench Playwright: **22/22 Chromium scenarios PASS**, including in-case email draft/approval/mock send, finance denial-before-review and authorized mock post, cross-tower case history, rule/SOP context, agent correction feedback, role navigation and 390px mobile rendering.
- Original five S1–S5 Chromium, original Admin/AI/routing journeys, and separate desktop/mobile communications/agent-handoff Chromium PASS.
- Screenshot and results artifact: [14687616246](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44855579113/artifacts/14687616246); visual inspection of `workbench-human-controlled-posting.png`, `workbench-case360-cross-tower.png`, `workbench-dispute-specific.png` and `workbench-responsive-mobile.png`. No observed horizontal overflow in 390px tested view.

**Acceptance boundary:** This verifies the synthetic code paths in CI and the UI render, **not** target-environment database migrations, real Gmail send/receipt, named-user SSO or granular production RBAC, concurrency at 200 users, independent human 30-second UAT or the unavailable full V4 55-A5 content import. The dedicated *mock ERP confirmation event* is human-gated; historical synthetic `ISSUE_MOCK_DEBIT` fixture events remain preparation/issuance simulations with no external financial effect and are not to be mistaken for a real posting or as named-user financial approval. Keep these gaps OPEN and do not mark all frozen requirements verified.

**Release state:** Draft PR #16 on feature branch, unmerged. No production deployment performed.

## V4 process reference recovered and imported — 2026-11-21

The original project file `ingram-vendor-debit-process-intelligence-v4(1).html` could not be copied as raw bytes, but its complete structured `const VD` payload was subsequently read and independently parsed. **Previous statements above describing it as unavailable are retained as historical checkpoints and superseded for source import.** The extracted object retains all original fields and source/crosswalk qualifications.

- Source-backed reference `vendor-debit/knowledge/v4-process-reference.json` now contains **9 stages, 55 A5 work definitions, 9 variants, 4 examples, 36 rules, 24 exceptions, 10 objects, 30 workshop items and 8 source references**.
- Structural QA verifies exactly 55 unique task identifiers, all task-to-stage relations and original fields. `v4-reference.test.js` validates counts, provenance and stage associations.
- **Protected delivery:** `api/knowledge.js?view=v4` requires authenticated demo-operator token, returns read-only reference and no-store response; build validates but excludes raw process knowledge from public static assets. Browser tests reject unauthenticated API and static knowledge URL. This is not a substitute for production SSO.
- **UI:** Case 360° → Rules & SOP now presents current executable synthetic case rule/evidence separately from the searchable, stage-filtered, expandable original V4 work-definition library with source governance. Every rule/exception is inspectable; stage VD-09 explicitly marked **AP/settlement reference-only, not executable**.
- **Applicability:** The source self-identifies A5 tasks/owners/rules as proposed/industry reference or hypothesis, not a verified Ingram SOP. It is a read-only reference; it does not modify workflow runtime, grant approval authority, execute AP, or validate company policy.
- Source and integration tests added; final CI result must be read back against code commit following this import before marking the incremental test verification PASS.

**Status:** SOURCE_IMPORTED / QA_PENDING for authenticated UI integration at this checkpoint. Owner/site validation of V4 process claims remains outside purely technical integration.

## Final verified source + knowledge UI acceptance checkpoint — 2026-11-21

**Tested commit:** `f53eff8e27aec7f5239da45cbe5b736e1662bdec`.
**CI:** [44856624802](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44856624802) — **SUCCESS** (no failed build/test steps).

**Results:** 41 module JavaScript/build checks PASS; complete V4 integrity gate PASS; **295/295 Node tests PASS**, 0 fail; 7 deterministic lifecycle rehearsals; **23/23 Chromium workbench scenarios PASS**, including 55-A5 source browsing and protected-delivery negative checks, mock-finance approval and duplicate-submission controls, case-native email draft/approve/send mock, case history, human feedback and role switching. Separate original S1–S5, Admin/AI and desktop/mobile communications/agent handoff Chromium checks PASS. [Screenshot and results artifact 14687633209](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44856624802/artifacts/14687633209).

**Visual review:** `workbench-v4-reference.png` shows authenticated reference browser with stage VD-09, six definitions, explicit nonexecuting AP boundary, original source metadata and 36 rule/24 exception expandable collections; `workbench-human-controlled-posting.png` verifies distinct mock posting status and human authorization. Page is legible in full desktop capture. No evidence of real ERP or Gmail send was claimed by screenshot.

**Frozen requirements status for implementation:** Dual workflows, Case 360, five-question handoff (display), mock-only server-side human finance authorization, case-native communication controls, demo-role views, shared checkpoint/replay, full V4 source reference, source-verified rules, Digital Twin and feedback monitoring are **SOURCE BUILT / AUTOMATED TEST PASSED**. Remaining approval gates are independent **human 30-second UAT**, real Gmail consent/provider verification, target PostgreSQL live test, actual identity/RBAC/200-user concurrency, accessibility/assistive-tech audit, and owner validation of proposed V4 work definitions. The evidence register must not mark these externally dependent gates closed.

**Release:** draft PR #16, no main merge or production deployment.

## Implementation increment 3 — verified 2026-11-21

**Scope:** Incremental completion of remaining *implementable-in-source* frozen UX controls after the source-verified Phase-2 work. The earlier checkpoints above remain historical; this section is the current incremental evidence. PR #16 remains DRAFT; no main merge or production deployment was performed.

### Source changes delivered
- **Server-scoped role credentials:** `vendor-debit/core/demo-role-access.js` introduces optional `VD_ACCESS_MODE=role_tokens` with independent Operator, Dispute Specialist, Supervisor, Manager and Admin credentials, unique-token validation, a documented permission matrix and preserved legacy shared demo flow when opt-in mode is not enabled. Case-ledger mutations are enforced by role; agent gateway, V4 knowledge and Gmail case actions respect server role scopes. Identity response explicitly states `namedIdentity:false`; this is NOT SSO or a per-person account.
- **Client navigation aligned to authenticated role:** Workbench connects to `view=identity`, locks the demo persona selector in role-token mode, applies role-specific navigation across desktop/mobile, and preserves proper `hidden` visibility semantics. A UI role switch cannot grant server capabilities.
- **One shared work platform:** Connected PostgreSQL open-task snapshots are displayed within the operator queue. Global case lookup now falls back to persisted searchable references (including indexed email and task fields), opening the canonical remote Case 360 without a second app. Original synthetic cases, audit and deterministic engine remain intact.
- **Email within Case 360:** Correspondence-agent suggestion can prefill an unsent draft with a bounded synthetic-only deterministic fallback; it never sends, saves or approves without a separate human action. Draft/approval/Gmail provider-confirmation lifecycle remains as previously implemented.
- **Five-point human financial verification:** Reviewer must explicitly acknowledge original evidence, identifiers, accepted amount/currency, duplicate risks and rule/legal-entity/mock destination before the UI enables independent mock-post authorization. Checklist state is keyed by posting revision and packet digest; changed snapshots require fresh review. The existing backend still requires the independent finance reviewer credential, posting packet reconciliation, revision match and idempotent mock confirmation. No ERP/payment/settlement adapter was added.
- **Gmail fail-closed handling:** An unconfigured OAuth callback origin no longer raises an uncaught URL error; approval/send is still consent-gated.
- **Manual UAT protocol:** `vendor-debit/tests/FIVE-QUESTION-HUMAN-UAT-20261121.md` defines exact five-question 30-second comprehension measurement and cross-tower, role, mobile, posting and communication journeys; it is **not a claim UAT occurred**. `vendor-debit/ROLE-ACCESS-SETUP.md` documents opt-in configuration and limitations.

### Final synthetic CI readback
- **Tested commit:** `0830712ce4b1cebd2f2ed30d40b9afcc12078937`.
- **CI:** [run 44867936026](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44867936026) **SUCCESS**, no failing steps.
- **Build:** 42 JS modules checked, 3 HTML entries validated, Neon TypeScript policy checks passed.
- **Node:** **302 / 302 PASS**, **0 FAIL**, including new role/access and cross-service negative tests.
- **Browser:** **25 / 25 workbench Playwright scenarios PASS** (prior 23 plus persisted task/search and strict Manager persona lock), including five-step mock finance review, case-native correspondence suggestion/draft/approval/send mock, V4 knowledge, cross-tower Case 360 and 390px mobile. Original S1–S5 Chromium, admin/model routing and separate communications/handoff desktop + mobile tests PASS.
- **Headless:** seven deterministic synthetic lifecycle rehearsals PASS.
- **Evidence:** GitHub Actions artifact `14692533502`, accessible from the run artifacts. Browser inspection demonstrates synthetic UI, not production integrations.

### Acceptance status after this pass
| Frozen requirement | Result |
|---|---|
| Two purpose-built work towers and unified canonical Case 360 | SOURCE BUILT / AUTOMATED PASS |
| Five-question case handoff visibly answered, state aware | SOURCE BUILT / AUTOMATED DISPLAY PASS; independent 30-second human UAT OPEN |
| Human-gated mock financial authorization / evidence checklist / idempotent posting | SOURCE BUILT / AUTOMATED PASS; no actual financial posting |
| Case-native inbound/indexed and outbound drafted/approved communication | SOURCE BUILT / AUTOMATED PASS; real Gmail consent/send confirmation OPEN |
| V4 original 55-A5 governed reference | SOURCE BUILT / AUTOMATED PASS; owner validation of hypothetical SOPs OPEN |
| Server role-scope enforcement and role-specific navigation | SOURCE BUILT / AUTOMATED PASS; actual named-user SSO and per-user RBAC OPEN |
| Persistent shared task visibility, indexed Case 360 search | SOURCE BUILT / AUTOMATED MOCK PASS; live target PostgreSQL and concurrent-user UAT OPEN |
| Model/agent feedback and technical diagnostics | SOURCE BUILT / AUTOMATED PASS in synthetic/observable scope; production model quality calibration OPEN |
| SLA / human productivity with actual timestamped operational outcomes | PARTIAL, must not invent metrics absent production data |
| Real 200-user performance / accessibility with assistive technologies / live Gmail / named finance reviewers | EXTERNAL VALIDATION OPEN |

**Release decision:** Source features are ready for review in draft PR #16. They are **not** a declaration that all PRD feature acceptance or live integration gates passed. No Vercel production deployment or PR merge was requested or executed in this increment.


## 2026-11-21 release gate addendum — model assignment and external acceptance
For the exact model-to-agent map, physical Neon `demo` revision 1 / 13-agent readback, serverless Hobby function-count fix, 307/307 Node + 26/26 browser pass, 200-client local-only synthetic load test, and explicit 402 Vercel latest-preview quota block, see [RELEASE-GATE-EVIDENCE-20261121.md](RELEASE-GATE-EVIDENCE-20261121.md). GitHub CI: [44887909365](https://github.com/Darshan-ukey/execution-demo-environment/actions/runs/44887909365). These results **do not** close real Gmail OAuth/provider test, target deployed API readback, named-user SSO/region-vendor RBAC, 200-live-user throughput, independent 30-second five-question UAT, human assistive-tech accessibility review, or approved real vendor rule accuracy. The prior READY preview corresponds to an earlier commit; current deployment attempt was blocked by the daily API deployment quota. PR #16 remains unmerged and production unchanged.


## Gmail mailbox gate evidence — 2026-11-21
Owner confirmed `darsh.testmail@gmail.com` and the earlier Google Cloud OAuth setup. The OAuth client credentials and read/send scopes were already configured in Vercel Production. `GMAIL_ALLOWED_MAILBOX=darsh.testmail@gmail.com` was added to Vercel Production/Preview/Development as an encrypted environment variable and verified by key/target readback. The inspected Neon target still has zero Gmail connections, zero OAuth state records and zero demo-workspace email messages. **Mailbox authorization/provider integration remains OPEN**, not because Google Cloud OAuth needs recreation, but because no refresh token has been persisted in this environment and the updated configuration requires a deployment. The newest deployment was blocked by Vercel's Hobby daily API deployment quota. See [RELEASE-GATE-EVIDENCE-20261121.md](RELEASE-GATE-EVIDENCE-20261121.md). Never ask the owner to paste a password, OAuth secret or token.
