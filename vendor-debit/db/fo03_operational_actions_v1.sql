-- FO-03D candidate: fictional operational adapter, invoker rights only.
-- Apply solely in isolated synthetic environment. Trusted server validates sources first.
-- No public API, credentials, live ERP or financial posting access is added.
CREATE OR REPLACE FUNCTION vd_ops.apply_demo_fo(
 w text, cid text, rid text, approval text, ar integer, er integer, ec integer,
 idem text, digest text, actor text, processing_date date, validated jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,vd_ops AS $$
DECLARE
 r vd_ops.operational_request%ROWTYPE; b vd_ops.commercial_record%ROWTYPE;
 br vd_ops.commercial_revision%ROWTYPE; a vd_ops.authorization%ROWTYPE;
 p vd_ops.programme_policy%ROWTYPE; rr vd_ops.request_revision%ROWTYPE;
 oldi vd_ops.action_intent%ROWTYPE; tx vd_ops.operational_transaction%ROWTYPE;
 aid text; child text; target text; nextrev integer; crev integer; n bigint; qty bigint; amount bigint;
 act text; desired text; changes jsonb; output jsonb; expected_lines jsonb; steps jsonb:='[]'::jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM vd_ops.workspace WHERE workspace_id=w AND synthetic_only) OR
    NOT EXISTS(SELECT 1 FROM public.vd_cases WHERE workspace_id=w AND case_id=cid AND status='OPEN')
 THEN RAISE EXCEPTION 'DEMO_SCOPE_REQUIRED'; END IF;
 IF idem IS NULL OR length(idem)>160 OR digest IS NULL OR digest !~ '^[a-f0-9]{64}$' OR coalesce(length(actor),0)=0 OR processing_date IS NULL
 THEN RAISE EXCEPTION 'INVALID_INTENT'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(w||':'||rid,0));
 SELECT * INTO oldi FROM vd_ops.action_intent WHERE workspace_id=w AND idempotency_key=idem;
 IF FOUND THEN
   IF oldi.input_sha256<>digest OR oldi.case_id<>cid OR oldi.request_id<>rid OR oldi.expected_request_revision<>er OR oldi.expected_commercial_revision<>ec THEN RAISE EXCEPTION 'CONFLICTING_INTENT'; END IF;
   SELECT * INTO STRICT tx FROM vd_ops.operational_transaction WHERE workspace_id=w AND intent_id=oldi.intent_id;
   RETURN tx.result||jsonb_build_object('idempotent',true);
 END IF;
 SELECT * INTO STRICT r FROM vd_ops.operational_request WHERE workspace_id=w AND request_id=rid FOR UPDATE;
 SELECT * INTO STRICT b FROM vd_ops.commercial_record WHERE workspace_id=w AND commercial_id=r.commercial_id FOR UPDATE;
 SELECT * INTO STRICT br FROM vd_ops.commercial_revision WHERE workspace_id=w AND commercial_id=b.commercial_id AND revision=b.current_revision;
 SELECT * INTO STRICT rr FROM vd_ops.request_revision WHERE workspace_id=w AND request_id=rid AND revision=r.current_revision;
 SELECT * INTO STRICT p FROM vd_ops.programme_policy WHERE workspace_id=w AND programme_id=r.programme_id AND revision=r.policy_revision FOR SHARE;
 SELECT * INTO STRICT a FROM vd_ops.authorization WHERE workspace_id=w AND approval_ref=approval AND revision=ar FOR SHARE;
 IF r.current_revision<>er OR b.current_revision<>ec OR r.commercial_revision<>ec OR r.state<>'PENDING_VALIDATION' THEN RAISE EXCEPTION 'STALE_OR_NONREADY_REQUEST'; END IF;
 IF p.status<>'APPROVED_DEMO' OR p.config->>'fictional_config' IS DISTINCT FROM 'true' OR r.queue<>p.entry_queue OR
    NOT EXISTS(SELECT 1 FROM vd_ops.programme WHERE workspace_id=w AND programme_id=r.programme_id AND active AND currency=a.currency) OR
    a.status<>'APPROVED' OR a.programme_id<>r.programme_id OR a.commercial_id IS DISTINCT FROM r.commercial_id OR a.reseller_id<>r.reseller_id OR
    processing_date NOT BETWEEN a.valid_from AND a.valid_to OR (p.effective_from IS NOT NULL AND processing_date<p.effective_from) OR (p.effective_to IS NOT NULL AND processing_date>p.effective_to)
 THEN RAISE EXCEPTION 'POLICY_OR_AUTHORIZATION_NOT_READY'; END IF;
 IF validated->>'ready' IS DISTINCT FROM 'true' OR validated->>'route' IS DISTINCT FROM p.route OR
    (validated->>'policyRevision')::integer IS DISTINCT FROM p.revision OR
    (validated->>'requestRevision')::integer IS DISTINCT FROM er OR (validated->>'commercialRevision')::integer IS DISTINCT FROM ec OR
    jsonb_typeof(validated->'checks') IS DISTINCT FROM 'array' OR jsonb_array_length(validated->'checks')=0 OR
    EXISTS(SELECT 1 FROM jsonb_array_elements(validated->'checks') x WHERE coalesce(x->>'result','') NOT IN ('PASS','NA'))
 THEN RAISE EXCEPTION 'VALIDATION_NOT_READY'; END IF;
 SELECT count(*),coalesce(sum(quantity),0),coalesce(sum(quantity*funding_minor),0),
   jsonb_agg(jsonb_build_array(line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) ORDER BY line_id)
 INTO n,qty,amount,expected_lines FROM vd_ops.authorization_line WHERE workspace_id=w AND approval_ref=approval AND approval_revision=ar;
 IF n=0 OR qty<br.consumed_quantity+br.reserved_quantity OR
    EXISTS(SELECT 1 FROM vd_ops.authorization_line WHERE workspace_id=w AND approval_ref=approval AND approval_revision=ar AND (funding_minor IS NULL OR base_minor IS NULL OR currency<>a.currency)) OR
    (validated#>>'{control,lineCount}')::bigint IS DISTINCT FROM n OR (validated#>>'{control,quantity}')::bigint IS DISTINCT FROM qty OR
    (validated#>>'{control,fundingMinor}')::bigint IS DISTINCT FROM amount OR validated#>>'{control,currency}' IS DISTINCT FROM a.currency
 THEN RAISE EXCEPTION 'CONTROL_TOTAL_MISMATCH'; END IF;
 act:=CASE p.route WHEN 'SO_COP_SUBMIT' THEN 'SUBMIT_REQUEST' WHEN 'APPROVE_SOCOP' THEN 'APPROVE_AMENDMENT' WHEN 'AMEND_CREATE_ACOP' THEN 'AMEND_AND_CREATE_CHILD' WHEN 'APPROVE_UPLOAD' THEN 'APPROVE_PRELOAD' END;
 IF act IS NULL OR validated#>>'{actions,0}' IS DISTINCT FROM act THEN RAISE EXCEPTION 'UNSUPPORTED_ACTION'; END IF;
 changes:=coalesce(validated->'patch','{}'::jsonb);
 IF jsonb_typeof(changes)<>'object' OR EXISTS(SELECT 1 FROM jsonb_object_keys(changes) k WHERE k NOT IN ('eu_number','end_date','combinability')) THEN RAISE EXCEPTION 'UNSUPPORTED_PATCH'; END IF;
 aid:='FO-'||md5(w||':'||idem); target:=rid; nextrev:=er+1; crev:=ec;
 INSERT INTO vd_ops.action_intent(workspace_id,intent_id,case_id,request_id,expected_request_revision,expected_commercial_revision,action_type,idempotency_key,input_sha256,validated_payload,authorized_actor)
 VALUES(w,aid,cid,rid,er,ec,act,idem,digest,validated||jsonb_build_object('approval_ref',approval,'approval_revision',ar),actor);
 IF p.route IN ('APPROVE_SOCOP','AMEND_CREATE_ACOP') THEN
   crev:=ec+1;
   INSERT INTO vd_ops.commercial_revision(workspace_id,commercial_id,revision,approval_ref,approval_revision,valid_from,valid_to,cap_quantity,consumed_quantity,reserved_quantity,auto_bid)
   VALUES(w,b.commercial_id,crev,approval,ar,a.valid_from,a.valid_to,qty,br.consumed_quantity,br.reserved_quantity,br.auto_bid);
   INSERT INTO vd_ops.commercial_line(workspace_id,commercial_id,commercial_revision,line_id,mapping_id,sku,quantity,currency,base_minor,net_minor,funding_minor,pricing_mode,selected_source_field,source_values_minor)
   SELECT w,b.commercial_id,crev,line_id,mapping_id,sku,quantity,currency,base_minor,net_minor,funding_minor,pricing_mode,p.config->>'pricing_source',source_values_minor FROM vd_ops.authorization_line WHERE workspace_id=w AND approval_ref=approval AND approval_revision=ar;
   UPDATE vd_ops.commercial_record SET current_revision=crev,state='AMENDED' WHERE workspace_id=w AND commercial_id=b.commercial_id;
   steps:=steps||jsonb_build_array('BID_AMENDED');
 END IF;
 INSERT INTO vd_ops.request_revision(workspace_id,request_id,revision,end_date,end_user_name,eu_number,cop_end_user_source_number,bundle_flag,kit_sku,applies_cop,combinability,route_fields)
 VALUES(w,rid,nextrev,CASE WHEN changes?'end_date' THEN (changes->>'end_date')::date ELSE rr.end_date END,rr.end_user_name,
 CASE WHEN changes?'eu_number' THEN changes->>'eu_number' ELSE rr.eu_number END,rr.cop_end_user_source_number,rr.bundle_flag,rr.kit_sku,rr.applies_cop,
 CASE WHEN changes?'combinability' THEN changes->>'combinability' ELSE rr.combinability END,rr.route_fields);
 INSERT INTO vd_ops.request_line(workspace_id,request_id,request_revision,line_id,mapping_id,sku,quantity,currency,base_minor,net_minor,funding_minor,pricing_mode,selected_source_field,source_values_minor)
 SELECT w,rid,nextrev,line_id,mapping_id,sku,quantity,currency,base_minor,net_minor,funding_minor,pricing_mode,coalesce(p.config->>'pricing_source',selected_source_field),source_values_minor FROM vd_ops.authorization_line WHERE workspace_id=w AND approval_ref=approval AND approval_revision=ar;
 desired:=CASE WHEN p.route='APPROVE_SOCOP' THEN 'APPROVED_UNVERIFIED' WHEN p.route='AMEND_CREATE_ACOP' THEN 'CHILD_CREATED_UNVERIFIED' ELSE 'LOADED_UNVERIFIED' END;
 UPDATE vd_ops.operational_request SET current_revision=nextrev,commercial_revision=crev,state=desired WHERE workspace_id=w AND request_id=rid;
 IF p.route='AMEND_CREATE_ACOP' THEN
   IF p.config#>>'{cop_config,auto_approve_preload}' IS DISTINCT FROM 'true' OR p.config#>>'{cop_config,final_load_required}' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'CHILD_POLICY_NOT_READY'; END IF;
   child:='COP-'||md5(w||':'||idem); target:=child;
   INSERT INTO vd_ops.operational_request(workspace_id,request_id,programme_id,policy_revision,commercial_id,commercial_revision,parent_request_id,creation_intent_key,reseller_id,end_user_id,queue,state,current_revision,received_at)
   VALUES(w,child,r.programme_id,p.revision,b.commercial_id,crev,rid,idem,r.reseller_id,r.end_user_id,'PRELOAD','PENDING_VALIDATION',1,now());
   INSERT INTO vd_ops.request_revision(workspace_id,request_id,revision,end_date,end_user_name,eu_number,combinability,route_fields)
   VALUES(w,child,1,a.valid_to,rr.end_user_name,rr.eu_number,p.config#>>'{cop_config,combinability}',p.config->'cop_config');
   INSERT INTO vd_ops.request_line(workspace_id,request_id,request_revision,line_id,mapping_id,sku,quantity,currency,base_minor,net_minor,funding_minor,pricing_mode,selected_source_field,source_values_minor)
   SELECT w,child,1,line_id,mapping_id,sku,quantity,currency,base_minor,net_minor,funding_minor,pricing_mode,p.config->>'pricing_source',source_values_minor FROM vd_ops.authorization_line WHERE workspace_id=w AND approval_ref=approval AND approval_revision=ar;
   steps:=steps||jsonb_build_array('CHILD_PRELOAD_PENDING');
   UPDATE vd_ops.operational_request SET state='PRELOAD_APPROVED' WHERE workspace_id=w AND request_id=child;
   steps:=steps||jsonb_build_array('CHILD_AUTO_APPROVED');
   UPDATE vd_ops.operational_request SET state='LOADED_UNVERIFIED' WHERE workspace_id=w AND request_id=child;
 ELSIF p.route='APPROVE_UPLOAD' THEN
   IF (SELECT count(*) FROM vd_ops.promotion WHERE workspace_id=w AND commercial_id=b.commercial_id AND commercial_revision=ec AND state='EXISTING_NOT_FINAL_LOADED')<>1 THEN RAISE EXCEPTION 'PROMOTION_NOT_READY'; END IF;
   UPDATE vd_ops.promotion SET state='LOADED_UNVERIFIED' WHERE workspace_id=w AND commercial_id=b.commercial_id AND commercial_revision=ec AND state='EXISTING_NOT_FINAL_LOADED';
   steps:=steps||jsonb_build_array('PRELOAD_APPROVED');
 END IF;
 steps:=steps||jsonb_build_array(CASE WHEN p.route='APPROVE_SOCOP' THEN 'BID_APPROVAL_WRITTEN' ELSE 'LOAD_WRITTEN' END);
 output:=jsonb_build_object('actionId',aid,'route',p.route,'requestId',rid,'targetId',target,'childId',child,'requestRevision',nextrev,'commercialId',b.commercial_id,'commercialRevision',crev,'expectedLines',expected_lines,'patch',changes,'lineCount',n,'quantity',qty,'fundingMinor',amount,'currency',a.currency,'steps',steps,'state','AWAITING_VERIFICATION','uploadMode',validated#>>'{control,uploadMode}');
 INSERT INTO vd_ops.operational_transaction(workspace_id,action_id,intent_id,status,result) VALUES(w,aid,aid,CASE WHEN output->>'uploadMode'='BACKGROUND' THEN 'PENDING' ELSE 'SUCCESS' END,output);
 IF p.route<>'APPROVE_SOCOP' THEN
   INSERT INTO vd_ops.load_line(workspace_id,action_id,source_line_id,mapping_id,sku,quantity,funding_minor,currency,status)
   SELECT w,aid,line_id,mapping_id,sku,quantity,funding_minor,currency,CASE WHEN output->>'uploadMode'='BACKGROUND' THEN 'PENDING' ELSE 'SUCCESS' END FROM vd_ops.authorization_line WHERE workspace_id=w AND approval_ref=approval AND approval_revision=ar;
 END IF;
 RETURN output;
END $$;

CREATE OR REPLACE FUNCTION vd_ops.verify_demo_fo(w text, aid text, actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,vd_ops AS $$
DECLARE t vd_ops.operational_transaction%ROWTYPE; r vd_ops.operational_request%ROWTYPE; target vd_ops.operational_request%ROWTYPE; rr vd_ops.request_revision%ROWTYPE;
 x jsonb; observed jsonb; observed_lines jsonb; bid_lines jsonb; load_rows jsonb; expected_load jsonb;
 ok boolean; shape_ok boolean; terminal text; children bigint; bidrev integer; promo_count bigint; prior vd_ops.verification_receipt%ROWTYPE;
 normalized_load jsonb; pending_count bigint; failed_count bigint; vid text; attempt_no integer; outcome_status text;
BEGIN
 IF coalesce(length(actor),0)=0 OR NOT EXISTS(SELECT 1 FROM vd_ops.workspace WHERE workspace_id=w AND synthetic_only) THEN RAISE EXCEPTION 'DEMO_SCOPE_REQUIRED'; END IF;
 SELECT * INTO STRICT t FROM vd_ops.operational_transaction WHERE workspace_id=w AND action_id=aid FOR UPDATE;
 x:=t.result; attempt_no:=jsonb_array_length(coalesce(x->'loadRetries','[]'::jsonb));
 vid:=aid||'-VERIFY'||CASE WHEN attempt_no=0 THEN '' ELSE '-'||attempt_no::text END;
 SELECT * INTO prior FROM vd_ops.verification_receipt WHERE workspace_id=w AND verification_id=vid;
 IF FOUND THEN RETURN jsonb_build_object('actionId',aid,'verificationId',vid,'verificationStatus',prior.status,'observed',prior.observed,'idempotent',true); END IF;
 SELECT * INTO STRICT r FROM vd_ops.operational_request WHERE workspace_id=w AND request_id=x->>'requestId' FOR UPDATE;
 SELECT * INTO STRICT target FROM vd_ops.operational_request WHERE workspace_id=w AND request_id=x->>'targetId' FOR UPDATE;
 SELECT * INTO STRICT rr FROM vd_ops.request_revision WHERE workspace_id=w AND request_id=r.request_id AND revision=r.current_revision;
 SELECT current_revision INTO STRICT bidrev FROM vd_ops.commercial_record WHERE workspace_id=w AND commercial_id=x->>'commercialId';
 SELECT count(*) INTO children FROM vd_ops.operational_request WHERE workspace_id=w AND parent_request_id=r.request_id;
 SELECT jsonb_agg(jsonb_build_array(line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) ORDER BY line_id) INTO observed_lines FROM vd_ops.request_line WHERE workspace_id=w AND request_id=target.request_id AND request_revision=target.current_revision;
 SELECT jsonb_agg(jsonb_build_array(line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) ORDER BY line_id) INTO bid_lines FROM vd_ops.commercial_line WHERE workspace_id=w AND commercial_id=x->>'commercialId' AND commercial_revision=bidrev;
 SELECT coalesce(jsonb_agg(jsonb_build_array(source_line_id,mapping_id,sku,quantity,currency,funding_minor,status) ORDER BY source_line_id),'[]'::jsonb) INTO load_rows FROM vd_ops.load_line WHERE workspace_id=w AND action_id=aid;
 SELECT coalesce(jsonb_agg(jsonb_build_array(v->0,v->1,v->2,v->3,v->4,v->6,'SUCCESS') ORDER BY v->>0),'[]'::jsonb) INTO expected_load FROM jsonb_array_elements(x->'expectedLines') v;
 SELECT coalesce(jsonb_agg(jsonb_build_array(source_line_id,mapping_id,sku,quantity,currency,funding_minor,'SUCCESS') ORDER BY source_line_id),'[]'::jsonb),count(*) FILTER(WHERE status='PENDING'),count(*) FILTER(WHERE status='FAILED') INTO normalized_load,pending_count,failed_count FROM vd_ops.load_line WHERE workspace_id=w AND action_id=aid;
 SELECT count(*) INTO promo_count FROM vd_ops.promotion WHERE workspace_id=w AND commercial_id=x->>'commercialId' AND commercial_revision=bidrev AND state='LOADED_UNVERIFIED';
 shape_ok:=r.current_revision=(x->>'requestRevision')::integer AND bidrev=(x->>'commercialRevision')::integer AND target.commercial_revision=bidrev AND observed_lines=x->'expectedLines'
 AND (NOT (x->'patch'?'eu_number') OR rr.eu_number IS NOT DISTINCT FROM x#>>'{patch,eu_number}')
 AND (NOT (x->'patch'?'end_date') OR rr.end_date::text IS NOT DISTINCT FROM x#>>'{patch,end_date}')
 AND (NOT (x->'patch'?'combinability') OR rr.combinability IS NOT DISTINCT FROM x#>>'{patch,combinability}');
 IF x->>'route'='APPROVE_SOCOP' THEN
   shape_ok:=shape_ok AND children=0 AND r.state='APPROVED_UNVERIFIED' AND bid_lines=x->'expectedLines' AND load_rows='[]'::jsonb;
   terminal:='VERIFIED_APPROVED';
 ELSIF x->>'route'='AMEND_CREATE_ACOP' THEN
   shape_ok:=shape_ok AND children=1 AND target.parent_request_id=r.request_id AND target.queue='PRELOAD' AND target.state='LOADED_UNVERIFIED' AND r.state='CHILD_CREATED_UNVERIFIED' AND bid_lines=x->'expectedLines' AND normalized_load=expected_load;
   terminal:='VERIFIED_LOADED';
 ELSE
   shape_ok:=shape_ok AND children=0 AND target.state='LOADED_UNVERIFIED' AND normalized_load=expected_load AND (x->>'route'<>'APPROVE_UPLOAD' OR promo_count=1);
   terminal:='VERIFIED_LOADED';
 END IF;
 ok:=shape_ok AND t.status='SUCCESS' AND pending_count=0 AND failed_count=0;
 outcome_status:=CASE WHEN ok IS TRUE THEN 'PASS' WHEN shape_ok IS TRUE AND t.status='PENDING' AND pending_count>0 AND failed_count=0 THEN 'PENDING' ELSE 'FAIL' END;
 observed:=jsonb_build_object('requestId',r.request_id,'targetId',target.request_id,'requestRevision',r.current_revision,'commercialRevision',bidrev,'children',children,'lines',observed_lines,'loadRows',load_rows,'targetStateBeforeVerification',target.state,'pendingLines',pending_count,'failedLines',failed_count,'retryEligible',shape_ok IS TRUE AND (pending_count+failed_count)>0,'terminalState',CASE WHEN ok IS TRUE THEN terminal ELSE NULL END);
 INSERT INTO vd_ops.verification_receipt(workspace_id,verification_id,action_id,expected,observed,status,verified_by)
 VALUES(w,vid,aid,x,observed,outcome_status,actor);
 IF ok IS TRUE THEN
   UPDATE vd_ops.operational_request SET state=terminal WHERE workspace_id=w AND request_id IN (r.request_id,target.request_id);
   IF x->>'route'='APPROVE_UPLOAD' THEN UPDATE vd_ops.promotion SET state=terminal WHERE workspace_id=w AND commercial_id=x->>'commercialId' AND commercial_revision=bidrev AND state='LOADED_UNVERIFIED'; END IF;
 END IF;
 RETURN jsonb_build_object('actionId',aid,'verificationId',vid,'verificationStatus',outcome_status,'observed',observed,'idempotent',false);
END $$;

-- Explicit simulated target recovery. Never create a second intent, child, or commercial revision.
-- The immutable authorized line values must still match. Only pending/failed statuses may change.
CREATE OR REPLACE FUNCTION vd_ops.retry_demo_fo_load(w text,cid text,aid text,retry_key text,actor text,reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,vd_ops AS $$
DECLARE t vd_ops.operational_transaction%ROWTYPE; i vd_ops.action_intent%ROWTYPE;
 r vd_ops.operational_request%ROWTYPE; p vd_ops.programme_policy%ROWTYPE;
 previous vd_ops.verification_receipt%ROWTYPE; x jsonb; attempts jsonb; old_attempt jsonb; attempt jsonb;
 n integer; normalized jsonb; expected jsonb; before_rows jsonb; affected bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM vd_ops.workspace WHERE workspace_id=w AND synthetic_only)
 OR NOT EXISTS(SELECT 1 FROM public.vd_cases WHERE workspace_id=w AND case_id=cid AND status='OPEN')
 OR coalesce(length(retry_key),0) NOT BETWEEN 1 AND 160 OR coalesce(length(actor),0) NOT BETWEEN 1 AND 160
 OR coalesce(length(trim(reason)),0) NOT BETWEEN 8 AND 600 THEN RAISE EXCEPTION 'INVALID_LOAD_RETRY_SCOPE'; END IF;
 SELECT * INTO STRICT t FROM vd_ops.operational_transaction WHERE workspace_id=w AND action_id=aid FOR UPDATE;
 SELECT * INTO STRICT i FROM vd_ops.action_intent WHERE workspace_id=w AND intent_id=t.intent_id;
 IF i.case_id<>cid THEN RAISE EXCEPTION 'LOAD_RETRY_CASE_MISMATCH'; END IF;
 x:=t.result; attempts:=coalesce(x->'loadRetries','[]'::jsonb); n:=jsonb_array_length(attempts);
 SELECT v INTO old_attempt FROM jsonb_array_elements(attempts) v WHERE v->>'key'=retry_key;
 IF FOUND THEN
  IF old_attempt->>'actor'<>actor OR old_attempt->>'reason'<>reason THEN RAISE EXCEPTION 'CONFLICTING_LOAD_RETRY'; END IF;
  RETURN old_attempt||jsonb_build_object('idempotent',true);
 END IF;
 IF n>=3 THEN RAISE EXCEPTION 'LOAD_RETRY_LIMIT'; END IF;
 SELECT * INTO STRICT previous FROM vd_ops.verification_receipt WHERE workspace_id=w AND verification_id=aid||'-VERIFY'||CASE WHEN n=0 THEN '' ELSE '-'||n::text END;
 IF previous.status NOT IN ('FAIL','PENDING') OR previous.observed->>'retryEligible' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'LOAD_RETRY_NOT_ELIGIBLE'; END IF;
 SELECT * INTO STRICT r FROM vd_ops.operational_request WHERE workspace_id=w AND request_id=i.request_id FOR UPDATE;
 SELECT * INTO STRICT p FROM vd_ops.programme_policy WHERE workspace_id=w AND programme_id=r.programme_id AND revision=r.policy_revision FOR SHARE;
 IF p.status<>'APPROVED_DEMO' OR p.config->>'fictional_config' IS DISTINCT FROM 'true'
 OR r.current_revision<>(x->>'requestRevision')::integer OR r.commercial_revision<>(x->>'commercialRevision')::integer
 OR NOT EXISTS(SELECT 1 FROM vd_ops.commercial_record b WHERE b.workspace_id=w AND b.commercial_id=r.commercial_id AND b.current_revision=r.commercial_revision)
 OR NOT EXISTS(SELECT 1 FROM vd_ops.operational_request q WHERE q.workspace_id=w AND q.request_id=x->>'targetId' AND q.state='LOADED_UNVERIFIED' AND q.commercial_revision=r.commercial_revision)
 THEN RAISE EXCEPTION 'LOAD_RETRY_REFERENCE_CHANGED'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_array(source_line_id,mapping_id,sku,quantity,currency,funding_minor,'SUCCESS') ORDER BY source_line_id),'[]'::jsonb),
        coalesce(jsonb_agg(jsonb_build_array(source_line_id,status) ORDER BY source_line_id),'[]'::jsonb)
 INTO normalized,before_rows FROM vd_ops.load_line WHERE workspace_id=w AND action_id=aid;
 SELECT coalesce(jsonb_agg(jsonb_build_array(v->0,v->1,v->2,v->3,v->4,v->6,'SUCCESS') ORDER BY v->>0),'[]'::jsonb) INTO expected FROM jsonb_array_elements(x->'expectedLines') v;
 IF normalized IS DISTINCT FROM expected OR jsonb_array_length(expected)=0 THEN RAISE EXCEPTION 'LOAD_RETRY_LINE_SCOPE_CHANGED'; END IF;
 UPDATE vd_ops.load_line SET status='SUCCESS' WHERE workspace_id=w AND action_id=aid AND status IN ('PENDING','FAILED');
 GET DIAGNOSTICS affected=ROW_COUNT;
 IF affected=0 THEN RAISE EXCEPTION 'LOAD_RETRY_NO_PENDING_LINES'; END IF;
 attempt:=jsonb_build_object('key',retry_key,'attempt',n+1,'actor',actor,'reason',reason,'priorVerificationId',previous.verification_id,'before',before_rows,'completedLines',affected,'at',now(),'state','AWAITING_VERIFICATION');
 UPDATE vd_ops.operational_transaction SET status='SUCCESS',result=x||jsonb_build_object('loadRetries',attempts||jsonb_build_array(attempt)) WHERE workspace_id=w AND action_id=aid;
 RETURN attempt;
END $$;
