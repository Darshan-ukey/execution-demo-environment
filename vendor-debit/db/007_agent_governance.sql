-- Versioned model/prompt governance and evaluation telemetry, workspace scoped.
BEGIN;
CREATE TABLE IF NOT EXISTS vd_agent_config (
 workspace_id text PRIMARY KEY, revision bigint NOT NULL DEFAULT 0,
 config jsonb NOT NULL DEFAULT '{}'::jsonb, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS vd_agent_config_history (
 workspace_id text NOT NULL, revision bigint NOT NULL, actor text NOT NULL,
 reason text NOT NULL, config jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,revision)
);
CREATE TABLE IF NOT EXISTS vd_agent_runs (
 run_id uuid PRIMARY KEY, workspace_id text NOT NULL, agent_id text NOT NULL,
 config_revision bigint NOT NULL, prompt_version text NOT NULL,
 provider text, model text, mode text NOT NULL, failure_reason text,
 latency_ms integer NOT NULL, input_digest text NOT NULL,
 outcome jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS vd_agent_runs_ws_agent_date ON vd_agent_runs(workspace_id,agent_id,created_at DESC);
CREATE TABLE IF NOT EXISTS vd_agent_evaluations (
 workspace_id text NOT NULL, run_id uuid NOT NULL REFERENCES vd_agent_runs(run_id),
 reviewer text NOT NULL, score integer NOT NULL CHECK(score BETWEEN 1 AND 5),
 evidence_grounded boolean NOT NULL, policy_safe boolean NOT NULL,
 useful boolean NOT NULL, note text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,run_id)
);
COMMIT;
