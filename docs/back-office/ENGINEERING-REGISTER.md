# Back Office governed engineering register
Date: 2026-12-16. Candidate baseline 1797d7652ed5842a9417885ac8549a6855709e26 (552 native tests, legacy + FO Chromium and integrated representative PostgreSQL PASS). Existing FO register, BO-D01–09, LC-D01–14, LC-S01–10 and capability register remain controlling. This is a bounded extension, not replacement. Source-specific crosswalk and test oracles remain restricted outside this public repository.

## Owner direction
Reuse vd_ops and public case ledger, not a separate runtime or physical DB. Intervening external business operations are independent fictional input records only; no extra workbench, team simulation, live third-party integration or presentation feature. Existing six workbenches and financial gates remain. Accept source-derived workflow routes and hold unconfirmed policies. FO verified load is not an instruction to generate a claim. Allow independent existing claim or payment entry and many-to-many relationships. Keep all EXT-01–07 OPEN/deferred. Preserve original FO and DB gates; no normal demo activation.

## Engineering tasks
| ID | Bounded disposition | Status | Exit evidence/dependency |
|---|---|---|---|
| BO-00 | VERIFY prior prepared BO/collection/dispute/financial components and candidate baseline | VERIFIED (scoped audit) | Existing BO/recovery and shared UI inspected; fresh additive migration and existing application regression PASS; BO runtime-specific edits still open |
| BO-01 | RECONCILE source procedure, screenshots, RACI/SIPOC and existing BO-D/LC | VERIFIED (document coverage) | B01–52, IB01–08 and 11 unresolved groups; restricted crosswalk checked against DTP |
| BO-02 | DEFINE representative scenario contracts, input records, actions, independent expected outputs and negatives | IN_PROGRESS | Six candidate patterns BC01–06, 20 test oracles; exact fixture/field pack and selection open |
| BO-03A | EXTEND existing operational schema with transaction evidence, claim/payment/allocations and recovery/approval references | IMPLEMENTED (catalog verified) | 13 additive tables, 43 total, no unvalidated constraints; isolated install and fresh disposable PostgreSQL CI PASS |
| BO-03B | Seed only needed fictional independent records, including existing claim and payment-first paths | IN_PROGRESS | Minimal independent generic seed and readback, fresh migration and non-destructive reference clone PASS; full scenario fixtures open |
| BO-03C | REUSE reference lookups, independently resolve event/claim/payment/credit/ownership and revisions | IN_PROGRESS | Real SQL source-to-claim/payment/fund readback passed; production-neutral reusable adapter not yet wired |
| BO-03D | EXTEND operational adapter, transaction idempotency and independent read-back for BO/downstream | OPEN | Source/authority validation, human financial gate, actual isolated DB transactions |
| BO-03E | VERIFY relational integrity, amount conservation, replay, duplicate, restart and reset | OPEN | Existing DB-01–10 plus BO transaction oracles |
| BO-04 | EXTEND conditional rule catalogue and deterministic controls; source origin, evidence completeness, claim admission, exact line math, allocation and exception decisions | OPEN | BO-01/02/03; policy revisions; no invented thresholds |
| BO-05 | EXTEND existing role configuration for required BO specialists only; prompt/model settings, typed contracts, trace, replay | OPEN | Reuse existing admin and FO contracts; no independent authority in model |
| BO-06 | EXTEND existing intake/orchestration, routing, holds, follow-up, review and resume | OPEN | Use existing claim/payment/reference paths and current authorized intake boundary; no new mailbox commitments |
| BO-07 | EXTEND common Back Office workbench plus existing downstream benches only as needed | OPEN | Scenario-specific applicability, source data and evidence alongside one final Submit |
| BO-08 | WIRE existing lifecycle transaction gate and routing to new adapter, replace operational stage-1 blanket hold only after validated independent evidence | OPEN | BO-03D/04/06; prevent legacy synthetic claim or credit bypass |
| BO-09 | EXTEND Case 360 actual per-subtask inputs/results, decision and receipt history | OPEN | Existing public ledger; no parallel task system |
| BO-10 | EXTEND existing isolated replay/agent admin tests to new model subtasks; deterministic controls tested with fixtures | OPEN | No duplicate transaction or send; old/new output comparison |
| BO-11 | VERIFY focused BO/connected regression, source crosswalk, tests and exact revision | OPEN | Preserve FO gates and all DB controls, additional BO gates below |
| BO-12 | PREPARE isolated preview and release evidence, no promotion | OPEN | External gates and owner approval remain open |

## Additional BO acceptance gates
BG01 independent claim/payment/transaction origin; BG02 correct programme/entity/reference and line identity; BG03 net eligible claim vs independent source where applicable; BG04 complete payment evidence and explicit missing/pending state; BG05 exact quantity and signed amount reconciliation; BG06 duplicate-safe many-to-many allocations and fund conservation; BG07 only validated residual eligible for recovery; BG08 approved route-specific evidence/approval controls before financial decision; BG09 persisted independent transaction verification and appropriate queue; BG10 traceable human/AI actions with no unsupported automated closure. Existing FO 15 and DB 10 gates not waived.

## Execution order
BO-00/01 then BO-02 scenario/field contracts; additive neutral BO-03A may proceed in parallel, with only minimal seed pending scenario oracles. BO-03B/C/04 then adapters and agent roles; existing UI and lifecycle wiring consume same contracts. Resume unresolved FO engineering in dependency order, do not restart FO. Never mark verified on documentation or mock evidence. At each material checkpoint record exact revision, evidence, limitations and gate status. No live provider/mail, real vendor recipients, production changes or normal demo policy activation until existing deferred gates are resolved.

## 16 December initial checkpoint
[Audit, reconciliation, scenario and schema receipt](BO-00-03-CHECKPOINT.md). B01–52, IB01–08, 11 unresolved groups; six candidate BO patterns and 20 planned oracles. Existing database extended on isolated branch: 13 new tables, 43 total, no unvalidated constraints; independent generic seed/read-back passed. No financial actions or active programmes. BO-02 in progress (exact scenario inputs, field applicability and expected outputs); BO-03B/C/04 next. Existing runtime hold retained and no UI/team simulator. No native candidate regression run yet for this migration/seed. EXT-01–07 remain open.

## Outstanding FO closure boundary — 16 December
[FO outstanding engineering receipt](../front-office/FO-OUTSTANDING-ENGINEERING-CHECKPOINT.md). BO schema/seed fresh disposable PostgreSQL tests and non-destructive clone PASS in exact candidate ad86a5a1 (run 49777905511, 562/562 native, both browser suites). No BO runtime edit or progression of BO-02; remain at candidate scenario/field contract stage. FO residual acceptance and seven external holds retained. No new team simulator or production work.

## FO convergence — 16 December
[FO remaining acceptance receipt](../front-office/FO-REMAINING-ACCEPTANCE-CHECKPOINT.md). Exact candidate 1716d3dc, CI 49790628724: 564/564 native, both Chromium suites and parity PASS, 84/84 typed source-derived variants plus isolated lookup/transaction/recovery tests. Bounded independent FO work ready for convergence; all live and cross-workbench acceptance gates remain open. **Resume BO-02** candidate fixture/field contracts, then BO-03B/C/04; no additional team simulator, no normal demo activation. Existing BO runtime hold retained. No BO work-package implementation status changed by this checkpoint.
