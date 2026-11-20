-- Explicit approval separates draft preparation, approval and Gmail sending.
BEGIN;
ALTER TABLE vd_gmail_outbox DROP CONSTRAINT IF EXISTS vd_gmail_outbox_status_check;
ALTER TABLE vd_gmail_outbox ADD CONSTRAINT vd_gmail_outbox_status_check CHECK (status IN ('PENDING_APPROVAL','APPROVED','SENDING','SENT','FAILED'));
ALTER TABLE vd_gmail_outbox ADD COLUMN IF NOT EXISTS approved_by text;
ALTER TABLE vd_gmail_outbox ADD COLUMN IF NOT EXISTS approval_rationale text;
ALTER TABLE vd_gmail_outbox ADD COLUMN IF NOT EXISTS approved_at timestamptz;
COMMIT;
