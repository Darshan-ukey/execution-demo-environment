-- Outbound Gmail drafts must reference an actual, workspace-scoped case.
-- No existing outbox rows were present at preflight (0).
BEGIN;
ALTER TABLE public.vd_gmail_outbox ALTER COLUMN case_id SET NOT NULL;
ALTER TABLE public.vd_gmail_outbox ADD CONSTRAINT vd_gmail_outbox_case_fkey FOREIGN KEY(workspace_id,case_id) REFERENCES public.vd_cases(workspace_id,case_id);
COMMIT;
