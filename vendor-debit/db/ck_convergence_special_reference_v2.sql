-- Extend consolidated reference with independently scoped non-promotional scenarios.
-- Isolated development only; preserve v1, draft policies and inactive routes.
DO $seed$
DECLARE w constant text := 'fo-reset-convergence-v2';
BEGIN
 IF NOT EXISTS (SELECT 1 FROM vd_ops.workspace WHERE workspace_id='fo-reset-convergence-v1' AND seed_revision='CK-CONVERGENCE-REFERENCE-v1' AND synthetic_only) THEN RAISE EXCEPTION 'CONVERGENCE_V1_REQUIRED'; END IF;
 PERFORM vd_ops.clone_demo_reference('fo-reset-convergence-v1',w);
 INSERT INTO vd_ops.business_entity(workspace_id,entity_id,country_code,branch_code,label)
 VALUES(w,'CK-FR-001','FR','001','France Demo Entity');
 -- RTV has its own agreement, invoice and original sale. Never change the existing debit's net quantity.
 INSERT INTO vd_ops.commercial_record(workspace_id,commercial_id,kind,programme_id,reseller_id,state,current_revision)
 VALUES(w,'CK-RTV-C','AGREEMENT','P','R','REFERENCE_ONLY',1);
 INSERT INTO vd_ops.commercial_revision(workspace_id,commercial_id,revision,valid_from,valid_to,cap_quantity)
 VALUES(w,'CK-RTV-C',1,'2026-12-01','2027-01-31',10);
 INSERT INTO vd_ops.commercial_line(workspace_id,commercial_id,commercial_revision,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor)
 VALUES(w,'CK-RTV-C',1,'CL','M','SKU-A',10,'GBP',10000,2000);
 INSERT INTO vd_ops.sales_order(workspace_id,order_id,commercial_id,commercial_revision,reseller_id,state,order_date)
 VALUES(w,'CK-RTV-SO','CK-RTV-C',1,'R','REFERENCE_ONLY','2026-12-05');
 INSERT INTO vd_ops.sales_order_line(workspace_id,order_id,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor)
 VALUES(w,'CK-RTV-SO','01','M','SKU-A',10,'GBP',10000,2000);
 INSERT INTO vd_ops.eligible_sale(workspace_id,invoice_id,invoice_line_id,order_id,order_line_id,commercial_id,commercial_revision,commercial_line_id,invoice_date,quantity,currency,source_ref)
 VALUES(w,'CK-RTV-INV','01','CK-RTV-SO','01','CK-RTV-C',1,'CL','2026-12-06',10,'GBP','ck-rtv-original-invoice');
 INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,observed_at) VALUES
 (w,'CK-PP-INV','INVENTORY','ck-pp-stock',1,'2026-12-07T10:00:00Z'),
 (w,'CK-PP-CLAIM','CLAIM_EXPORT','ck-pp-claim',1,'2026-12-09T10:00:00Z'),
 (w,'CK-RTV-INV-EV','INVOICE','ck-rtv-original-invoice',1,'2026-12-06T10:00:00Z'),
 (w,'CK-RTV-RET','RETURN','ck-rtv-return',1,'2026-12-09T10:00:00Z'),
 (w,'CK-RTV-CLAIM','CLAIM_EXPORT','ck-rtv-claim',1,'2026-12-10T10:00:00Z'),
 (w,'CK-REBATE-CLAIM','CLAIM_EXPORT','ck-rebate-claim',1,'2026-12-10T10:00:00Z'),
 (w,'CK-SPLIT-APP','APPROVAL','ck-rebate-split',1,'2026-12-09T10:00:00Z'),
 (w,'CK-PP-CN-EV','CREDIT_NOTE','ck-pp-credit',1,'2026-12-11T10:00:00Z'),
 (w,'CK-RTV-CN-EV','CREDIT_NOTE','ck-rtv-credit',1,'2026-12-11T10:00:00Z'),
 (w,'CK-REBATE-CN-EV','CREDIT_NOTE','ck-rebate-credit',1,'2026-12-11T10:00:00Z'),
 (w,'CK-SP-PAY','PAYMENT_REPORT','ck-special-payment-report',1,'2026-12-12T10:00:00Z');
 INSERT INTO vd_ops.business_event(workspace_id,event_id,event_type,entity_id,programme_id,event_date,mapping_id,sku,quantity,currency,old_cost_minor,new_cost_minor,source_evidence_id,state)
 VALUES(w,'CK-PP-EVT','PRICE_PROTECTION','E','P','2026-12-07','M','SKU-A',20,'GBP',2000,1000,'CK-PP-INV','OBSERVED');
 INSERT INTO vd_ops.business_event(workspace_id,event_id,event_type,entity_id,programme_id,event_date,invoice_number,invoice_line_id,eligible_invoice_id,eligible_invoice_line_id,mapping_id,sku,commercial_id,commercial_revision,commercial_line_id,quantity,currency,funding_minor,source_evidence_id,state)
 VALUES(w,'CK-RTV-SALE','SALE','E','P','2026-12-06','CK-RTV-INV','01','CK-RTV-INV','01','M','SKU-A','CK-RTV-C',1,'CL',10,'GBP',2000,'CK-RTV-INV-EV','OBSERVED');
 INSERT INTO vd_ops.business_event(workspace_id,event_id,event_type,entity_id,programme_id,event_date,invoice_number,original_event_id,rma_ref,mapping_id,sku,quantity,currency,funding_minor,source_evidence_id,state)
 VALUES(w,'CK-RTV-EVT','RETURN','E','P','2026-12-09','CK-RTV-INV','CK-RTV-SALE','CK-RMA-01','M','SKU-A',10,'GBP',2000,'CK-RTV-RET','OBSERVED');
 INSERT INTO vd_ops.bo_claim(workspace_id,claim_id,claim_reference,vendor_reference,claim_type,origin,programme_id,entity_id,period_start,period_end,currency,source_evidence_id,state) VALUES
 (w,'CK-PP1','CK-PP1','CK-PP-REF','PRICE_PROTECTION','BUSINESS','P','E','2026-12-01','2026-12-31','GBP','CK-PP-CLAIM','OPEN'),
 (w,'CK-RTV1','CK-RTV1','CK-RTV-REF','RTV','BUSINESS','P','E','2026-12-01','2026-12-31','GBP','CK-RTV-CLAIM','OPEN'),
 (w,'CK-REBATE1','CK-REBATE1','CK-REBATE-REF','REBATE','COUNTRY','P','E','2026-12-01','2026-12-31','GBP','CK-REBATE-CLAIM','OPEN');
 INSERT INTO vd_ops.bo_claim_line(workspace_id,claim_id,line_id,event_id,invoice_number,vpn,quantity,amount_minor,unit_value_minor,old_cost_minor,new_cost_minor,source_evidence_id) VALUES
 (w,'CK-PP1','L1','CK-PP-EVT',NULL,'VPN-A',20,20000,1000,2000,1000,'CK-PP-CLAIM'),
 (w,'CK-RTV1','L1','CK-RTV-EVT','CK-RTV-INV','VPN-A',10,20000,2000,NULL,NULL,'CK-RTV-CLAIM'),
 (w,'CK-REBATE1','L1',NULL,NULL,NULL,NULL,40000,NULL,NULL,NULL,'CK-REBATE-CLAIM');
 INSERT INTO vd_ops.bo_country_split(workspace_id,split_id,programme_id,entity_id,revision,currency,amount_minor,claim_id,approval_evidence_id)
 VALUES(w,'CK-SPLIT1','P','E',1,'GBP',40000,'CK-REBATE1','CK-SPLIT-APP');
 INSERT INTO vd_ops.bo_credit_note(workspace_id,credit_id,vendor_id,entity_id,credit_reference,vendor_reference,credit_date,currency,amount_minor,source_evidence_id,state) VALUES
 (w,'CK-PP-CN','V','E','CK-PP-CN','CK-PP-REF','2026-12-11','GBP',15000,'CK-PP-CN-EV','RECEIVED'),
 (w,'CK-RTV-CN','V','E','CK-RTV-CN','CK-RTV-REF','2026-12-11','GBP',18000,'CK-RTV-CN-EV','RECEIVED'),
 (w,'CK-REBATE-CN','V','E','CK-REBATE-CN','CK-REBATE-REF','2026-12-11','GBP',40000,'CK-REBATE-CN-EV','RECEIVED');
 INSERT INTO vd_ops.bo_payment_report(workspace_id,report_id,vendor_id,entity_id,period_start,period_end,source_evidence_id,status)
 VALUES(w,'CK-SP-REPORT','V','E','2026-12-01','2026-12-31','CK-SP-PAY','COMPLETE');
 INSERT INTO vd_ops.bo_payment_line(workspace_id,report_id,line_id,credit_id,vendor_reference,invoice_number,vpn,paid_quantity,currency,paid_minor) VALUES
 (w,'CK-SP-REPORT','PP','CK-PP-CN','CK-PP-REF',NULL,'VPN-A',15,'GBP',15000),
 (w,'CK-SP-REPORT','RTV','CK-RTV-CN','CK-RTV-REF','CK-RTV-INV','VPN-A',10,'GBP',18000),
 (w,'CK-SP-REPORT','REBATE','CK-REBATE-CN','CK-REBATE-REF',NULL,NULL,NULL,'GBP',40000);
 UPDATE vd_ops.workspace SET seed_revision='CK-CONVERGENCE-REFERENCE-v2' WHERE workspace_id=w;
END $seed$;
