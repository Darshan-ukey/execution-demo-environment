-- CK-D04a initial consolidated reference: existing isolated database only.
-- Run once against fo03-isolated-development, never production.
-- Atomic, no overwrite, no activation, no generated future financial records.
DO $converge$
DECLARE
 fo constant text := 'fo03-reference-v1';
 bo constant text := 'bo03-generic-reference-v1';
 dst constant text := 'fo-reset-convergence-v1';
 t text; cols text; projected text; n bigint;
 bo_tables constant text[] := ARRAY[
 'country','vendor','reseller','end_user','distributor','programme','programme_policy','entitlement',
 'product','product_mapping','product_price','commercial_record','authorization','document_revision',
 'authorization_line','commercial_revision','commercial_line','sales_order','sales_order_line','eligible_sale',
 'operational_request','request_revision','request_line','promotion','promotion_line','business_entity',
 'bo_evidence','business_event','bo_claim','bo_claim_line','bo_credit_note','bo_payment_report','bo_payment_line','bo_country_split'];
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('VD:CONVERGENCE:V1',0));
 IF NOT EXISTS (SELECT 1 FROM vd_ops.workspace WHERE workspace_id=fo AND synthetic_only AND seed_revision='FO02-REFERENCE-20261216-v1')
 OR NOT EXISTS (SELECT 1 FROM vd_ops.workspace WHERE workspace_id=bo AND synthetic_only AND seed_revision='BO-REFERENCE-1')
 THEN RAISE EXCEPTION 'CONVERGENCE_SOURCE_REQUIRED'; END IF;
 IF EXISTS (SELECT 1 FROM vd_ops.workspace WHERE workspace_id=dst)
 OR EXISTS (SELECT 1 FROM public.vd_cases WHERE workspace_id=dst)
 THEN RAISE EXCEPTION 'CONVERGENCE_TARGET_EXISTS'; END IF;
 IF EXISTS (SELECT 1 FROM public.vd_cases WHERE workspace_id IN (fo,bo))
 OR EXISTS (SELECT 1 FROM vd_ops.action_intent WHERE workspace_id IN (fo,bo))
 OR EXISTS (SELECT 1 FROM vd_ops.operational_transaction WHERE workspace_id IN (fo,bo))
 OR EXISTS (SELECT 1 FROM vd_ops.bo_allocation WHERE workspace_id IN (fo,bo))
 OR EXISTS (SELECT 1 FROM vd_ops.bo_recovery WHERE workspace_id IN (fo,bo))
 OR EXISTS (SELECT 1 FROM vd_ops.bo_approval WHERE workspace_id IN (fo,bo))
 OR EXISTS (SELECT 1 FROM vd_ops.programme_policy WHERE workspace_id IN (fo,bo) AND status<>'DRAFT')
 THEN RAISE EXCEPTION 'CONVERGENCE_SOURCE_NOT_PRISTINE'; END IF;
 -- Shared country keys are admissible only with identical timezone and no lost BO alias.
 IF EXISTS (SELECT 1 FROM vd_ops.country f JOIN vd_ops.country b USING(country_code)
 WHERE f.workspace_id=fo AND b.workspace_id=bo
 AND (f.timezone IS DISTINCT FROM b.timezone OR NOT b.source_aliases <@ f.source_aliases))
 THEN RAISE EXCEPTION 'CONVERGENCE_COUNTRY_CONFLICT'; END IF;
 PERFORM vd_ops.clone_demo_reference(fo,dst);
 FOREACH t IN ARRAY bo_tables LOOP
 SELECT string_agg(format('%I',column_name),',' ORDER BY ordinal_position),
 string_agg(CASE WHEN column_name='workspace_id' THEN '$1' ELSE format('%I',column_name) END,',' ORDER BY ordinal_position)
 INTO cols,projected FROM information_schema.columns WHERE table_schema='vd_ops' AND table_name=t;
 IF cols IS NULL THEN RAISE EXCEPTION 'CONVERGENCE_SCHEMA_MISSING: %',t; END IF;
 IF t='country' THEN
 EXECUTE format('INSERT INTO vd_ops.country(%s) SELECT %s FROM vd_ops.country s WHERE workspace_id=$2 AND NOT EXISTS (SELECT 1 FROM vd_ops.country d WHERE d.workspace_id=$1 AND d.country_code=s.country_code)',cols,projected) USING dst,bo;
 ELSE
 -- No conflict suppression: unexpected identity overlap aborts the whole statement.
 EXECUTE format('INSERT INTO vd_ops.%I(%s) SELECT %s FROM vd_ops.%I WHERE workspace_id=$2',t,cols,projected,t) USING dst,bo;
 END IF;
 END LOOP;
 UPDATE vd_ops.workspace SET seed_revision='CK-CONVERGENCE-REFERENCE-v1' WHERE workspace_id=dst;
END $converge$;
