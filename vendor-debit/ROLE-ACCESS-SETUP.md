# Role-based access — optional MVP demonstration mode

**Status:** Source implemented and synthetic-tested; **not** named-user SSO/RBAC certification. No runtime secrets are included here.

## Enable server-enforced demo roles
Set `VD_ACCESS_MODE=role_tokens` in the server environment and set independent, nonempty, high-entropy values (at least 16 characters) for the roles you wish to enable:

| Environment secret | Connected role | Allowed case-ledger API actions |
|---|---|---|
| `VD_ROLE_OPERATOR_TOKEN` | Human processor | Read, ingest, replay, task, agent, feedback, mock-post |
| `VD_ROLE_SPECIALIST_TOKEN` | Dispute specialist | Read, ingest, replay, task, agent, feedback, mock-post |
| `VD_ROLE_SUPERVISOR_TOKEN` | Operations supervisor | Read, ingest, replay, task, agent, feedback, mock-post |
| `VD_ROLE_MANAGER_TOKEN` | Manager | Read only |
| `VD_ROLE_ADMIN_TOKEN` | Technical admin | Read, agent diagnosis, feedback; no finance or case mutation |

Each token must be **unique across configured roles**; if two roles share a token, the entire role-token authentication fails closed. The optional role mode rejects the old shared `DEMO_OPERATOR_TOKEN` on the case ledger, V4 knowledge endpoint, agent gateway and case email APIs. Existing deployments remain in legacy mode unless specifically enabled, preserving the previous demo behavior.

In the workbench, click **Connect shared ledger** and enter your assigned demo-role token. The backend returns a role identity payload, the browser selects and locks that role, and the left navigation adapts accordingly. Navigation masking is not itself security: the backend independently denies nonpermitted actions.

The separate `VD_FINANCE_REVIEWER_TOKEN` is still mandatory for a human posting authorization. It must differ from the legacy shared token **and every** configured role token. A mock posting cannot be committed without a revision-bound authorized approval. This does not imply actual ERP/payment connectivity.

## Security and scope

These are **role service credentials**, not per-person accounts. The API explicitly returns `namedIdentity:false`; role-account actor attribution must not be represented as an individual reviewer or used as production segregation-of-duties evidence. A real 200-user production identity solution still needs an IdP/SSO integration, per-user session issuance, server-side RBAC and region/vendor scope, session revocation, MFA or equivalent organizational controls, user audit and load/security review.

Do not share tokens in chat, source control or browser URLs. Provision them using the hosting provider's secret environment controls. Rotate any exposed token. The interface keeps its token in page memory for that session only.

## Smoke tests

1. Connect with the Manager token: the landing is Manager Overview; editing actions must return `403 ROLE_PERMISSION_DENIED`; the role selector is disabled.
2. Connect as Operator: shared worklist, persisted case search, case-native email drafts and mock-posting workflow are visible.
3. Connect as Admin: inspect process/agent health and V4 reference; mock-posting and case replay mutation must be denied.
4. Submit a posting with no finance authorization: `HUMAN_POSTING_AUTHORIZATION_REQUIRED`.
5. After approval with an independent finance credential, confirm mock post: output is `MOCK_POSTED` and duplicate submission must remain idempotent.
6. Confirm no real ERP, AP, payment or vendor financial action takes place.

Full named-user UAT, Gmail OAuth provider send/receive and target PostgreSQL checks remain separate acceptance criteria.
