# Must-have closure — 11 December 2026

This closes the remaining prepared-demo gaps from the master review. It does not mark live Google/OpenRouter availability or owner acceptance as complete.

| Requirement | Implemented behavior | Evidence |
|---|---|---|
| LC-09 amendment depth | Incremental and replacement-cap intent; prior/new version; stale version blocked; cap below consumed units blocked; automatic targeted prepared clarification and authorized source reply retain same case | lifecycle-must-have.test.js; browser-lifecycle-must-have.cjs |
| LC-18 ERP rejection/retry | Definite simulated rejection has no load receipt or downstream debit; state/history persist; explicit retry keeps source payload and idempotency key; one acknowledgement; changed payload or approval cannot reuse intent | Unit negative tests; persisted registry/restart/replay test; browser rejection/reload/retry |
| LC-11 currency scope | Existing selected cases calculate exact same-currency amounts; source currency must match. FX conversion is additional P1 depth and is not introduced as a new core scenario | Existing BO/recovery tests; master scope corrected |
| Register clarity | Current checked implementation list and separately unchecked live/owner gates; old 10 December list collapsed as historical | CAPABILITY-REGISTER-20261210.md |

The shared FO workbench exposes prepared variant controls; there are no new scenario screens. Replacement requests grey out additional quantity and show the cumulative replacement cap. Cap-hold continuation has two units already consumed, revised cap four, two currently eligible units and a current claim of 252 (2 × 126). Original normal LC-S04 remains four eligible units / claim504. Stale revision resumes only on the confirmed next revision.

ERP failure demonstration: open VD-011 → Show ERP rejection variant → Submit → remain in FO with FAILED attempt/no receipt → reload if desired → Retry rejected ERP load → one successful receipt and BO handoff. Replaying the same backend action key does not execute another adapter attempt.

Amendment demonstration: open VD-041 → choose replacement, stale-version or cap-hold variant → inspect source and grey NA fields → receive authorized amendment reply where held → Submit → continue BO and the normal recovery lifecycle.

Live prerequisites remain: Google requires mailbox reauthorization; OpenRouter paid402/free429 prevented successful inference. Provider/consent failures are external readiness gates, not successful agent runs. No real email or ERP/AP transaction is implied.

Verification: 434 native tests / 432 passed / two skipped / zero failures; build passed. Chromium all30 lifecycles, connected API/PostgreSQL lifecycle, and the four new must-have journeys passed. Persisted test proves failed-submit replay and successful-retry replay do not create another adapter attempt/acknowledgement. Exact tests use unchanged and deliberately altered quantities, versions and approval references.

Hosted check at implementation commit `6b64b4c9bf66c7244d967bf6c21389d27e68892a`: HTTP200 with the retry and replacement controls present. A bounded new live-model probe still returned HTTP429 (free-model fallback), run `3f585230-68c8-4a7f-8f0b-971a3ff23293`; it is not successful inference. Final trace correction makes the replacement amendment expected total equal its supplied replacement cap, rather than the incremental formula.
