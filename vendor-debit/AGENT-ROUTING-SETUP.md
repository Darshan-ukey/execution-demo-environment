# MVP agent routing — Vercel + Gemini / OpenRouter
Status: **IMPLEMENTED / automated native + mocked Chromium QA PASS; live provider/admin persistence pending**. This is a read-only synthetic AI proposal endpoint, not a production agent execution platform.

## Fastest setup
1. Deploy this repository on Vercel (Node function `api/agents.js`).
2. Configure Vercel **Environment Variables** (never add secrets to HTML, GitHub or chat):
   - For Gemini-only: `GEMINI_API_KEY`, `GEMINI_MODEL`; set `AGENT_DISPUTE_PROVIDER=gemini` and `AGENT_COMMUNICATION_PROVIDER=gemini`.
   - For per-agent models via OpenRouter: `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, optionally `AGENT_<NAME>_PROVIDER` and `AGENT_<NAME>_MODEL` for each of `INTAKE`, `EVIDENCE`, `DISPUTE`, `COMMUNICATION`.
   - Model IDs are configuration, not hardcoded; choose currently available IDs from the provider console.
3. Redeploy after changing bootstrap environment variables; published model assignments in the Admin module update at runtime without a redeploy. Keep `AI_ENABLED=false` until deployment protection, secrets, shared storage and spend controls are verified; set `AI_ENABLED=true` only for the controlled demonstration.
4. Call `POST /api/agents` with JSON `{"agent":"evidence","input":"SYNTHETIC PO 100 units; receipt 95 units; compare supporting evidence"}`.

## Agent registry
| Agent | Default provider | Scope |
|---|---|---|
| intake | Gemini | Intake classification / missing fields |
| evidence | Gemini | Evidence and identifier discrepancy summary |
| dispute | OpenRouter | Dispute investigation recommendation |
| communication | OpenRouter | Draft vendor communication |

All outputs are proposals only, with `requiresHumanReview` and `appliedActions:[]`. Financial calculations, debit issuance, AP handover, HITL and vendor-country policy remain deterministic in the shared orchestrator. Missing keys, provider failures and invalid JSON return a deterministic no-action fallback.

## Security / demo constraints
- **Only synthetic or anonymized data.** Do not send real Ingram, OEM, IMEI or commercial records to an external LLM without explicit authorization.
- The endpoint currently has **no authentication, rate limit or cost quota**; do not expose a public production endpoint with funded API keys. Before external demo deployment, add Vercel deployment protection or server-side authorization, request limits and spend controls.
- No agent is allowed to call tools, mutate cases or authorize monetary outcomes. JSON output is schema-bounded and treated as untrusted.
- OmniRoute is deferred. If needed later, add an authenticated OpenAI-compatible adapter behind this registry; do not expose a laptop-local service to public Vercel functions.
- The integrated Case 360 HTML now contains a read-only AI investigation panel with evidence refs, proposed actions, model provenance, no-action fallback and human guidance dispositions. Locally opened `file://` pages intentionally use deterministic fallback. Hosted calls require `/api/agents` and `AI_ENABLED=true`.

## Verification
Run `npm test` and inspect the GitHub Actions native suite + S1–S5 Chromium regression. Mock provider tests do not establish a real provider handshake. A live smoke test requires a Vercel deployment and configured key, and must be logged without secrets.

## P0 addition — AI Model Administration (implemented synthetic; live validation pending)
The MVP requires an admin-only model-control screen with per-agent primary provider/model, secondary provider/model, enable/disable, test connection using synthetic data, last failure and latency, reasoned changes and audit history. Changes must apply at runtime without redeploy. An unavailable or invalid model should trigger a bounded secondary attempt, then deterministic no-action fallback and human review. Never allow an LLM response to change debit, financial, vendor or AP state.

