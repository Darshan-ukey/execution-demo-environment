# Product Requirements — Ingram Vendor Debit Demo Instance
Version: 1.0 | 2026-11-19 | Status: REQUIREMENTS BASELINE — NOT IMPLEMENTED
Owner intent: working synthetic demonstration for Ingram site visit next week; validate on site before presenting rules as Ingram policy.

## 1. Objective and success
Demonstrate whether Capgemini-managed Vendor Debit operations can be automated fully or partly using deterministic controls, bounded AI assistance, workflow orchestration and human-in-the-loop (HITL). Measure potential productivity against the discussed **52% productivity-improvement target**, without claiming validated savings. The product is an executable demonstration, not a learning-only HTML model or production ERP integration.

## 2. Scope and boundary
IN: (1) identify debit trigger/opportunity, (2) validate eligibility and supporting records, (3) calculate/create simulated debit claim, (4) submit/track vendor response, (5) investigate dispute, correct/resubmit/escalate, (6) operationally resolve or leave open with reason, (7) generate AP-ready handover.
OUT: AP invoice reconciliation, AP ledger clearing, payment/offset execution, actual settlement, production ERP posting, production certification. AP is a downstream consumer and may send acknowledgment/status, but its work is not executed in this demo.
Operational closure and financial settlement are separate states. A case can be handed over to AP while still financially unsettled.

## 3. Working business context — validation required
- Ingram buys technology products from OEMs and distributes to channel partners. Debit triggers may include shortage, pricing, return/defect, commercial program and other contract-eligible events.
- Team is described as APAC + EMEA, approximately **200 people total**. EMEA reportedly receives more disputes; whether this means count or rate is UNKNOWN.
- Assignment can be by geography/country or by vendor; ownership precedence and cross-border vendor coverage UNKNOWN.
- Debit rules, evidence and escalation can vary by vendor, geography, claim type and agreement.
- IMEI mismatch is a known discussion example, but the exact source-of-truth hierarchy and OEM policies are UNKNOWN.
Classify all configured examples as SITE_CONFIRMED, DOCUMENTED_REFERENCE, ASSUMED or SYNTHETIC. Do not represent sample policies as actual Ingram rules.

## 4. Core operating model
Shared case ID and transaction history across two work towers:
A. Vendor Debit Operations: detect → validate → calculate → prepare/approve → create/post (simulated) → submit → track.
B. Vendor Dispute & Resolution: ingest vendor response → classify → investigate → match evidence → decide → HITL or correct/resubmit → record vendor outcome.
Boundary output: AP handover package with claim/debit reference, OEM, country, currency, original/accepted/disputed amounts, response status, evidence manifest, operational disposition, open balance and handover timestamp. No AP reconciliation logic.
The workflow must support parallel work, partial acceptance, multiple dispute cycles, reopen, timeout and pending evidence; not only a linear happy path.

## 5. Functional requirements (priority P0=demo essential; P1=next)
| ID | Priority | Capability | Acceptance criterion |
|---|---|---|---|
| VD-01 | P0 | Operations cockpit | Filter backlog by APAC/EMEA, country, vendor, claim type, owner, state, aging and value |
| VD-02 | P0 | Intake | Load synthetic PO/invoice/receipt/return/claim and vendor response; normalize case fields |
| VD-03 | P0 | Trigger detection | Identify shortage, eligible return or pricing discrepancy from configured sample data; show trigger evidence |
| VD-04 | P0 | Eligibility & calculation | Validate mandatory evidence, duplicates, quantities, identifiers, agreement eligibility and claim value deterministically |
| VD-05 | P0 | Debit preparation | Create versioned simulated debit memo, status and reference; prevent duplicate issuance |
| VD-06 | P0 | Vendor interaction | Simulate submission, acknowledgment, acceptance, partial acceptance, rejection, and response ingestion |
| VD-07 | P0 | Dispute investigation | Reconcile IMEI/serial/SKU, PO, invoice, goods receipt, return and vendor references; show mismatches and missing evidence |
| VD-08 | P0 | Resolution options | Support correct/resubmit, uphold claim, request evidence, escalate, reverse/cancel if authorized, and leave open |
| VD-09 | P0 | Human review | Pause on insufficient evidence, conflicting identifiers, material adjustment or restricted action; record reviewer decision |
| VD-10 | P0 | AP handover | Produce exportable AP-ready package and mark handover state; never simulate AP clearing as Vendor Debit work |
| VD-11 | P0 | Multi-region/vendor configuration | Maintain APAC/EMEA, countries, vendors, claim types, agreements and effective-dated rule versions |
| VD-12 | P0 | Rule resolution | Determine applicable rule by country, vendor, claim type, agreement and effective date; detect conflicting/missing rules and escalate |
| VD-13 | P0 | Assignment/routing | Support country-owned and vendor-owned queues with explicit precedence, override and reassignment trace |
| VD-14 | P0 | Workflow/state engine | Validated state transitions, retries, reopen, partial approvals, idempotency and exception handling |
| VD-15 | P0 | Agent/tool trace | Show model/tool, rule, inputs, outputs, evidence, confidence/uncertainty, actor and state transition per step |
| VD-16 | P0 | Productivity measurement | Capture case type, manual baseline, automated processing, human effort, rework and weighted case mix; regional and total view |
| VD-17 | P0 | Secure AI gateway | Server-side optional OpenRouter integration; strict structured outputs, bounded prompts and offline deterministic fallback |
| VD-18 | P0 | Demo control | Reset/replay synthetic cases; stable scripted and interactive modes, clear simulation banner |
| VD-19 | P1 | Vendor performance | Analyze dispute incidence, aging, resolution and repeat causes by vendor/region |
| VD-20 | P1 | Rule administration | UI to edit/test draft rules and approvals without code changes, with versioning |
| VD-21 | P1 | Role-based access | Investigator, vendor specialist, supervisor, administrator; role checks for sensitive actions |
| VD-22 | P1 | Multi-model routing | Assign separate permitted models to extraction, interpretation and drafting; fallback per task |
| VD-23 | P1 | Integration adapters | Export/import API contract for future ERP/vendor portal/AP, not live integration |

