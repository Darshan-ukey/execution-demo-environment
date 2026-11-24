# Execution Lab — Platform Product Requirements
Version: 1.0 | 2026-11-24 | Status: OWNER-ALIGNED PRODUCT DIRECTION; IMPLEMENTATION NOT AUTHORIZED
Companion: [Vendor Debit PRD v1.3](PRODUCT-REQUIREMENTS-VENDOR-DEBIT.md).

## 1. Vision and scope
Combine n8n-style visual workflow configuration with enterprise case management, multi-agent orchestration, human work management, digital twin, operational governance and system integration. Convert detailed process documentation into a working, governed agentic prototype predominantly through configuration. Execution Lab is independently usable; Atlas is a potential upstream knowledge provider, not a prerequisite. No claim is made that Atlas currently emits a compatible executable package.

Ingram back-end Vendor Debit remains the immediate demonstration priority. Its existing PRD governs current delivery. No wholesale rewrite, deployment, migration or new development is authorized by this document. During subsequent approved refinements, progressively separate reusable platform functions from domain configuration. Preserve existing behavior, tests and evidence. Front-end promotional program management and AP reconciliation remain outside the current demo.

## 2. Architecture and principles
Sources (swimlanes, SOPs, manual design, future Atlas import) → Process Design Studio → versioned execution package → execution engine → operational workbench and telemetry.
- AP-01 Separate intake from processing; all channels converge on the applicable case workflow.
- AP-02 Swap entire execution packages, not merely agents or prompts.
- AP-03 Keep case lifecycle, orchestration, human tasks, audit, queues, monitoring and integration framework reusable.
- AP-04 Use deterministic components for exact calculations and mandatory controls; bounded AI for interpretation and reasoning.
- AP-05 Preserve source provenance, explicit unknowns, human accountability and approval gates.
- AP-06 Separate customer bindings and credentials from portable definitions.
- AP-07 Incremental extraction, regression protection and no unsupported production-readiness claims.

## 3. Functional requirements
P0 denotes foundational target-platform capability, NOT immediate Ingram demo scope; P1 denotes subsequent expansion. All requirements are planned, not verified.

### Process Design Studio
| ID | Priority | Requirement |
|---|---|---|
| EL-DS-01 | P0 | Import detailed swimlanes, flowcharts, SOPs, narratives and structured definitions. |
| EL-DS-02 | P0 | Extract activities, actors, systems, inputs, outputs, dependencies and decisions. |
| EL-DS-03 | P0 | Extract rules, calculations, validation checks, exceptions and escalation paths. |
| EL-DS-04 | P0 | Detect missing, ambiguous or contradictory information. |
| EL-DS-05 | P0 | Ask targeted clarification questions; block activation on unresolved mandatory requirements. |
| EL-DS-06 | P0 | Trace each generated node, rule and agent to source evidence and approved clarifications. |
| EL-DS-07 | P0 | Generate an editable visual workflow and proposed multi-agent design inside Execution Lab. |
| EL-DS-08 | P1 | Support multiple process variants and customer procedures. |

### Visual workflow builder
| ID | Priority | Requirement |
|---|---|---|
| EL-WF-01 | P0 | Interactive node-edge canvas with zoom, pan and readable labels. |
| EL-WF-02 | P0 | Drag, add, remove and connect nodes visually. |
| EL-WF-03 | P0 | Configure conditional branches and decision outcomes. |
| EL-WF-04 | P0 | Support sequential and parallel execution. |
| EL-WF-05 | P0 | Node properties panel for rules, agents, tools, prompts, models and system bindings. |
| EL-WF-06 | P0 | Inspect and map typed node inputs and outputs. |
| EL-WF-07 | P0 | Configure human tasks, approvals and escalations. |
| EL-WF-08 | P0 | Configure retry, timeout, wait and exception paths. |
| EL-WF-09 | P0 | Validate graph connectivity, schemas, permissions and required configuration. |
| EL-WF-10 | P1 | Reusable subprocesses and nested workflows. |
| EL-WF-11 | P1 | Swimlane views by role, agent, system or organization. |
| EL-WF-12 | P1 | Visual live and historical execution paths with node results. |

