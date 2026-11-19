# Project Notes — Context Preservation
Recorded 2026-11-19. This repository is deliberately independent of the Atlas product repository.

## Status correction (owner confirmed 2026-11-19)
**Vendor Debit agentic development has NOT started.** All agent roles, rules, mock ERP, workflow scenarios, UI, integrations, tests and demonstrations remain to be designed and built. Prior conversations established approach and requirements only. Do not infer implementation from references to learning-studio versions.

## Ingram deadline and scope
The user will visit Ingram next week and wants a working Vendor Debit agentic demonstration. Before the visit, assemble a prototype using available reference knowledge and simulated cases. Refine with Ingram operations input on Monday/Tuesday and demonstrate on Wednesday (confirm exact dates and logistics before scheduling). The earlier Vendor Debit learning-studio HTML was discussed as a reference; do not treat it as a completed Vendor Debit agentic prototype or as verified implementation. V4 was proposed, not verified as delivered. Confirm any reference artifact before use.

The objective is to show whether Vendor Debit can be automated fully or partly with HITL and controls, not to sell the construction of an agentic platform. Keep scenarios bounded, show rules, variations, escalations, evidence and manual interventions. Separate facts confirmed by Ingram from reference assumptions.

## Vendor Debit knowledge architecture
A. Process Understanding Model: what happens, why, actors, systems, sequence, money movement and process variations.
B. Execution-Ready Knowledge Model: activity-specific input/output, rules, controls, authority, validation, escalation, evidence, handoff and audit requirements.
C. Site Validation Pack: precise questions/evidence needed to turn a reference model into Ingram's actual process.
One logical Vendor Debit end-to-end process is the learning/execution spine. APQC/SCOR DS/finance references are crosswalks, not the primary hierarchy.

## Atlas parallel-track decisions (future integration)
- No repeat reconciliation: reuse already completed Wave 3 asset evidence and checkpoints.
- Atlas frontend work must use isolated copy/branch and preview, not modify live until approved.
- Integrate existing OKv2, Canvas V2, LTL domain depth, Work Decomposition (Admin/Public separation), partly built Ocean, Ask Atlas and Inspector.
- Expand LTL to at least five connected processes demonstrating distinct knowledge capabilities (documentation/data, decisions/variations, exception/control definitions, cross-functional handoffs, financial/commercial). Exact process selection pending against existing 27-process universe.
- Atlas MVP can use structured files/JSON and lightweight APIs; maintain one storage-neutral knowledge contract shared with Wave 3.
- Wave 3 permanent universal architecture and PostgreSQL work continues independently.
- Execution readiness is tool-specific, evidence-backed certification **within Atlas**; receiving execution tool remains external.
- Tool families: agentic AI, desktop RPA, BPM/workflow, digital twin, human work management and enterprise applications. No paid licences required for demo, no live task execution.
- Later test Vendor Debit as cross-domain case and LTL/Ocean as Atlas knowledge sources.

## Readiness definitions
Knowledge-ready: complete required definitions, with provenance.
Tool-mappable: mandatory fields map to a named tool/category contract with gaps recorded.
Simulation-validated: independent harness consumes package and passes representative tests.
Production-ready: only after real environment, permissions, security, integration and operational tests; never inferred from mock demo.

## Design guardrails
Versioned tool-independent handoff package; explicit missing/unknown values; deterministic rules; no unbounded autonomous actions; traceability; isolated demo data; no secrets; no invented certification results; no false claims about Ingram's actual process.