## 6. Rule architecture and control requirements
Rule resolution dimensions: region, country, vendor/OEM, claim/debit type, agreement, transaction/effective date, currency, threshold and exception type. Define precedence explicitly; never assume a simple region→vendor hierarchy. Unknown or contradictory policy blocks automated approval.
Rules cover eligibility, evidence completeness, duplicate detection, IMEI matching, shortage quantity, price/tolerance, time limits, financial thresholds, vendor response deadlines, authority, assignment and escalation.
Critical calculations and matching are deterministic. LLM may classify unstructured communications, summarize evidence, propose root causes and draft replies, but may not invent source records, decide unsupported monetary entitlements or bypass approval.
All actions require provenance and immutable audit history; simulated posting must be labeled MOCK. Idempotency keys prevent duplicate simulated debit creation. Keep credentials server-side only; synthetic/anonymized data only.

## 7. Required demo screens
1. Operations cockpit: region/country/vendor backlog, volumes, dispute rates, aging and owner queues.
2. Case 360°: linked trade documents, transaction, claim, vendor response, evidence and financial exposure.
3. Debit processing: trigger, eligibility checks, calculation, memo creation and vendor submission.
4. Dispute workbench: mismatch investigation, reason codes, evidence, recommendation and response.
5. HITL & routing: assigned country/vendor queue, approval, override, resume and escalation.
6. Execution inspector: workflow timeline, state before/after, rules, tools/agents and evidence.
7. AP handover: accepted/disputed/open amounts, package export and handover status (no AP work).
8. Productivity simulator: case mix, baseline AHT, residual manual time, automation rate and 52% improvement sensitivity.
9. Configuration (minimal P0 read-only; editing P1): region/vendor/country/rule matrix and precedence.

## 8. Demo scenarios — all run on the same engine
S1 — Straight-through shortage debit: ordered/invoiced 100, received 95; evidence verified; claim calculated and submitted; vendor accepts; operational closure and AP handover. No AP reconciliation.
S2 — IMEI dispute: return-related debit rejected for IMEI mismatch; retrieve device and return evidence, identify conflicting identifier, route to reviewer if unresolved, correct/resubmit or retain open; vendor outcome and AP handover.
S3 — Partial acceptance: vendor accepts part of claim; record accepted and disputed amounts, keep residual open, issue partial AP handover without falsely closing outstanding value.
S4 — Vendor/country variation: same underlying debit under two synthetic vendor/country configurations yields different required evidence, assignment and approvals; explain applied rule versions.
S5 — Negative control: duplicate debit or missing/conflicting agreement blocks creation; demonstrate audit and safe recovery.
Scenarios are illustrative, not verified OEM policies.

## 9. Productivity and economic logic
Primary population: Vendor Debit team work only (exclude AP labor). Segmentation: APAC/EMEA → country/vendor → debit type → straight-through/disputed/exception → effort and volume.
Capture manual AHT per stage, number of touches, rework, dispute cycle count, automated compute time, residual human effort, review rate and error rate.
Show baseline hours = Σ(volume × baseline manual effort); future hours = Σ(volume × residual human effort + applicable support/rework effort). Productivity gain = (baseline output/hour to future output/hour) − 1. A 52% productivity increase corresponds to ~34.2% labor-hour reduction at unchanged throughput/mix; these are not interchangeable metrics.
No validated 52% claim without actual volume/effort, quality and case-mix data. Distinguish EMEA higher dispute *count* from higher dispute *rate*.

## 10. Data entities
Region, Country, Vendor, VendorAgreement, RuleSet/RuleVersion, ClaimType, TradeTransaction, PO, Invoice, GoodsReceipt, Return, DeviceIdentifier/IMEI, DebitClaim, DebitLine, VendorResponse, Dispute, Evidence, Assignment, Approval, CaseEvent, SimulatedERPAction, APHandover, EffortObservation.
Each case must have stable IDs, currency, timestamps, source provenance, status, and explicit UNKNOWN where applicable.

## 11. Nonfunctional requirements
Deployable lightweight web application (candidate Vercel); optional server-side OpenRouter API; no local OpenRouter install. Deterministic demo fallback if model/API/network unavailable. Do not commit secrets. Repeatable seeded synthetic data, reset function, tests for happy path and negative paths. No real external posting. UI visibly distinguishes simulated records from actual Ingram facts.

## 12. Site-validation gates
Confirm actual scope/ownership; team headcount and APAC/EMEA split; country/vendor assignment model and override; vendor-country rule precedence; top debit types and dispute reasons; EMEA dispute count vs rate; source-of-truth systems for IMEI and receipt; vendor approval/partial settlement paths; exact AP handover fields; manual volume/AHT by stage; data access and demonstration permissions. Update configurations only after evidence is supplied.
Gate A: requirement baseline agreed. Gate B: synthetic end-to-end tests pass. Gate C: site facts validated and deltas documented. Gate D: demonstration approved. None are claimed passed in this document.

## 13. Delivery priority
Build order: shared data/state and rule model → S1 debit creation → S2 dispute/HITL → S3 partial outcome/AP handover → S4 regional/vendor rule variation → dashboards/productivity → S5 negative controls → tests/rehearsal.
Explicitly defer real ERP/AP integration, enterprise BPM/RPA, full contract ingestion and Atlas certification. Atlas compatibility remains a later independent workstream.
