-- Bounded synthetic workbench event journal linked to canonical case custody.
-- No real vendor or financial transactions may be created by this table.
BEGIN;
CREATE TABLE IF NOT EXISTS vd_demo_replays(
 workspace_id text NOT NULL,
 case_id text NOT NULL,
 scenario_key text NOT NULL,
 actions jsonb NOT NULL DEFAULT '[]'::jsonb,
 replay_revision bigint NOT NULL DEFAULT 0 CHECK(replay_revision>=0),
 event_count integer NOT NULL DEFAULT 0 CHECK(event_count>=0),
 snapshot jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,case_id),
 FOREIGN KEY(workspace_id,case_id) REFERENCES vd_cases(workspace_id,case_id)
);
COMMIT;
