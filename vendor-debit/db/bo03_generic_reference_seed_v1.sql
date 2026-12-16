-- Minimal generic BO reference seed. Independent facts only; not final scenario oracle or production data.
-- No case creation, agent runs, posting, policy activation, emails or simulated team actions.
BEGIN;
INSERT INTO vd_ops.workspace(workspace_id,seed_revision) VALUES('bo03-generic-reference-v1','BO-REFERENCE-1');
INSERT INTO vd_ops.country(workspace_id,country_code,timezone) VALUES('bo03-generic-reference-v1','GB','Europe/London');
INSERT INTO vd_ops.vendor(workspace_id,vendor_id,name) VALUES('bo03-generic-reference-v1','V','Example Vendor');
INSERT INTO vd_ops.reseller(workspace_id,reseller_id,name) VALUES('bo03-generic-reference-v1','R','Example Reseller');
INSERT INTO vd_ops.programme(workspace_id,programme_id,vendor_id,country_code,currency,active) VALUES('bo03-generic-reference-v1','P','V','GB','GBP',false);
INSERT INTO vd_ops.business_entity(workspace_id,entity_id,country_code,branch_code,label) VALUES('bo03-generic-reference-v1','E','GB','001','Example Entity');
INSERT INTO vd_ops.product(workspace_id,sku) VALUES('bo03-generic-reference-v1','SKU-A');
INSERT INTO vd_ops.product_mapping(workspace_id,mapping_id,vendor_id,country_code,vpn,sku,revision,valid_from,valid_to) VALUES('bo03-generic-reference-v1','M','V','GB','VPN-A','SKU-A',1,'2026-12-01','2027-01-31');
INSERT INTO vd_ops.commercial_record(workspace_id,commercial_id,kind,programme_id,reseller_id,state,current_revision) VALUES('bo03-generic-reference-v1','C','AGREEMENT','P','R','REFERENCE_ONLY',1);
INSERT INTO vd_ops.commercial_revision(workspace_id,commercial_id,revision,valid_from,valid_to,cap_quantity) VALUES('bo03-generic-reference-v1','C',1,'2026-12-01','2027-01-31',100);
INSERT INTO vd_ops.commercial_line(workspace_id,commercial_id,commercial_revision,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) VALUES('bo03-generic-reference-v1','C',1,'CL','M','SKU-A',100,'GBP',10000,2000);
INSERT INTO vd_ops.sales_order(workspace_id,order_id,commercial_id,commercial_revision,reseller_id,state,order_date) VALUES('bo03-generic-reference-v1','SO', 'C',1,'R','REFERENCE_ONLY','2026-12-05');
INSERT INTO vd_ops.sales_order_line(workspace_id,order_id,line_id,mapping_id,sku,quantity,currency,base_minor,funding_minor) VALUES('bo03-generic-reference-v1','SO','SL','M','SKU-A',80,'GBP',10000,2000);
INSERT INTO vd_ops.eligible_sale(workspace_id,invoice_id,invoice_line_id,order_id,order_line_id,commercial_id,commercial_revision,commercial_line_id,invoice_date,quantity,currency,source_ref) VALUES('bo03-generic-reference-v1','000123','01','SO','SL','C',1,'CL','2026-12-06',80,'GBP','fictional-invoice-000123');
INSERT INTO vd_ops.bo_evidence(workspace_id,evidence_id,kind,source_ref,source_revision,observed_at) VALUES
('bo03-generic-reference-v1','EV-INV','INVOICE','fictional-invoice-000123',1,'2026-12-06T10:00:00Z'),
('bo03-generic-reference-v1','EV-RET','RETURN','fictional-return-1',1,'2026-12-07T10:00:00Z'),
('bo03-generic-reference-v1','EV-POS','POS_EDI','fictional-reporting-1',1,'2026-12-08T10:00:00Z'),
('bo03-generic-reference-v1','EV-CLAIM','CLAIM_EXPORT','fictional-claim-1',1,'2026-12-09T10:00:00Z'),
('bo03-generic-reference-v1','EV-CN1','CREDIT_NOTE','fictional-credit-1',1,'2026-12-10T10:00:00Z'),
('bo03-generic-reference-v1','EV-CN2','CREDIT_NOTE','fictional-credit-2',1,'2026-12-11T10:00:00Z'),
('bo03-generic-reference-v1','EV-CN3','CREDIT_NOTE','fictional-credit-without-claim',1,'2026-12-12T10:00:00Z'),
('bo03-generic-reference-v1','EV-PAY','PAYMENT_REPORT','fictional-payment-report-1',1,'2026-12-13T10:00:00Z');
INSERT INTO vd_ops.business_event(workspace_id,event_id,event_type,entity_id,programme_id,event_date,invoice_number,invoice_line_id,eligible_invoice_id,eligible_invoice_line_id,mapping_id,sku,commercial_id,commercial_revision,commercial_line_id,quantity,currency,funding_minor,source_evidence_id,pos_status,edi_ref,state) VALUES
('bo03-generic-reference-v1','SALE1','SALE','E','P','2026-12-06','000123','01','000123','01','M','SKU-A','C',1,'CL',80,'GBP',2000,'EV-INV','REPORTED','EDI-DEMO-1','OBSERVED');
INSERT INTO vd_ops.business_event(workspace_id,event_id,event_type,entity_id,programme_id,event_date,invoice_number,original_event_id,mapping_id,sku,quantity,currency,source_evidence_id,state) VALUES
('bo03-generic-reference-v1','RETURN1','RETURN','E','P','2026-12-07','000123','SALE1','M','SKU-A',5,'GBP','EV-RET','OBSERVED'),
('bo03-generic-reference-v1','POS1','POS_REPORT','E','P','2026-12-08','000123','SALE1','M','SKU-A',80,'GBP','EV-POS','OBSERVED');
INSERT INTO vd_ops.bo_claim(workspace_id,claim_id,claim_reference,vendor_reference,claim_type,origin,programme_id,entity_id,period_start,period_end,currency,source_evidence_id,state) VALUES('bo03-generic-reference-v1','CLAIM1','DN-DEMO-1','REF-DEMO-1','DEBIT','SYSTEM','P','E','2026-12-01','2026-12-31','GBP','EV-CLAIM','OPEN');
INSERT INTO vd_ops.bo_claim_line(workspace_id,claim_id,line_id,event_id,invoice_number,vpn,quantity,amount_minor,unit_value_minor,source_evidence_id) VALUES('bo03-generic-reference-v1','CLAIM1','L1','SALE1','000123','VPN-A',75,150000,2000,'EV-CLAIM');
INSERT INTO vd_ops.bo_credit_note(workspace_id,credit_id,vendor_id,entity_id,credit_reference,vendor_reference,credit_date,currency,amount_minor,source_evidence_id,state) VALUES
('bo03-generic-reference-v1','CN1','V','E','CN-DEMO-1','REF-DEMO-1','2026-12-10','GBP',100000,'EV-CN1','RECEIVED'),
('bo03-generic-reference-v1','CN2','V','E','CN-DEMO-2','REF-DEMO-1','2026-12-11','GBP',30000,'EV-CN2','RECEIVED'),
('bo03-generic-reference-v1','CN3','V','E','CN-DEMO-3','REF-NO-CLAIM','2026-12-12','GBP',40000,'EV-CN3','RECEIVED');
INSERT INTO vd_ops.bo_payment_report(workspace_id,report_id,vendor_id,entity_id,period_start,period_end,source_evidence_id,status) VALUES('bo03-generic-reference-v1','REPORT1','V','E','2026-12-01','2026-12-13','EV-PAY','COMPLETE');
INSERT INTO vd_ops.bo_payment_line(workspace_id,report_id,line_id,credit_id,vendor_reference,invoice_number,vpn,paid_quantity,currency,paid_minor,is_return) VALUES
('bo03-generic-reference-v1','REPORT1','01','CN1','REF-DEMO-1','000123','VPN-A',50,'GBP',100000,false),
('bo03-generic-reference-v1','REPORT1','02','CN2','REF-DEMO-1','000123','VPN-A',15,'GBP',30000,false);
COMMIT;
