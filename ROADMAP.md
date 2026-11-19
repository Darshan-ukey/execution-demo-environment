# Roadmap and Delivery Gates
**Baseline:** Vendor Debit agentic prototype NOT STARTED; prior work was discussion/planning only.
## P0 — Ingram demonstration (first)
Gate 0: Review agreed Vendor Debit approach and any available reference HTML. No agentic implementation exists yet; establish a buildable demo specification before development.
Gate 1: Establish site-validation pack, reference process and 2–3 high-value contrasting demo scenarios.
Gate 2: Implement lightweight agentic runtime with deterministic rule checks, mock ERP, human approvals and traceable case history.
Gate 3: Build presentation-ready UI, scripted walkthrough, failure/recovery paths and fallback offline mode.
Gate 4: Test with synthetic cases; label all assumptions; refine with site feedback; demonstrate on Wednesday (date to confirm).

## P1 — Shared execution compatibility layer
Define versioned knowledge/handoff contract, tool profile registry, mapping validator, negative tests and evidence manifest. Reuse the Vendor Debit environment, not a second platform.

## P2 — Atlas integration (after Ingram milestone)
Consume Atlas LTL/Ocean knowledge packages; map against agentic/BPM/RPA/digital twin contracts; publish readiness evidence for Atlas certification. Atlas UI integration occurs in its separate branch, not here.

## Explicit non-goals for P0
No full ERP integration, no enterprise RPA/BPM/digital twin engine build, no live transactions, no production certification, no rewrite of Atlas Wave 3.
