-- Expand Gmail intake safely: email alone does not validate debit eligibility.
BEGIN;
ALTER TABLE vd_cases DROP CONSTRAINT IF EXISTS vd_cases_status_check;
ALTER TABLE vd_cases ADD CONSTRAINT vd_cases_status_check CHECK (status IN ('OPEN','INTAKE_HOLD','HITL_CORRELATION','CLOSED'));
CREATE TABLE IF NOT EXISTS vd_gmail_attachments(
 workspace_id text NOT NULL,
 case_id text NOT NULL,
 source_message_id text NOT NULL,
 attachment_id text NOT NULL,
 filename text NOT NULL,
 mime_type text NOT NULL,
 size_bytes integer NOT NULL CHECK(size_bytes BETWEEN 0 AND 1000000),
 sha256 char(64),
 inspection_status text NOT NULL CHECK (inspection_status IN ('HASHED','UNSUPPORTED','TOO_LARGE')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,source_message_id,attachment_id),
 FOREIGN KEY(workspace_id,case_id) REFERENCES vd_cases(workspace_id,case_id)
);
CREATE INDEX IF NOT EXISTS idx_vd_gmail_attachments_case ON vd_gmail_attachments(workspace_id,case_id);
COMMIT;
