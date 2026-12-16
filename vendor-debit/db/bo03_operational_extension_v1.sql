-- BO-03A: additive fictional records on existing vd_ops; never creates an external team UI.
-- No financial write adapter or policy activation. Cross-record identity, currency, eligibility,
-- aggregate allocation limits, approval scope and independent receipts enforced in BO-03D/04 before writes.
BEGIN;
CREATE TABLE vd_ops.business_entity (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  entity_id text NOT NULL,
  country_code text NOT NULL,
  branch_code text NOT NULL,
  label text NOT NULL,
  PRIMARY KEY(workspace_id,entity_id),
  UNIQUE(workspace_id,country_code,branch_code),
  FOREIGN KEY (workspace_id,country_code) REFERENCES vd_ops.country(workspace_id,country_code)
);

CREATE TABLE vd_ops.bo_evidence (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  evidence_id text NOT NULL,
  kind text NOT NULL CHECK(kind IN ('INVOICE','INVENTORY','RETURN','POD','POS_EDI','CLAIM_EXPORT','PAYMENT_REPORT','CREDIT_NOTE','PROGRAMME','APPROVAL','POSTING_RECEIPT','INVOICE_REQUEST','OTHER')),
  source_ref text NOT NULL,
  source_revision integer NOT NULL CHECK(source_revision>0),
  sha256 text CHECK(sha256 ~ '^[a-f0-9]{64}$'),
  observed_at timestamptz NOT NULL,
  PRIMARY KEY(workspace_id,evidence_id),
  UNIQUE(workspace_id,kind,source_ref,source_revision)
);

CREATE TABLE vd_ops.business_event (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  event_id text NOT NULL,
  event_type text NOT NULL CHECK(event_type IN ('SALE','RETURN','INVENTORY','PRICE_PROTECTION','REBATE','INVOICE_VARIANCE','INVOICE_QUANTITY','POS_REPORT')),
  entity_id text NOT NULL,
  programme_id text NOT NULL,
  event_date date NOT NULL,
  invoice_number text,
  invoice_line_id text,
  original_event_id text,
  eligible_invoice_id text,
  eligible_invoice_line_id text,
  rma_ref text,
  mapping_id text,
  sku text,
  commercial_id text,
  commercial_revision integer,
  commercial_line_id text,
  quantity bigint CHECK(quantity>=0),
  currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  old_cost_minor bigint CHECK(old_cost_minor>=0),
  new_cost_minor bigint CHECK(new_cost_minor>=0),
  funding_minor bigint CHECK(funding_minor>=0),
  source_evidence_id text NOT NULL,
  pos_status text CHECK(pos_status IN ('PENDING','REPORTED','REJECTED','NOT_APPLICABLE')),
  edi_ref text,
  state text NOT NULL CHECK(state IN ('OBSERVED','REVERSED','PENDING','INVALID')),
  PRIMARY KEY(workspace_id,event_id),
  CHECK((mapping_id IS NULL)=(sku IS NULL)),
  CHECK((eligible_invoice_id IS NULL)=(eligible_invoice_line_id IS NULL)),
  FOREIGN KEY(workspace_id,eligible_invoice_id,eligible_invoice_line_id) REFERENCES vd_ops.eligible_sale(workspace_id,invoice_id,invoice_line_id),
  CHECK((commercial_id IS NULL AND commercial_revision IS NULL AND commercial_line_id IS NULL) OR (commercial_id IS NOT NULL AND commercial_revision IS NOT NULL AND commercial_line_id IS NOT NULL)),
  CHECK(event_type<>'SALE' OR (invoice_number IS NOT NULL AND invoice_line_id IS NOT NULL AND commercial_id IS NOT NULL AND mapping_id IS NOT NULL AND quantity>0)),
  FOREIGN KEY (workspace_id,entity_id) REFERENCES vd_ops.business_entity(workspace_id,entity_id),
  FOREIGN KEY (workspace_id,programme_id) REFERENCES vd_ops.programme(workspace_id,programme_id),
  FOREIGN KEY (workspace_id,original_event_id) REFERENCES vd_ops.business_event(workspace_id,event_id),
  FOREIGN KEY (workspace_id,mapping_id,sku) REFERENCES vd_ops.product_mapping(workspace_id,mapping_id,sku),
  FOREIGN KEY (workspace_id,commercial_id,commercial_revision,commercial_line_id) REFERENCES vd_ops.commercial_line(workspace_id,commercial_id,commercial_revision,line_id),
  FOREIGN KEY (workspace_id,source_evidence_id) REFERENCES vd_ops.bo_evidence(workspace_id,evidence_id)
);

