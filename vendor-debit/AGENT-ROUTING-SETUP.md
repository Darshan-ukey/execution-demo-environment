# MVP agent routing — Vercel + Gemini / OpenRouter
Status: **IMPLEMENTED / QA PENDING**. This is a read-only synthetic AI proposal endpoint, not a production agent execution platform.

## Fastest setup
1. Deploy this repository on Vercel (Node function `api/agents.js`).
2. Configure Vercel **Environment Variables** (never add secrets to HTML, GitHub or chat):
   - For Gemini-only: `GEMINI_API_KEY`, `GEMINI_MODEL`; set `AGENT_DISPUTE_PROVIDER=gemini` and `AGENT_COMMUNICATION_PROVIDER=gemini`.
   - For per-agent models via OpenRouter: `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, optionally `AGENT_<NAME>_PROVIDER` and `AGENT_<NAME>_MODEL` for each of `INTAKE`, `EVIDENCE`, `DISPUTE`, `COMMUNICATION`.
   - Model IDs are configuration, not hardcoded; choose currently available IDs from the provider console.
3. Redeploy after changing environment variables.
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
- Current offline HTML still uses deterministic logic. The AI endpoint is independently callable; wiring it into a visible investigation panel requires a separate controlled UI increment.

## Verification
Run `npm test` and inspect the GitHub Actions native suite + S1–S5 Chromium regression. Mock provider tests do not establish a real provider handshake. A live smoke test requires a Vercel deployment and configured key, and must be logged without secrets.
