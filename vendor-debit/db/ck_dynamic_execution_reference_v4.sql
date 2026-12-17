-- CK-D02c: prepare an isolated execution-test workspace from connected v3 reference.
-- These policy values are test assumptions, not approved client or hosted demo policy.
DO $prepare$
DECLARE
 src constant text := 'fo-reset-ck-connected-v3';
 dst constant text := 'fo-reset-ck-dynamic-v4';
 n integer;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM vd_ops.workspace WHERE workspace_id=src AND seed_revision='CK-CONNECTED-REFERENCE-v3' AND synthetic_only) THEN RAISE EXCEPTION 'CONNECTED_V3_REQUIRED'; END IF;
 PERFORM vd_ops.clone_demo_reference(src,dst);
 -- All nine FO policies use runtime generation, not request-specific sales recipes. Fixed source preserved.
 UPDATE vd_ops.programme_policy p SET status='APPROVED_DEMO',
 config=(p.config-'commercial_activity_recipes')||jsonb_build_object(
 'commercial_activity_dynamic',jsonb_build_object('enabled',true,'revision',1,'allowAmendmentOnly',COALESCE((p.config->'commercial_activity_recipes'->r.request_id->>'allowAmendmentOnly')::boolean,false)),
 'activation_scope','ISOLATED_ADAPTER_TEST_ONLY',
 'not_approved_for_demo_runtime',true,
 'bo_claim_policy',jsonb_build_object('enabled',true,'origin',p.config->'commercial_activity_recipes'->r.request_id->>'claimOrigin','claimType','DEBIT','reportingRequired',true),
 'bo_payment_policy',jsonb_build_object('enabled',true),
 'bo_settlement_policy',jsonb_build_object('enabled',true,'allowSimulatedAP',true,'allowDispute',true,'allowRecoveryResponse',true,'allowRecoveryMatching',true))
 FROM vd_ops.operational_request r WHERE (p.workspace_id,p.programme_id,p.revision)=(r.workspace_id,r.programme_id,r.policy_revision)
 AND p.workspace_id=dst AND p.status='DRAFT' AND p.config->'commercial_activity_recipes' ? r.request_id;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>9 THEN RAISE EXCEPTION 'CONNECTED_POLICY_COUNT: %',n; END IF;
 -- Generic independent BO source routes. Preserve missing payment-completion and recovery evidence.
 INSERT INTO vd_ops.programme_policy(workspace_id,programme_id,revision,route,entry_queue,status,config)
 VALUES(dst,'P',1,'REFERENCE_ONLY','REFERENCE','APPROVED_DEMO',
 '{"fictional_config":true,"activation_scope":"ISOLATED_ADAPTER_TEST_ONLY","not_approved_for_demo_runtime":true,
 "bo_direct_entry":{"enabled":true,"origins":["SYSTEM","BUSINESS","COUNTRY"],"claimTypes":["DEBIT","PRICE_PROTECTION","RTV","REBATE"],"reportingRequired":false},
 "bo_special_claim_policy":{"PRICE_PROTECTION":{"enabled":true,"basis":"COST_DELTA","allowMatching":true},"RTV":{"enabled":true,"basis":"REGISTERED_RETURN_FUNDING","rmaRef":"CK-RMA-01","allowMatching":true,"allowPartialRateMatch":true},"REBATE":{"enabled":true,"basis":"APPROVED_COUNTRY_AMOUNT","splitRevision":1,"allowMatching":true}},
 "bo_payment_policy":{"enabled":true},
 "bo_settlement_policy":{"enabled":true,"allowSimulatedAP":true,"allowDispute":true,"allowRtvInvoiceRequest":true,"allowRecoveryResponse":true,"allowRecoveryMatching":true}}'::jsonb);
 UPDATE vd_ops.programme SET active=true WHERE workspace_id=dst AND programme_id='P';
 UPDATE vd_ops.workspace SET seed_revision='CK-DYNAMIC-EXECUTION-TEST-v4' WHERE workspace_id=dst;
END $prepare$;