CREATE TABLE vd_ops.bo_claim (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  claim_id text NOT NULL,
  claim_reference text NOT NULL,
  vendor_reference text NOT NULL,
  claim_type text NOT NULL CHECK(claim_type IN ('DEBIT','PRICE_PROTECTION','RTV','REBATE','INVOICE_VARIANCE','INVOICE_QUANTITY','PTR','PASS_THROUGH','CPR','OTHER')),
  origin text NOT NULL CHECK(origin IN ('SYSTEM','BUSINESS','COUNTRY','BACK_OFFICE')),
  programme_id text NOT NULL,
  entity_id text NOT NULL,
  case_id text,
  period_start date,
  period_end date,
  currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  source_evidence_id text NOT NULL,
  state text NOT NULL CHECK(state IN ('OPEN','HELD','CLOSED','CANCELLED')),
  PRIMARY KEY(workspace_id,claim_id),
  UNIQUE(workspace_id,entity_id,claim_reference),
  CHECK(period_start IS NULL OR period_end IS NULL OR period_start<=period_end),
  FOREIGN KEY (workspace_id,programme_id) REFERENCES vd_ops.programme(workspace_id,programme_id),
  FOREIGN KEY (workspace_id,entity_id) REFERENCES vd_ops.business_entity(workspace_id,entity_id),
  FOREIGN KEY (workspace_id,source_evidence_id) REFERENCES vd_ops.bo_evidence(workspace_id,evidence_id),
  FOREIGN KEY(workspace_id,case_id) REFERENCES public.vd_cases(workspace_id,case_id)
);

CREATE TABLE vd_ops.bo_claim_line (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  claim_id text NOT NULL,
  line_id text NOT NULL,
  event_id text,
  invoice_number text,
  vpn text,
  quantity bigint,
  amount_minor bigint NOT NULL ,
  unit_value_minor bigint CHECK(unit_value_minor>=0),
  old_cost_minor bigint CHECK(old_cost_minor>=0),
  new_cost_minor bigint CHECK(new_cost_minor>=0),
  source_evidence_id text NOT NULL,
  PRIMARY KEY(workspace_id,claim_id,line_id),
  FOREIGN KEY (workspace_id,claim_id) REFERENCES vd_ops.bo_claim(workspace_id,claim_id),
  FOREIGN KEY (workspace_id,event_id) REFERENCES vd_ops.business_event(workspace_id,event_id),
  FOREIGN KEY (workspace_id,source_evidence_id) REFERENCES vd_ops.bo_evidence(workspace_id,evidence_id)
);

CREATE TABLE vd_ops.bo_credit_note (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  credit_id text NOT NULL,
  vendor_id text NOT NULL,
  entity_id text NOT NULL,
  credit_reference text NOT NULL,
  vendor_reference text,
  credit_date date NOT NULL,
  currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  amount_minor bigint NOT NULL CHECK(amount_minor>0),
  source_evidence_id text NOT NULL,
  state text NOT NULL CHECK(state IN ('EXPECTED','RECEIVED','HELD','REVERSED')),
  PRIMARY KEY(workspace_id,credit_id),
  UNIQUE(workspace_id,vendor_id,entity_id,credit_reference),
  FOREIGN KEY (workspace_id,vendor_id) REFERENCES vd_ops.vendor(workspace_id,vendor_id),
  FOREIGN KEY (workspace_id,entity_id) REFERENCES vd_ops.business_entity(workspace_id,entity_id),
  FOREIGN KEY (workspace_id,source_evidence_id) REFERENCES vd_ops.bo_evidence(workspace_id,evidence_id)
);

