-- Gmail OAuth credentials, anti-CSRF state and idempotent outbound approvals.
BEGIN;
CREATE TABLE IF NOT EXISTS vd_gmail_connections(
 workspace_id text NOT NULL,
 mailbox text NOT NULL,
 encrypted_refresh_token text NOT NULL,
 scopes text[] NOT NULL,
 connected_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,mailbox)
);
CREATE TABLE IF NOT EXISTS vd_gmail_oauth_states(
 state_hash char(64) PRIMARY KEY,
 workspace_id text NOT NULL,
 code_verifier text NOT NULL,
 expires_at timestamptz NOT NULL,
 used_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_vd_gmail_oauth_states_expiry ON vd_gmail_oauth_states(expires_at);
CREATE TABLE IF NOT EXISTS vd_gmail_outbox(
 workspace_id text NOT NULL,
 approval_id text NOT NULL,
 mailbox text NOT NULL,
 recipient text NOT NULL,
 subject text NOT NULL,
 body text NOT NULL,
 case_id text,
 status text NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK(status IN ('PENDING_APPROVAL','SENDING','SENT','FAILED')),
 gmail_message_id text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,approval_id)
);
COMMIT;
