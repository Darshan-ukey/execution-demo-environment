# Vendor Debit — live infrastructure and release checkpoint (2026-11-20)

## Verified
- Neon project `mute-term-50687766`, branch `br-crimson-snow-bdxe207i`: existing migration `vendor-debit/db/001_unified_case_ledger.sql` was successfully applied to production after owner approval, then independently read back (5 application tables, 13 indexes).
- Dedicated application role `vd_demo_runtime` is scoped to `neondb.public` with `read_write` privileges, not database administration. A synthetic case `NEON-SMOKE-20261120` and one `SMOKE_TEST` event were inserted into production and independently read back. This verifies SQL persistence; **Vercel API write/readback remains untested**.
- Neon Auth, private `vendor-debit-evidence` bucket, function `vdneonhealth`, Realtime, and AI Gateway are provisioned. These are not proofs of login, S3 read/write, authenticated realtime subscription or AI inference. Neon reported that AI Gateway requires credits for available models.
- Vercel project has encrypted runtime values for database, operator token, workspace, function URL, Auth URLs, Realtime URL, S3 endpoint and region, and AI Gateway base URL. Secret values were not placed in Git.
- GitHub Actions passed the previous 207 native tests, seven headless case rehearsals and Chromium browser journeys. There is no claim these were live Neon end-to-end tests.
- A Vercel build initially failed with missing `public` output; a second failed from 13 functions on the 12-function Hobby cap. Neon endpoints were consolidated to a single serverless handler (11 total functions). Deployment `dpl_NpXukNpceWNkp27dS5LcXufNdGtk` was READY and `/api/case-ledger?health=1` returned 200, but static HTML still returned 404.

## Changes in this checkpoint
- Fixed the asset-copy filter in `scripts/build.cjs` and added a mandatory minimum count plus workbench HTML/JS/CSS existence gates; this avoids false-success builds with missing UI artifacts. No UI content changed.
- Added optional deep `/api/case-ledger?health=1&verify=1` read-only SQL probe, with tests for successful schema query and database failure. No customer data or credentials are returned.

## Outstanding before Gmail OAuth
- Vercel Hobby account returned 402: `api-deployments-free-per-day` (over 100). Latest source must deploy after quota renewal; then verify root workbench HTML, CSS, JS, and deep-health HTTP 200. A successful CI test does not imply the deployment updated.
- Authenticated Vercel case-ledger `INGEST` then GET/duplicate/HITL readback has not been tested using its operator token.
- Storage S3 secrets are not wired to Vercel. An extra `vd-vercel-private-evidence` Neon scoped credential appears to have been created but not delivered. Revoke the unused credential; handoff was blocked. Do not claim S3 roundtrip succeeds.
- Neon Auth JWT sign-in, authenticated realtime subscription, bounded AI inference require separate live checks; Gateway credits absent. Existing Gemini/OpenRouter agent adapters are available in code but no live provider token is configured here.
- Gmail OAuth and actual mailbox integration are excluded by owner request; current UI remains unchanged.