CREATE TABLE vd_ops.bo_payment_report (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  report_id text NOT NULL,
  vendor_id text NOT NULL,
  entity_id text NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL CHECK(period_end>=period_start),
  source_evidence_id text NOT NULL,
  status text NOT NULL CHECK(status IN ('COMPLETE','PARTIAL','PENDING','FAILED')),
  PRIMARY KEY(workspace_id,report_id),
  FOREIGN KEY (workspace_id,vendor_id) REFERENCES vd_ops.vendor(workspace_id,vendor_id),
  FOREIGN KEY (workspace_id,entity_id) REFERENCES vd_ops.business_entity(workspace_id,entity_id),
  FOREIGN KEY (workspace_id,source_evidence_id) REFERENCES vd_ops.bo_evidence(workspace_id,evidence_id)
);

CREATE TABLE vd_ops.bo_payment_line (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  report_id text NOT NULL,
  line_id text NOT NULL,
  credit_id text,
  vendor_reference text NOT NULL,
  invoice_number text,
  vpn text,
  ship_date date,
  paid_quantity bigint,
  currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  paid_minor bigint NOT NULL ,
  is_return boolean NOT NULL DEFAULT false,
  PRIMARY KEY(workspace_id,report_id,line_id),
  FOREIGN KEY (workspace_id,report_id) REFERENCES vd_ops.bo_payment_report(workspace_id,report_id),
  FOREIGN KEY (workspace_id,credit_id) REFERENCES vd_ops.bo_credit_note(workspace_id,credit_id)
);

CREATE TABLE vd_ops.bo_allocation (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  allocation_id text NOT NULL,
  credit_id text NOT NULL,
  claim_id text NOT NULL,
  claim_line_id text NOT NULL,
  report_id text,
  payment_line_id text,
  amount_minor bigint NOT NULL CHECK(amount_minor>0),
  idempotency_key text NOT NULL,
  state text NOT NULL CHECK(state IN ('DRAFT','POSTED','REVERSED')),
  verification_evidence_id text,
  PRIMARY KEY(workspace_id,allocation_id),
  UNIQUE(workspace_id,idempotency_key),
  CHECK((report_id IS NULL)=(payment_line_id IS NULL)),
  CHECK(state<>'POSTED' OR verification_evidence_id IS NOT NULL),
  FOREIGN KEY (workspace_id,credit_id) REFERENCES vd_ops.bo_credit_note(workspace_id,credit_id),
  FOREIGN KEY (workspace_id,claim_id,claim_line_id) REFERENCES vd_ops.bo_claim_line(workspace_id,claim_id,line_id),
  FOREIGN KEY (workspace_id,report_id,payment_line_id) REFERENCES vd_ops.bo_payment_line(workspace_id,report_id,line_id),
  FOREIGN KEY (workspace_id,verification_evidence_id) REFERENCES vd_ops.bo_evidence(workspace_id,evidence_id)
);

CREATE TABLE vd_ops.bo_country_split (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  split_id text NOT NULL,
  programme_id text NOT NULL,
  entity_id text NOT NULL,
  revision integer NOT NULL CHECK(revision>0),
  currency text NOT NULL CHECK(currency ~ '^[A-Z]{3}$'),
  amount_minor bigint NOT NULL CHECK(amount_minor>=0),
  claim_id text,
  approval_evidence_id text NOT NULL,
  PRIMARY KEY(workspace_id,split_id,revision),
  FOREIGN KEY (workspace_id,programme_id) REFERENCES vd_ops.programme(workspace_id,programme_id),
  FOREIGN KEY (workspace_id,entity_id) REFERENCES vd_ops.business_entity(workspace_id,entity_id),
  FOREIGN KEY (workspace_id,claim_id) REFERENCES vd_ops.bo_claim(workspace_id,claim_id),
  FOREIGN KEY (workspace_id,approval_evidence_id) REFERENCES vd_ops.bo_evidence(workspace_id,evidence_id)
);

