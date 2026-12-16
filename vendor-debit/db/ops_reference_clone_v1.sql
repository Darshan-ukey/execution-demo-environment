-- Non-destructive demo reset: clone a pristine fictional reference into a fresh namespace.
-- No existing workspace, case, policy or transaction is changed. No activation or case creation.
CREATE OR REPLACE FUNCTION vd_ops.clone_demo_reference(src text,dst text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,vd_ops AS $$
DECLARE
 t text; cols text; projected text; n bigint; source_seed text; counts jsonb:='{}'::jsonb;
 table_order constant text[]:=ARRAY[
 'country','vendor','reseller','end_user','distributor','programme','programme_policy','entitlement',
 'product','product_mapping','product_price','commercial_record','authorization','document_revision',
 'authorization_line','commercial_revision','commercial_line','sales_order','sales_order_line','eligible_sale',
 'operational_request','request_revision','request_line','promotion','promotion_line',
 'business_entity','bo_evidence','business_event','bo_claim','bo_claim_line','bo_credit_note',
 'bo_payment_report','bo_payment_line','bo_country_split'
 ];
BEGIN
 IF src IS NULL OR dst IS NULL OR src=dst OR dst !~ '^(fo|bo)-reset-[a-z0-9-]{1,60}$' THEN
  RAISE EXCEPTION 'INVALID_RESET_SCOPE';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('VD:REFERENCE:RESET:'||src,0));
 SELECT seed_revision INTO source_seed FROM vd_ops.workspace WHERE workspace_id=src AND synthetic_only FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'REFERENCE_WORKSPACE_REQUIRED'; END IF;
 IF EXISTS(SELECT 1 FROM vd_ops.workspace WHERE workspace_id=dst) THEN RAISE EXCEPTION 'RESET_TARGET_ALREADY_EXISTS'; END IF;
 IF EXISTS(SELECT 1 FROM public.vd_cases WHERE workspace_id=src)
 OR EXISTS(SELECT 1 FROM vd_ops.action_intent WHERE workspace_id=src)
 OR EXISTS(SELECT 1 FROM vd_ops.operational_transaction WHERE workspace_id=src)
 OR EXISTS(SELECT 1 FROM vd_ops.programme_policy WHERE workspace_id=src AND status<>'DRAFT')
 OR EXISTS(SELECT 1 FROM vd_ops.bo_allocation WHERE workspace_id=src)
 OR EXISTS(SELECT 1 FROM vd_ops.bo_recovery WHERE workspace_id=src)
 OR EXISTS(SELECT 1 FROM vd_ops.bo_approval WHERE workspace_id=src)
 THEN RAISE EXCEPTION 'REFERENCE_WORKSPACE_NOT_PRISTINE'; END IF;
 INSERT INTO vd_ops.workspace(workspace_id,seed_revision) VALUES(dst,source_seed);
 FOREACH t IN ARRAY table_order LOOP
  -- Fixed allowlist; quoted catalog column names, bound workspace values. No dynamic caller SQL.
  SELECT string_agg(format('%I',column_name),',' ORDER BY ordinal_position),
         string_agg(CASE WHEN column_name='workspace_id' THEN '$1' ELSE format('%I',column_name) END,',' ORDER BY ordinal_position)
  INTO cols,projected
  FROM information_schema.columns WHERE table_schema='vd_ops' AND table_name=t;
  IF cols IS NULL THEN RAISE EXCEPTION 'RESET_SCHEMA_INCOMPLETE: %',t; END IF;
  EXECUTE format('INSERT INTO vd_ops.%I(%s) SELECT %s FROM vd_ops.%I WHERE workspace_id=$2',t,cols,projected,t) USING dst,src;
  GET DIAGNOSTICS n=ROW_COUNT;
  counts:=counts||jsonb_build_object(t,n);
 END LOOP;
 RETURN jsonb_build_object('source',src,'target',dst,'seedRevision',source_seed,'counts',counts,'activation',false);
END $$;
