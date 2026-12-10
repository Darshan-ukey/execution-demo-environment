# Human / AI lifecycle workbench — self audit and improvements

Reviewed 10 December 2026. Scope: the isolated ten-scenario, 30-case front-end prototype. This review checks source and interaction/state logic, not live financial systems or actual AI execution.

## Findings and changes

| Finding | Priority | Action in this increment |
|---|---|---|
| Reviewer sees fields but lacks a concise handoff brief | P0 | Added why attention is needed, completed agent work, the decision needed and what happens next |
| Assisted/touchless mode does not distinguish temporary review from taking control | P0 | Added explicit take-over/return-to-AI controls; takeover pauses automated progression |
| Review can only approve, without rejecting an unsafe proposal | P0 | Added return-for-rework with mandatory rationale, guarded correction/resolution and fresh validation |
| Every field competes equally for reviewer attention | P0 | Added exception-only view while retaining complete field access and NA states |
| A reviewer cannot locate a value quickly in the source | P0 | Added per-field source locator; highlights a matching email value or directs reviewer to reference evidence |
| Personal queue headline counts include the whole team | Defect | Counts now reflect the assigned queue/stage; supervisor totals remain team-wide |
| Human event attribution can use the case assignee instead of the acting persona | Defect | Validation, correction, submission and reassignment use the acting demo persona |
| Supervisor view shows volume but insufficient intervention context | P0 | Added blocked/flagged work, human takeovers and follow-up-due counts; priority/age ordering and next action in rows |
| Teammates cannot leave contextual internal notes | P1 | Added notes with rationale and acting persona in the persistent case history; not external email |
| Scenario-library navigation can show inconsistent identity labels | Defect | Supervisor/persona labels now update when browsing all vendor cases |

All controls above are browser-local demonstration logic. Supervisor metrics derive from the same local cases/events; follow-up thresholds and aging remain illustrative demo values, not real Ingram SLAs.

## Product patterns used

- Salesforce Agentforce supervisor fields expose AI flags, monitoring, summaries and transfer to a representative. Applied as intervention-focused supervisor triage and a visible human-control action.
  https://help.salesforce.com/s/articleView?id=service.omnichannel_supervisor_ai_agents_tab_fields.htm&language=en_US&type=5
- Intercom Fin separates a human approval/contribution, after which the procedure resumes, from taking over, which stops the AI. It records reviewer answers and supports timeout/escalation. Applied as explicit control transfer, reasoned rework and context-preserving resume. Full timeout automation remains pending.
  https://www.intercom.com/help/en/articles/14468561-human-in-the-loop-approvals-for-fin-procedures
- Intercom conversation summaries capture prior work when handing over to teammates. Applied as a compact reviewer brief grounded in recorded case events rather than another generic chatbot panel.
  https://www.intercom.com/help/en/articles/15209304-ai-issue-summary-vs-ai-conversation-summary
- Front distinguishes automated handling from teammate assistance and describes agents preparing data/calculations/drafts for human review. Applied as a prepared-work experience with inspectable evidence and decision controls.
  https://help.front.com/en/articles/4890624

These are adapted interaction patterns, not copies of the platforms or claims of equivalent enterprise capabilities. No commercial performance comparison is inferred.

## Verification

21 Node tests pass. New coverage includes takeover preventing AI progression, return preserving case identity, rejection/resolution/revalidation, closed-case protection, handoff brief, exception view, source highlighting and queue-scope metrics. Existing checks continue to cover all 30 lifecycle outcomes, arithmetic, clarification, financial gates, snapshots and browser-local reload through a DOM/action harness.

Standalone HTML regenerated from the same source modules. Actual browser visual/interactivity review remains pending because the available local browser wrapper has no executable and the Playwright browser download was denied HTTP403. DOM-harness rendering is not claimed as Chromium verification. No live-provider, Gmail or database acceptance is added by this increment.

## Still missing, in delivery order

1. **Visual and user review:** actual desktop/mobile rendering, keyboard/focus flow and a timed reviewer comprehension test. Check density of the new handoff card and source pane together.
2. **Data correctness beyond prepared fixtures:** shared typed field schemas, independent rules, prior-claim netting, true multi-line invoices and credit allocation, explicit currency/rounding contracts and program-version dependencies.
3. **Connected execution:** real source/model/tool outputs, durable worker leases, retries, idempotent side effects, safe pause/resume and database-backed approvals. Client-side control is not server authority.
4. **Work management depth:** configurable business hours, actual elapsed work/wait time, reminder/escalation rules, task claim/concurrent editing and notification inbox. Current aging is fixed fictional data.
5. **Governance:** actual identity/authorization, reviewer separation, immutable server history and evidence retention. Persona selection is a demo affordance.
6. **Quality feedback:** score an agent recommendation and identify prompt/rule corrections; do not portray one-click feedback as autonomous retraining.

For the BU-head presentation, priorities 1–3 support credibility and reliability. Advanced analytics, chat assistants and a generic workflow builder should not displace complete case journeys or prepared human decisions.