**Architecture decision:** Vercel environment variables remain bootstrap secrets and emergency defaults only; mutable model assignments must be stored server-side in a shared configuration store. The browser must never receive API credentials. An authenticated administrator, server-side authorization and atomic configuration versioning are mandatory before enabling write operations. The current write API requires a dedicated shared admin token and configured Redis store, and Vercel deployment authentication is enabled. A shared bearer token is strictly demo-only; named-admin identity and role control are required before a multi-user pilot. Record health metrics without retaining sensitive prompts or keys. Avoid unbounded retries and protect provider budgets.

**Acceptance checks:** unauthorized edits rejected; primary outage invokes secondary exactly once; both unavailable returns deterministic fallback; disabled model never selected; invalid model config cannot be published; model test cannot mutate cases; every published change has actor/time/reason/version; concurrent change conflict is rejected; browser refresh preserves published assignment; existing S1–S5 flows remain unaffected.


## VD-24 implementation checkpoint (2026-11-19)
- Admin UI: `/admin/models.html`; admin API: `/api/model-admin`; live gateway: `/api/agents`.
- Add Vercel env vars `AI_ENABLED` (set `false` until protected readiness), `MODEL_ADMIN_TOKEN`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (in addition to provider API keys and model IDs). Use a long random admin token, restrict access to the deployment and rotate if exposed. Never put tokens in repo, URL or screenshots.
- Runtime assignments persist in Upstash Redis and publish through an atomic revision-checking Lua script. If the shared store fails, agent calls return no-action fallback; admin writes fail closed.
- The admin page supports primary/fallback assignment, disable, revisioned publish, audit history, synthetic model test button and aggregate health/latency counters. It does **not yet** provide named-admin login, real health observations from configured providers, rate limits, or an authenticated per-user session system. Admin access currently uses a shared bearer token, acceptable only for a protected synthetic demo with restricted access, **not** a 200-user pilot.
- Open `/admin/models.html` only on the hosted Vercel deployment. Local `file://` will not execute the serverless API.
- Model routing uses the shared store when configured. Before first publish, environment defaults are used. Publish valid model IDs for all four agents; test with synthetic inputs.
- Verify native and browser tests on the final commit, then perform a **live protected deployment** smoke test before marking VD-24 VERIFIED.


## Functional agent personas — backend closure (2026-11-19)
The authoritative registry is vendor-debit/core/agent-personas.js; the routing keys remain intake, evidence, dispute, communication for compatibility with existing model assignments.

| Routing key | Operational persona name | Output and boundary |
|---|---|---|
| intake | **Debit Intake & Classification Agent** | Source-field classification and intake gaps; cannot issue debit |
| evidence | **Trade Evidence & IMEI Reconciliation Agent** | Evidence differences and missing sources; cannot change identifiers |
| dispute | **Vendor Dispute Investigation Agent** | Rejection investigation with proposed correction, evidence request or escalation; cannot settle |
| communication | **Vendor Correspondence Drafting Agent** | Draft unsent vendor messages; cannot transmit |

Each persona has a named mandate, input sources, deliverable, handoff, escalation conditions, allowed read-only tasks and prohibited actions. The gateway includes the persona name and mandate in prompts and successful proposals. The deterministic planner in vendor-debit/core/agent-workflow.js selects advisory personas according to case state and requests communication drafting only when requested. Routine processing requires no LLM and no manual acknowledgement to progress. Financial action authority remains with the deterministic workflow.

GET /api/agent-personas returns public role metadata, not credentials or cases. The demo's main HTML and admin UI remain unchanged under the owner's UI freeze. A later UI version can use the names/contract without renaming the stable model-admin keys.

**Live Vercel setup distinction:** agenticexeclab.vercel.app points to the connected execution-demo-environment project, not the earlier ingram-vendor-debit-mvp project. The connected project's environment variables were empty on inspection. Configure a **replacement** OpenRouter credential and model selection securely in that Vercel project, add deployment protection and spending/rate controls, and verify live HTTP/model behavior before enabling funded inference. Never reuse an exposed key or commit credentials. Admin persistence also requires shared Redis and an admin token. The headless synthetic tests do not prove those live dependencies.
