# Neon integration — Vendor Debit Agentic Execution Platform

The target Neon project is **mute-term-50687766**, organization **org-jolly-hill-66037329**, branch **production**.
All services are declared in root `neon.ts`. Do not commit `.neon/` or `.env.local`.

## Commands (execute on a network-enabled machine authenticated to Neon)

```bash
npm i -g neon@latest
# If the global installation is blocked, use: npx neon@latest <command>
\# For GitHub Codespaces, use NEON_API_KEY Codespaces secret (no browser login).\nneon init -y --org-id org-jolly-hill-66037329 --project-id mute-term-50687766 --branch production --services postgres,auth,ai-gateway,object-storage,functions,realtime
neon config plan
neon deploy
npm run build
npm test
npm run rehearse
```

If `neon init` opens a browser, finish authorization there. If it times out, run `neon login` and repeat.
The CLI pulls branch-specific values into `.env.local` (or `.env` if it already exists).
The existing repo is static HTML + Node serverless APIs, **not** a Next.js app. Neon is the backend; Vercel remains the UI/API host.

## Services and intended runtime integration
- **PostgreSQL**: Existing `api/case-ledger.js` uses pooled `pg` and `DATABASE_URL`, with the migration in `vendor-debit/db/001_unified_case_ledger.sql`. Apply migrations only to this dedicated project.
- **Managed Auth**: `NEON_AUTH_BASE_URL` and `NEON_AUTH_JWKS_URL`. Do not authorize cases from an unverified username or client-supplied user ID; demo token remains a separate temporary control until JWT verification is complete.
- **AI Gateway**: `NEON_AI_GATEWAY_BASE_URL` and `NEON_AI_GATEWAY_TOKEN`. Only call server-side, use model allowlists and caps. No vendor messages are auto-sent or ERP records posted.
- **Object Storage**: Private `vendor-debit-evidence` bucket, `AWS_*` env variables. Upload/download must require identity and input authorization. Do not enable public buckets for vendor documents.
- **Neon Functions**: `vdneonhealth` is a status-only HTTP probe. It deliberately never exposes credentials or performs financial actions.
- **Realtime**: `NEON_REALTIME_URL` and `NEON_REALTIME_SECRET`. Secrets stay server-side; never build an unsealed query from untrusted browser input.

## Release gates
1. Check branch/region supports all services and `neon config plan` contains the intended resources.
2. Run `neon deploy`, check provisioned service IDs/status and pulled env var **names** (not values).
3. Run migration on isolated production-branch database with explicit approval, then read back schema/table counts.
4. Set the required secret env vars on the Vercel project through its managed integration or server-side settings, never in Git.
5. Run a live integration test for **each** service: real DB write/readback, auth sign-in/JWT verification, private bucket upload/read/delete, AI gateway bounded inference, deployed function GET, authenticated realtime subscription update.
6. Run `npm run build`, the full Node/Chromium suite and a browser end-to-end case scenario; capture result/commit/branch to the acceptance register.

## Important limitations
A GitHub integration alone does **not** authenticate the Neon CLI or make connection strings available to the application's Vercel Functions. Without authenticated Neon access, a live deployment and service probes are blocked; mocked/contract tests are not equivalent to the user's end-to-end proof requirement.

## Live service smoke test (Codespaces, never commit secrets)
Run `npm run verify:neon` after `neon env pull`. The script loads the local, gitignored `.env.local`, then executes a synthetic PostgreSQL case/event insert/readback inside a transaction that is **rolled back**, tests Neon Auth JWKS and function response, and uploads/reads/deletes a tiny synthetic object in the private evidence bucket. It also reports configuration-only Realtime readiness and non-billable AI Gateway model discovery as incomplete without claiming live subscription or inference. It prints only sanitized status data, never credentials. It does not access Gmail, real vendor messages or ERP/AP posting.

**Production acceptance remains separate:** Vercel API `INGEST`/readback through authenticated user flow, Neon Auth sign-in and verified JWT, sealed Realtime subscription, and AI model invocation remain pending until credentials and service billing are available. Do not treat a successful source build as live deployment proof.