Node catalog: trigger, extraction, AI agent, deterministic rule, validation, calculation, decision, connector, human task, approval, communication, wait, subprocess, exception, output, end. Explicit pass/fail/unknown paths; never assume every activity needs AI. Visual edits must change the actual executable definition, not merely a diagram.

### Multi-agent design
| ID | Priority | Requirement |
|---|---|---|
| EL-AG-01 | P0 | Recommend agent responsibilities from workflow. |
| EL-AG-02 | P0 | Identify deterministic alternatives to AI. |
| EL-AG-03 | P0 | Generate editable instructions and task definitions. |
| EL-AG-04 | P0 | Define typed inputs, outputs and completion criteria. |
| EL-AG-05 | P0 | Bind knowledge, rules and evidence sources. |
| EL-AG-06 | P0 | Configure allowed tools and system permissions. |
| EL-AG-07 | P0 | Independently configure model/provider per agent. |
| EL-AG-08 | P0 | Define uncertainty, escalation, prohibited actions and guardrails. |
| EL-AG-09 | P0 | Test agents independently and in workflow. |
| EL-AG-10 | P1 | Agent version history. |
| EL-AG-11 | P1 | Reusable agent templates and capabilities. |
| EL-AG-12 | P1 | Evaluate performance and recommend reviewed improvements. |

Agent contract: identity, role, task, prompt/model version, typed I/O, knowledge/rule references, permitted tools, validation, confidence and escalation, retry/failure behavior, evidence and approval status. No autonomous permission expansion or rule modification.

### Swappable execution packages
| ID | Priority | Requirement |
|---|---|---|
| EL-PK-01 | P0 | Create packages in Design Studio. |
| EL-PK-02 | P0 | Import/export via documented versioned contract. |
| EL-PK-03 | P0 | Validate completeness, compatibility and dependencies. |
| EL-PK-04 | P0 | Independently version packages. |
| EL-PK-05 | P0 | Activate a supported process without core code changes. |
| EL-PK-06 | P0 | Bind customer systems and credentials separately. |
| EL-PK-07 | P0 | Pin each case to its approved package version. |
| EL-PK-08 | P1 | Controlled updates and rollback. |
| EL-PK-09 | P1 | Multiple active packages with isolated configurations. |
| EL-PK-10 | P0 | Prevent unauthorized modification of active packages. |

Package manifest includes identity/version/owner/compatibility; workflow graph and variants; case schema including transaction lines; intake mappings and correlation; agent definitions; rules and calculations; knowledge and provenance; evidence/validation; human task forms and assignment; approvals and controls; connector requirements; outputs and closure; queues/SLA/metrics; UI configuration; test fixtures and expected outcomes. Secrets and live customer data are excluded. Draft → validated → tested → approved → active → retired; in-flight cases remain pinned unless explicitly migrated under control.

### Execution engine
| ID | Priority | Requirement |
|---|---|---|
| EL-EX-01 | P0 | Execute approved workflow definitions. |
| EL-EX-02 | P0 | Persist case and workflow state. |
| EL-EX-03 | P0 | Invoke agents, rules and connectors. |
| EL-EX-04 | P0 | Conditional and parallel processing. |
| EL-EX-05 | P0 | Record node-level results and evidence. |
| EL-EX-06 | P0 | Route unresolved work to humans. |
| EL-EX-07 | P0 | Resume after human intervention at the correct stage. |
| EL-EX-08 | P0 | Retry and safely recover from failure. |
| EL-EX-09 | P0 | Idempotency for consequential actions. |
| EL-EX-10 | P0 | Enforce mandatory authorization gates server-side. |
| EL-EX-11 | P1 | Scheduled and event-driven execution. |
| EL-EX-12 | P1 | Transaction and batch-level execution. |
| EL-EX-13 | P0 | Simulation and dry-run without live side effects. |

