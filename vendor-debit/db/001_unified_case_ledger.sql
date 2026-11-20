-- Vendor Debit Agentic Platform — unified case/event ledger v1.
-- Apply on a dedicated PostgreSQL/Neon database, never the Atlas canonical database.
-- No ERP/AP writes, financial settlement or Gmail access are granted by this schema.
BEGIN;
CREATE TABLE IF NOT EXISTS vd_cases (
 workspace_id TEXT NOT NULL DEFAULT 'demo',
 case_id TEXT NOT NULL,
 vendor TEXT NOT NULL,
 vendor_key TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','HITL_CORRELATION','CLOSED')),
 message_count BIGINT NOT NULL DEFAULT 0 CHECK (message_count>=0),
 first_subject TEXT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,case_id)
);
CREATE INDEX IF NOT EXISTS idx_vd_cases_workspace_updated ON vd_cases(workspace_id,updated_at DESC,case_id);
CREATE INDEX IF NOT EXISTS idx_vd_cases_vendor ON vd_cases(workspace_id,vendor_key);
CREATE TABLE IF NOT EXISTS vd_case_refs (
 workspace_id TEXT NOT NULL,
 case_id TEXT NOT NULL,
 vendor_key TEXT NOT NULL,
 ref_type TEXT NOT NULL,
 ref_value TEXT NOT NULL,
 PRIMARY KEY(workspace_id,case_id,ref_type,ref_value),
 FOREIGN KEY(workspace_id,case_id) REFERENCES vd_cases(workspace_id,case_id)
);
CREATE INDEX IF NOT EXISTS idx_vd_refs_lookup ON vd_case_refs(workspace_id,vendor_key,ref_type,ref_value,case_id);
CREATE TABLE IF NOT EXISTS vd_messages (
 message_seq BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 workspace_id TEXT NOT NULL,
 source TEXT NOT NULL,
 message_id TEXT NOT NULL,
 case_id TEXT NOT NULL,
 content_hash CHAR(64) NOT NULL,
 vendor_key TEXT NOT NULL,
 subject TEXT NOT NULL,
 body TEXT NOT NULL,
 summary TEXT NOT NULL,
 refs JSONB NOT NULL DEFAULT '{}'::jsonb,
 thread_id TEXT,
 sent_at TIMESTAMPTZ,
 indexed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(workspace_id,source,message_id),
 FOREIGN KEY(workspace_id,case_id) REFERENCES vd_cases(workspace_id,case_id)
);
CREATE INDEX IF NOT EXISTS idx_vd_messages_case ON vd_messages(workspace_id,case_id,message_seq);
CREATE INDEX IF NOT EXISTS idx_vd_messages_thread ON vd_messages(workspace_id,vendor_key,thread_id,case_id) WHERE thread_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS vd_events (
 event_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 workspace_id TEXT NOT NULL,
 case_id TEXT NOT NULL,
 type TEXT NOT NULL,
 actor TEXT NOT NULL,
 event_key TEXT NOT NULL,
 payload JSONB NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(workspace_id,event_key),
 FOREIGN KEY(workspace_id,case_id) REFERENCES vd_cases(workspace_id,case_id)
);
CREATE INDEX IF NOT EXISTS idx_vd_events_case ON vd_events(workspace_id,case_id,event_id);
CREATE TABLE IF NOT EXISTS vd_task_snapshots (
 workspace_id TEXT NOT NULL,
 case_id TEXT NOT NULL,
 state JSONB NOT NULL,
 version BIGINT NOT NULL DEFAULT 0,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,case_id),
 FOREIGN KEY(workspace_id,case_id) REFERENCES vd_cases(workspace_id,case_id)
);
COMMIT;