CREATE TABLE vd_ops.bo_recovery (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  recovery_id text NOT NULL,
  claim_id text NOT NULL,
  kind text NOT NULL CHECK(kind IN ('DISPUTE','RECLAIM','INVOICE_REQUEST','ADJUSTMENT','LOSS_REVIEW')),
  external_reference text,
  reason text NOT NULL,
  amount_minor bigint NOT NULL CHECK(amount_minor>=0),
  state text NOT NULL CHECK(state IN ('DRAFT','WAIT_EVIDENCE','SUBMITTED','ACCEPTED','REJECTED','CLOSED')),
  evidence_id text NOT NULL,
  PRIMARY KEY(workspace_id,recovery_id),
  UNIQUE(workspace_id,recovery_id,claim_id),
  FOREIGN KEY (workspace_id,claim_id) REFERENCES vd_ops.bo_claim(workspace_id,claim_id),
  FOREIGN KEY (workspace_id,evidence_id) REFERENCES vd_ops.bo_evidence(workspace_id,evidence_id)
);

CREATE TABLE vd_ops.bo_recovery_line (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  recovery_id text NOT NULL,
  claim_id text NOT NULL,
  claim_line_id text NOT NULL,
  amount_minor bigint NOT NULL CHECK(amount_minor>0),
  PRIMARY KEY(workspace_id,recovery_id,claim_id,claim_line_id),
  FOREIGN KEY (workspace_id,recovery_id,claim_id) REFERENCES vd_ops.bo_recovery(workspace_id,recovery_id,claim_id),
  FOREIGN KEY (workspace_id,claim_id,claim_line_id) REFERENCES vd_ops.bo_claim_line(workspace_id,claim_id,line_id)
);

CREATE TABLE vd_ops.bo_approval (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  approval_id text NOT NULL,
  claim_id text NOT NULL,
  recovery_id text,
  role_code text NOT NULL,
  decision text NOT NULL CHECK(decision IN ('APPROVED','REJECTED','PENDING')),
  approved_minor bigint NOT NULL CHECK(approved_minor>=0),
  scope_digest text NOT NULL CHECK(scope_digest ~ '^[a-f0-9]{64}$'),
  evidence_id text NOT NULL,
  decided_at timestamptz NOT NULL,
  PRIMARY KEY(workspace_id,approval_id),
  FOREIGN KEY (workspace_id,claim_id) REFERENCES vd_ops.bo_claim(workspace_id,claim_id),
  FOREIGN KEY (workspace_id,recovery_id,claim_id) REFERENCES vd_ops.bo_recovery(workspace_id,recovery_id,claim_id),
  FOREIGN KEY (workspace_id,evidence_id) REFERENCES vd_ops.bo_evidence(workspace_id,evidence_id)
);
CREATE UNIQUE INDEX bo_sale_source_identity ON vd_ops.business_event(workspace_id,entity_id,invoice_number,invoice_line_id) WHERE event_type='SALE';
CREATE INDEX bo_claim_reference_idx ON vd_ops.bo_claim(workspace_id,vendor_reference,entity_id);
CREATE INDEX bo_payment_identity_idx ON vd_ops.bo_payment_line(workspace_id,invoice_number,vpn);
CREATE INDEX bo_alloc_credit_idx ON vd_ops.bo_allocation(workspace_id,credit_id,state);
CREATE VIEW vd_ops.bo_fund_balance AS
SELECT c.workspace_id,c.credit_id,c.currency,c.state,c.amount_minor,
COALESCE(SUM(a.amount_minor) FILTER(WHERE a.state='POSTED'),0) AS allocated_minor,
c.amount_minor-COALESCE(SUM(a.amount_minor) FILTER(WHERE a.state='POSTED'),0) AS unallocated_minor
FROM vd_ops.bo_credit_note c LEFT JOIN vd_ops.bo_allocation a USING(workspace_id,credit_id)
GROUP BY c.workspace_id,c.credit_id,c.currency,c.state,c.amount_minor;
COMMIT;