### Universal case management
| ID | Priority | Requirement |
|---|---|---|
| EL-CM-01 | P0 | Manual, email, file, API, portal and system-generated intake. |
| EL-CM-02 | P0 | Normalize into common case lifecycle independent of channel. |
| EL-CM-03 | P0 | Configurable case types and schemas. |
| EL-CM-04 | P0 | Multiple documents, messages and transactions per case. |
| EL-CM-05 | P0 | Duplicate detection and case correlation. |
| EL-CM-06 | P0 | Queues, assignment, ownership and prioritization. |
| EL-CM-07 | P0 | Complete case history and evidence. |
| EL-CM-08 | P0 | Configurable Case 360 views. |
| EL-CM-09 | P0 | SLA, ageing and dependency tracking. |
| EL-CM-10 | P1 | Parent-child cases and transaction lines. |
| EL-CM-11 | P0 | Reopen and controlled closure. |

### Human operations workbench
| ID | Priority | Requirement |
|---|---|---|
| EL-HU-01 | P0 | Assigned and available human work. |
| EL-HU-02 | P0 | Complete case and transaction history. |
| EL-HU-03 | P0 | Actual agent actions, results and evidence, distinguished from planned tasks. |
| EL-HU-04 | P0 | Explain intervention reason and outstanding decision. |
| EL-HU-05 | P0 | Correct evidence and capture missing information. |
| EL-HU-06 | P0 | Validate, approve, reject or override within authority. |
| EL-HU-07 | P0 | Record human rationale and evidence. |
| EL-HU-08 | P0 | Resume appropriate workflow stage. |
| EL-HU-09 | P0 | Configurable process-specific work forms. |
| EL-HU-10 | P0 | Role authorization and segregation of duties. |

Do not require humans to repeat completed automated work except where a control requires revalidation. Ingram retains mandatory human financial posting authorization and mock-only financial posting.

### Operational intelligence
| ID | Priority | Requirement |
|---|---|---|
| EL-OI-01 | P0 | Digital twin of active workflows based on actual events. |
| EL-OI-02 | P0 | Volume, queue, ageing and SLA metrics. |
| EL-OI-03 | P0 | STP and HITL tracking. |
| EL-OI-04 | P1 | Bottleneck and exception analysis. |
| EL-OI-05 | P0 | Supervisor assignment and escalation. |
| EL-OI-06 | P1 | Agent accuracy, failure, override and cost metrics. |
| EL-OI-07 | P1 | Configurable manager dashboards. |
| EL-OI-08 | P1 | Case execution replay. |
| EL-OI-09 | P1 | Productivity and automation outcome measurement. |

### Integration and administration
| ID | Priority | Requirement |
|---|---|---|
| EL-IN-01 | P0 | Reusable connector definitions. |
| EL-IN-02 | P0 | Customer-specific system bindings. |
| EL-IN-03 | P0 | Email, Excel, JSON, API and database connectors. |
| EL-IN-04 | P0 | Simulated connectors for demos. |
| EL-IN-05 | P0 | Distinguish simulated and real actions in audit. |
| EL-IN-06 | P0 | Secure credentials outside portable packages. |
| EL-IN-07 | P0 | AI model/provider configuration. |
| EL-IN-08 | P0 | Prompt and agent administration. |
| EL-IN-09 | P0 | Connectivity and permission validation. |
| EL-IN-10 | P1 | Integration failure monitoring and recovery. |

## 4. User journeys
A. Upload detailed swimlane/SOP → extract steps, decisions, checks and exceptions → clarify gaps → generate editable graph → review agents/rules → map systems → test → approve and activate.
B. Manual visual design → add and connect nodes → configure properties and data mappings → test → publish package.
C. Case intake → correlate → select package → execute → human handoff if needed → inspect history, correct/approve → resume → authorized output → closure.
D. Import different package → validate → bind systems → test → activate for new cases; existing cases remain pinned.
E. Future Atlas import → validate candidate definition → complete missing runtime bindings → test → activate → optional telemetry feedback. Atlas contract alignment remains unverified; no Atlas dependency or changes authorized.

