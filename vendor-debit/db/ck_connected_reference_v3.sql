-- CK-D03a: register independently authored commercial input profiles on a pristine clone.
-- No transaction creation, model invocation or policy activation. Caller supplies private recipe JSON.
CREATE OR REPLACE FUNCTION vd_ops.prepare_connected_reference(src text,dst text,profiles jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,vd_ops AS $$
DECLARE
 q jsonb; ln jsonb; rec record; ref record; qty bigint; ret bigint; total bigint;
 seen text[]:=ARRAY[]::text[]; line_seen text[]; dt date; receipt jsonb;
BEGIN
 IF src IS DISTINCT FROM 'fo-reset-convergence-v2' OR dst IS NULL OR dst !~ '^fo-reset-ck-connected-[a-z0-9-]{1,40}$'
 OR jsonb_typeof(profiles) IS DISTINCT FROM 'array' OR jsonb_array_length(profiles) NOT BETWEEN 1 AND 50
 THEN RAISE EXCEPTION 'CONNECTED_REFERENCE_SCOPE'; END IF;
 IF NOT EXISTS (SELECT 1 FROM vd_ops.workspace WHERE workspace_id=src AND seed_revision='CK-CONVERGENCE-REFERENCE-v2' AND synthetic_only)
 THEN RAISE EXCEPTION 'CONNECTED_REFERENCE_SOURCE'; END IF;
 receipt:=vd_ops.clone_demo_reference(src,dst);
 FOR q IN SELECT value FROM jsonb_array_elements(profiles) LOOP
  IF q->>'requestRef' IS NULL OR q->>'requestRef'=ANY(seen) OR nullif(q->>'id','') IS NULL
   OR q->>'kind' IS DISTINCT FROM 'SALE' OR COALESCE(q->>'claimOrigin','') NOT IN ('BACK_OFFICE','SYSTEM')
   OR q->>'revision' IS DISTINCT FROM '1' OR q->'enabled' IS DISTINCT FROM 'true'::jsonb
   OR jsonb_typeof(q->'reportingRequired') IS DISTINCT FROM 'boolean'
   OR jsonb_typeof(q->'lines') IS DISTINCT FROM 'array'
   OR jsonb_array_length(q->'lines') NOT BETWEEN 1 AND 200
  THEN RAISE EXCEPTION 'CONNECTED_RECIPE_INVALID'; END IF;
  seen:=array_append(seen,q->>'requestRef'); dt:=(q->>'date')::date;
  SELECT r.*,p.country_code,p.currency,p.active,pp.route,pp.status AS policy_status,
    pp.effective_from,pp.effective_to,b.valid_from,b.valid_to,b.cap_quantity,b.consumed_quantity,b.reserved_quantity,rr.end_date
  INTO STRICT rec FROM vd_ops.operational_request r
  JOIN vd_ops.programme p ON (p.workspace_id,p.programme_id)=(r.workspace_id,r.programme_id)
  JOIN vd_ops.programme_policy pp ON (pp.workspace_id,pp.programme_id,pp.revision)=(r.workspace_id,r.programme_id,r.policy_revision)
  JOIN vd_ops.commercial_revision b ON (b.workspace_id,b.commercial_id,b.revision)=(r.workspace_id,r.commercial_id,r.commercial_revision)
  JOIN vd_ops.request_revision rr ON (rr.workspace_id,rr.request_id,rr.revision)=(r.workspace_id,r.request_id,r.current_revision)
  WHERE r.workspace_id=dst AND r.request_id=q->>'requestRef';
  IF NOT rec.active OR rec.policy_status<>'DRAFT' OR rec.programme_id IS DISTINCT FROM q->>'programmeId'
   OR rec.reseller_id IS DISTINCT FROM q->>'resellerId' OR rec.end_user_id IS DISTINCT FROM q->>'endUserId'
   OR rec.currency IS DISTINCT FROM q->>'currency' OR dt IS NULL OR dt NOT BETWEEN rec.valid_from AND rec.valid_to
   OR (rec.effective_from IS NOT NULL AND dt<rec.effective_from) OR (rec.effective_to IS NOT NULL AND dt>rec.effective_to)
   OR (rec.end_date IS NOT NULL AND dt>rec.end_date)
   OR (rec.route='APPROVE_SOCOP' AND q->'allowAmendmentOnly' IS DISTINCT FROM 'true'::jsonb)
   OR NOT EXISTS(SELECT 1 FROM vd_ops.business_entity WHERE workspace_id=dst AND entity_id=q->>'entityId' AND country_code=rec.country_code)
  THEN RAISE EXCEPTION 'CONNECTED_RECIPE_SCOPE'; END IF;
  line_seen:=ARRAY[]::text[]; total:=0;
  FOR ln IN SELECT value FROM jsonb_array_elements(q->'lines') LOOP
   IF ln->>'lineId' IS NULL OR ln->>'lineId'=ANY(line_seen) OR jsonb_typeof(ln->'quantity') IS DISTINCT FROM 'number'
   OR jsonb_typeof(ln->'returnQuantity') IS DISTINCT FROM 'number' OR (ln->>'quantity') !~ '^[0-9]+$'
   OR (ln->>'returnQuantity') !~ '^[0-9]+$' OR jsonb_typeof(ln->'reported') IS DISTINCT FROM 'boolean'
   THEN RAISE EXCEPTION 'CONNECTED_RECIPE_LINE_INVALID'; END IF;
   qty:=(ln->>'quantity')::bigint; ret:=(ln->>'returnQuantity')::bigint;
   line_seen:=array_append(line_seen,ln->>'lineId');
   SELECT l.quantity,m.vpn,m.active,m.valid_from,m.valid_to,m.country_code,l.currency
   INTO STRICT ref FROM vd_ops.commercial_line l JOIN vd_ops.product_mapping m USING(workspace_id,mapping_id,sku)
   WHERE l.workspace_id=dst AND l.commercial_id=rec.commercial_id AND l.commercial_revision=rec.commercial_revision AND l.line_id=ln->>'lineId';
   IF qty<1 OR ret>qty OR qty>ref.quantity OR ref.vpn IS DISTINCT FROM ln->>'vpn' OR NOT ref.active
   OR dt NOT BETWEEN ref.valid_from AND ref.valid_to OR ref.country_code<>rec.country_code OR ref.currency<>rec.currency
   OR ((ln->>'reported')::boolean AND nullif(ln->>'ediRef','') IS NULL)
   OR (ret>0 AND (ln->>'returnDate' IS NULL OR (ln->>'returnDate')::date<dt))
   THEN RAISE EXCEPTION 'CONNECTED_RECIPE_LINE_SCOPE'; END IF;
   total:=total+qty;
  END LOOP;
  IF total+rec.consumed_quantity+rec.reserved_quantity>rec.cap_quantity THEN RAISE EXCEPTION 'CONNECTED_RECIPE_CAP'; END IF;
  UPDATE vd_ops.programme_policy SET config=config||jsonb_build_object('commercial_activity_recipes',
   COALESCE(config->'commercial_activity_recipes','{}'::jsonb)||jsonb_build_object(rec.request_id,q))
  WHERE workspace_id=dst AND programme_id=rec.programme_id AND revision=rec.policy_revision AND status='DRAFT';
  IF NOT FOUND THEN RAISE EXCEPTION 'CONNECTED_RECIPE_WRITE'; END IF;
 END LOOP;
 UPDATE vd_ops.workspace SET seed_revision='CK-CONNECTED-REFERENCE-v3' WHERE workspace_id=dst;
 RETURN jsonb_build_object('source',src,'target',dst,'profiles',cardinality(seen),'activation',false,'seedRevision','CK-CONNECTED-REFERENCE-v3');
END $$;