## 5. Ingram demonstration configuration
Candidate commercial recovery workflow: approved bid/agreement validation, sales/invoice matching, eligibility, recoverable discount calculation, claim preparation, dispute investigation, human exceptions, financial authorization and downstream handoff. These are hypotheses pending back-end discovery, not validated Ingram SOPs. Establish actual trigger, claim granularity, pricing rules, evidence, systems, approvals and closure before implementation. Preserve existing inventory/procurement discrepancy capability where practical as a separate candidate package; do not assume it is the current commercial recovery scope. Retain Debit and Dispute workspaces, common processing, Case 360 and existing release gates.

## 6. Nonfunctional requirements
EL-NF-01 persistent/recoverable state; EL-NF-02 attributable audit; EL-NF-03 secure credentials/data; EL-NF-04 role-based controls; EL-NF-05 versioned definitions; EL-NF-06 configuration isolation; EL-NF-07 observable failures; EL-NF-08 cost/resource limits; EL-NF-09 reproducible tests; EL-NF-10 extensibility; EL-NF-11 human-readable decisions; EL-NF-12 safe handling of unknown/conflicting inputs. Enterprise scale, availability and security certification require separate validation.

## 7. Acceptance gates
| ID | Required evidence |
|---|---|
| AC-01 | Source document becomes editable visual workflow with traceability. |
| AC-02 | Missing mandatory information blocks activation; no fabricated rules. |
| AC-03 | Visual edits change actual execution behavior in test. |
| AC-04 | Multi-agent configuration created within Execution Lab. |
| AC-05 | Deterministic rules produce expected exact results. |
| AC-06 | Different intake channels converge on same configured processing. |
| AC-07 | Eligible case completes automated work up to mandatory approval. |
| AC-08 | Failed validation follows configured exception path. |
| AC-09 | Human sees actual prior actions and evidence. |
| AC-10 | Corrected case resumes appropriate stage. |
| AC-11 | Unauthorized and duplicate financial actions blocked. |
| AC-12 | Two materially different packages run on same core without core code changes. |
| AC-13 | Version updates preserve historical case traceability. |
| AC-14 | Simulated connectors demonstrate end-to-end flow without live side effects. |
| AC-15 | Independent operation without Atlas. |
| AC-16 | Workflow, agent and case results visible in monitoring. |

Maintain requirement-to-test traceability, positive/negative/recovery tests, execution logs and browser journeys. Reuse verified predecessor evidence; test in parallel with development. No acceptance gate is claimed passed here.

## 8. Incremental roadmap
0. Immediate Ingram: retain baseline, complete back-end discovery, refine domain workflow/agents/rules under existing PRD; no rewrite.
1. Audit core versus hardcoded domain dependencies; define package contract; progressively externalize configurations and protect regressions.
2. Visual Design Studio: editable graph, node configuration, agent/rule/connector setup, testing and publication.
3. AI-assisted conversion: interpret documents, clarify gaps, generate graph and agents, trace sources.
4. Multi-process proof: independent packages, reusable libraries, isolation and portability acceptance.
5. Atlas interoperability: align contracts after inspecting actual Atlas outputs; validate import and telemetry exchange.

## 9. Governance
This companion PRD governs future platform direction. The Vendor Debit PRD remains the immediate delivery authority; no existing requirement or acceptance evidence is superseded. Future increments distinguish demo requirements, reusable platform improvements, domain configuration and deferred capabilities. Preserve the current deployment hold and conserve GitHub Actions/Vercel usage; no implementation or deployment is authorized by this documentation change. Success is configuration-driven execution of materially different processes with a common operational workbench, not simply interchangeable prompts.
