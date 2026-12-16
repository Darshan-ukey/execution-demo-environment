-- FO-03A additive fictional operational schema v1. No seed, real business data, or policy activation.
-- Apply only on isolated development DB; existing public case ledger remains authoritative.
-- Cross-record scope, policy, version and line totals require transactional adapter validation (FO-03D/04).
BEGIN;
CREATE SCHEMA vd_ops;

CREATE TABLE vd_ops.workspace (
  workspace_id text PRIMARY KEY,
  synthetic_only boolean NOT NULL DEFAULT true CHECK (synthetic_only),
  seed_revision text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE vd_ops.country (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  country_code text NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  timezone text NOT NULL,
  source_aliases text[] NOT NULL DEFAULT '{}',
  PRIMARY KEY (workspace_id,country_code)
);

CREATE TABLE vd_ops.vendor (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  vendor_id text NOT NULL,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (workspace_id,vendor_id)
);

CREATE TABLE vd_ops.reseller (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  reseller_id text NOT NULL,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (workspace_id,reseller_id)
);

CREATE TABLE vd_ops.end_user (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  end_user_id text NOT NULL,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (workspace_id,end_user_id)
);

CREATE TABLE vd_ops.distributor (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  distributor_id text NOT NULL,
  name text NOT NULL,
  PRIMARY KEY (workspace_id,distributor_id)
);

CREATE TABLE vd_ops.programme (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  programme_id text NOT NULL,
  vendor_id text NOT NULL,
  country_code text NOT NULL,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  active boolean NOT NULL DEFAULT false,
  PRIMARY KEY (workspace_id,programme_id),
  FOREIGN KEY (workspace_id,vendor_id) REFERENCES vd_ops.vendor (workspace_id,vendor_id),
  FOREIGN KEY (workspace_id,country_code) REFERENCES vd_ops.country (workspace_id,country_code)
);

CREATE TABLE vd_ops.programme_policy (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  programme_id text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  route text NOT NULL CHECK (route IN ('SO_COP_SUBMIT','APPROVE_SOCOP','AMEND_CREATE_ACOP','APPROVE_UPLOAD','REFERENCE_ONLY','NEW_PROGRAM')),
  entry_queue text NOT NULL CHECK (entry_queue IN ('SO_COP','BID','PRELOAD','REFERENCE')),
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','APPROVED_DEMO','RETIRED')),
  config jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(config)='object'),
  source_refs jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(source_refs)='array'),
  effective_from date,
  effective_to date,
  CHECK (effective_from IS NULL OR effective_to IS NULL OR effective_from <= effective_to),
  PRIMARY KEY (workspace_id,programme_id,revision),
  FOREIGN KEY (workspace_id,programme_id) REFERENCES vd_ops.programme (workspace_id,programme_id)
);

CREATE TABLE vd_ops.entitlement (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  entitlement_id text NOT NULL,
  programme_id text NOT NULL,
  reseller_id text NOT NULL,
  end_user_id text,
  distributor_id text,
  valid_from date NOT NULL,
  valid_to date NOT NULL CHECK (valid_to >= valid_from),
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (workspace_id,entitlement_id),
  FOREIGN KEY (workspace_id,programme_id) REFERENCES vd_ops.programme (workspace_id,programme_id),
  FOREIGN KEY (workspace_id,reseller_id) REFERENCES vd_ops.reseller (workspace_id,reseller_id),
  FOREIGN KEY (workspace_id,end_user_id) REFERENCES vd_ops.end_user (workspace_id,end_user_id),
  FOREIGN KEY (workspace_id,distributor_id) REFERENCES vd_ops.distributor (workspace_id,distributor_id)
);

CREATE TABLE vd_ops.product (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  sku text NOT NULL,
  description text,
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (workspace_id,sku)
);

CREATE TABLE vd_ops.product_mapping (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  mapping_id text NOT NULL,
  vendor_id text NOT NULL,
  country_code text NOT NULL,
  vpn text NOT NULL,
  sku text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  valid_from date NOT NULL,
  valid_to date NOT NULL CHECK (valid_to >= valid_from),
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (workspace_id,mapping_id),
  UNIQUE (workspace_id,vendor_id,country_code,vpn,revision),
  UNIQUE (workspace_id,mapping_id,sku),
  FOREIGN KEY (workspace_id,vendor_id) REFERENCES vd_ops.vendor (workspace_id,vendor_id),
  FOREIGN KEY (workspace_id,country_code) REFERENCES vd_ops.country (workspace_id,country_code),
  FOREIGN KEY (workspace_id,sku) REFERENCES vd_ops.product (workspace_id,sku)
);

CREATE TABLE vd_ops.product_price (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  mapping_id text NOT NULL,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  revision integer NOT NULL CHECK (revision > 0),
  base_minor bigint NOT NULL CHECK (base_minor >= 0),
  net_minor bigint CHECK (net_minor >= 0),
  valid_from date NOT NULL,
  valid_to date NOT NULL CHECK (valid_to >= valid_from),
  PRIMARY KEY (workspace_id,mapping_id,currency,revision),
  FOREIGN KEY (workspace_id,mapping_id) REFERENCES vd_ops.product_mapping (workspace_id,mapping_id)
);

CREATE TABLE vd_ops.commercial_record (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  commercial_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('BID','AGREEMENT')),
  programme_id text NOT NULL,
  reseller_id text NOT NULL,
  end_user_id text,
  state text NOT NULL,
  current_revision integer NOT NULL CHECK (current_revision > 0),
  PRIMARY KEY (workspace_id,commercial_id),
  FOREIGN KEY (workspace_id,programme_id) REFERENCES vd_ops.programme (workspace_id,programme_id),
  FOREIGN KEY (workspace_id,reseller_id) REFERENCES vd_ops.reseller (workspace_id,reseller_id),
  FOREIGN KEY (workspace_id,end_user_id) REFERENCES vd_ops.end_user (workspace_id,end_user_id)
);

CREATE TABLE vd_ops.authorization (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  approval_ref text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  programme_id text NOT NULL,
  commercial_id text,
  reseller_id text NOT NULL,
  end_user_id text,
  distributor_id text,
  status text NOT NULL CHECK (status IN ('APPROVED','PENDING','REVOKED','EXPIRED','UNKNOWN')),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  valid_from date NOT NULL,
  valid_to date NOT NULL CHECK (valid_to >= valid_from),
  PRIMARY KEY (workspace_id,approval_ref,revision),
  FOREIGN KEY (workspace_id,programme_id) REFERENCES vd_ops.programme (workspace_id,programme_id),
  FOREIGN KEY (workspace_id,commercial_id) REFERENCES vd_ops.commercial_record (workspace_id,commercial_id),
  FOREIGN KEY (workspace_id,reseller_id) REFERENCES vd_ops.reseller (workspace_id,reseller_id),
  FOREIGN KEY (workspace_id,end_user_id) REFERENCES vd_ops.end_user (workspace_id,end_user_id),
  FOREIGN KEY (workspace_id,distributor_id) REFERENCES vd_ops.distributor (workspace_id,distributor_id)
);

CREATE TABLE vd_ops.document_revision (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  document_id text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  approval_ref text NOT NULL,
  approval_revision integer NOT NULL,
  sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  source_locator text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id,document_id,revision),
  FOREIGN KEY (workspace_id,approval_ref,approval_revision) REFERENCES vd_ops.authorization (workspace_id,approval_ref,revision)
);

CREATE TABLE vd_ops.authorization_line (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  approval_ref text NOT NULL,
  approval_revision integer NOT NULL,
  line_id text NOT NULL,
  mapping_id text NOT NULL,
  sku text NOT NULL,
  quantity bigint NOT NULL CHECK (quantity > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  base_minor bigint CHECK (base_minor >= 0),
  net_minor bigint CHECK (net_minor >= 0),
  funding_minor bigint CHECK (funding_minor >= 0),
  pricing_mode text,
  selected_source_field text,
  source_values_minor jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(source_values_minor)='object'),
  FOREIGN KEY (workspace_id,mapping_id,sku) REFERENCES vd_ops.product_mapping (workspace_id,mapping_id,sku),
  PRIMARY KEY (workspace_id,approval_ref,approval_revision,line_id),
  FOREIGN KEY (workspace_id,approval_ref,approval_revision) REFERENCES vd_ops.authorization (workspace_id,approval_ref,revision)
);

CREATE TABLE vd_ops.commercial_revision (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  commercial_id text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  approval_ref text,
  approval_revision integer,
  valid_from date NOT NULL,
  valid_to date NOT NULL CHECK (valid_to >= valid_from),
  cap_quantity bigint NOT NULL CHECK (cap_quantity >= 0),
  consumed_quantity bigint NOT NULL DEFAULT 0 CHECK (consumed_quantity >= 0),
  reserved_quantity bigint NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  auto_bid boolean,
  CHECK (consumed_quantity+reserved_quantity <= cap_quantity),
  CHECK ((approval_ref IS NULL) = (approval_revision IS NULL)),
  PRIMARY KEY (workspace_id,commercial_id,revision),
  FOREIGN KEY (workspace_id,commercial_id) REFERENCES vd_ops.commercial_record (workspace_id,commercial_id),
  FOREIGN KEY (workspace_id,approval_ref,approval_revision) REFERENCES vd_ops.authorization (workspace_id,approval_ref,revision)
);

ALTER TABLE vd_ops.commercial_record ADD CONSTRAINT commercial_current_revision_fk FOREIGN KEY (workspace_id,commercial_id,current_revision) REFERENCES vd_ops.commercial_revision(workspace_id,commercial_id,revision) DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE vd_ops.commercial_line (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  commercial_id text NOT NULL,
  commercial_revision integer NOT NULL,
  line_id text NOT NULL,
  mapping_id text NOT NULL,
  sku text NOT NULL,
  quantity bigint NOT NULL CHECK (quantity > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  base_minor bigint CHECK (base_minor >= 0),
  net_minor bigint CHECK (net_minor >= 0),
  funding_minor bigint CHECK (funding_minor >= 0),
  pricing_mode text,
  selected_source_field text,
  source_values_minor jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(source_values_minor)='object'),
  FOREIGN KEY (workspace_id,mapping_id,sku) REFERENCES vd_ops.product_mapping (workspace_id,mapping_id,sku),
  PRIMARY KEY (workspace_id,commercial_id,commercial_revision,line_id),
  FOREIGN KEY (workspace_id,commercial_id,commercial_revision) REFERENCES vd_ops.commercial_revision (workspace_id,commercial_id,revision)
);

CREATE TABLE vd_ops.sales_order (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  order_id text NOT NULL,
  commercial_id text NOT NULL,
  commercial_revision integer NOT NULL,
  reseller_id text NOT NULL,
  end_user_id text,
  state text NOT NULL,
  order_date date,
  PRIMARY KEY (workspace_id,order_id),
  FOREIGN KEY (workspace_id,commercial_id,commercial_revision) REFERENCES vd_ops.commercial_revision (workspace_id,commercial_id,revision),
  FOREIGN KEY (workspace_id,reseller_id) REFERENCES vd_ops.reseller (workspace_id,reseller_id),
  FOREIGN KEY (workspace_id,end_user_id) REFERENCES vd_ops.end_user (workspace_id,end_user_id)
);

CREATE TABLE vd_ops.sales_order_line (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  order_id text NOT NULL,
  line_id text NOT NULL,
  mapping_id text NOT NULL,
  sku text NOT NULL,
  quantity bigint NOT NULL CHECK (quantity > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  base_minor bigint CHECK (base_minor >= 0),
  net_minor bigint CHECK (net_minor >= 0),
  funding_minor bigint CHECK (funding_minor >= 0),
  pricing_mode text,
  selected_source_field text,
  source_values_minor jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(source_values_minor)='object'),
  FOREIGN KEY (workspace_id,mapping_id,sku) REFERENCES vd_ops.product_mapping (workspace_id,mapping_id,sku),
  PRIMARY KEY (workspace_id,order_id,line_id),
  FOREIGN KEY (workspace_id,order_id) REFERENCES vd_ops.sales_order (workspace_id,order_id)
);

CREATE TABLE vd_ops.eligible_sale (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  invoice_id text NOT NULL,
  invoice_line_id text NOT NULL,
  order_id text NOT NULL,
  order_line_id text NOT NULL,
  commercial_id text NOT NULL,
  commercial_revision integer NOT NULL,
  commercial_line_id text NOT NULL,
  invoice_date date NOT NULL,
  quantity bigint NOT NULL CHECK (quantity > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  source_ref text NOT NULL,
  PRIMARY KEY (workspace_id,invoice_id,invoice_line_id),
  FOREIGN KEY (workspace_id,order_id,order_line_id) REFERENCES vd_ops.sales_order_line (workspace_id,order_id,line_id),
  FOREIGN KEY (workspace_id,commercial_id,commercial_revision,commercial_line_id) REFERENCES vd_ops.commercial_line (workspace_id,commercial_id,commercial_revision,line_id)
);

CREATE TABLE vd_ops.operational_request (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  request_id text NOT NULL,
  programme_id text NOT NULL,
  policy_revision integer NOT NULL,
  commercial_id text NOT NULL,
  commercial_revision integer NOT NULL,
  parent_request_id text,
  creation_intent_key text,
  order_id text,
  reseller_id text NOT NULL,
  end_user_id text,
  queue text NOT NULL CHECK (queue IN ('SO_COP','BID','PRELOAD','REFERENCE')),
  state text NOT NULL,
  current_revision integer NOT NULL CHECK (current_revision > 0),
  received_at timestamptz NOT NULL,
  PRIMARY KEY (workspace_id,request_id),
  UNIQUE (workspace_id,creation_intent_key),
  FOREIGN KEY (workspace_id,programme_id,policy_revision) REFERENCES vd_ops.programme_policy (workspace_id,programme_id,revision),
  FOREIGN KEY (workspace_id,commercial_id,commercial_revision) REFERENCES vd_ops.commercial_revision (workspace_id,commercial_id,revision),
  FOREIGN KEY (workspace_id,parent_request_id) REFERENCES vd_ops.operational_request (workspace_id,request_id),
  FOREIGN KEY (workspace_id,order_id) REFERENCES vd_ops.sales_order (workspace_id,order_id),
  FOREIGN KEY (workspace_id,reseller_id) REFERENCES vd_ops.reseller (workspace_id,reseller_id),
  FOREIGN KEY (workspace_id,end_user_id) REFERENCES vd_ops.end_user (workspace_id,end_user_id)
);

CREATE TABLE vd_ops.request_revision (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  request_id text NOT NULL,
  revision integer NOT NULL CHECK (revision > 0),
  end_date date,
  end_user_name text,
  eu_number text,
  cop_end_user_source_number text,
  bundle_flag text,
  kit_sku text,
  applies_cop boolean,
  combinability text,
  route_fields jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(route_fields)='object'),
  PRIMARY KEY (workspace_id,request_id,revision),
  FOREIGN KEY (workspace_id,request_id) REFERENCES vd_ops.operational_request (workspace_id,request_id)
);

ALTER TABLE vd_ops.operational_request ADD CONSTRAINT request_current_revision_fk FOREIGN KEY (workspace_id,request_id,current_revision) REFERENCES vd_ops.request_revision(workspace_id,request_id,revision) DEFERRABLE INITIALLY DEFERRED;

CREATE TABLE vd_ops.request_line (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  request_id text NOT NULL,
  request_revision integer NOT NULL,
  line_id text NOT NULL,
  mapping_id text NOT NULL,
  sku text NOT NULL,
  quantity bigint NOT NULL CHECK (quantity > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  base_minor bigint CHECK (base_minor >= 0),
  net_minor bigint CHECK (net_minor >= 0),
  funding_minor bigint CHECK (funding_minor >= 0),
  pricing_mode text,
  selected_source_field text,
  source_values_minor jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(source_values_minor)='object'),
  FOREIGN KEY (workspace_id,mapping_id,sku) REFERENCES vd_ops.product_mapping (workspace_id,mapping_id,sku),
  PRIMARY KEY (workspace_id,request_id,request_revision,line_id),
  FOREIGN KEY (workspace_id,request_id,request_revision) REFERENCES vd_ops.request_revision (workspace_id,request_id,revision)
);

CREATE TABLE vd_ops.promotion (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  promotion_id text NOT NULL,
  commercial_id text NOT NULL,
  commercial_revision integer NOT NULL,
  state text NOT NULL,
  PRIMARY KEY (workspace_id,promotion_id),
  FOREIGN KEY (workspace_id,commercial_id,commercial_revision) REFERENCES vd_ops.commercial_revision (workspace_id,commercial_id,revision)
);

CREATE TABLE vd_ops.promotion_line (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  promotion_id text NOT NULL,
  line_id text NOT NULL,
  mapping_id text NOT NULL,
  sku text NOT NULL,
  quantity bigint NOT NULL CHECK (quantity > 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  base_minor bigint CHECK (base_minor >= 0),
  net_minor bigint CHECK (net_minor >= 0),
  funding_minor bigint CHECK (funding_minor >= 0),
  pricing_mode text,
  selected_source_field text,
  source_values_minor jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(source_values_minor)='object'),
  FOREIGN KEY (workspace_id,mapping_id,sku) REFERENCES vd_ops.product_mapping (workspace_id,mapping_id,sku),
  PRIMARY KEY (workspace_id,promotion_id,line_id),
  FOREIGN KEY (workspace_id,promotion_id) REFERENCES vd_ops.promotion (workspace_id,promotion_id)
);

CREATE TABLE vd_ops.action_intent (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  intent_id text NOT NULL,
  case_id text NOT NULL,
  request_id text NOT NULL,
  expected_request_revision integer NOT NULL,
  expected_commercial_revision integer NOT NULL,
  action_type text NOT NULL CHECK (action_type IN ('SUBMIT_REQUEST','APPROVE_AMENDMENT','AMEND_AND_CREATE_CHILD','APPROVE_PRELOAD','UPLOAD','LINK_CONTEXT')),
  idempotency_key text NOT NULL,
  input_sha256 text NOT NULL CHECK (input_sha256 ~ '^[a-f0-9]{64}$'),
  validated_payload jsonb NOT NULL CHECK (jsonb_typeof(validated_payload)='object'),
  authorized_actor text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id,intent_id),
  UNIQUE (workspace_id,idempotency_key),
  FOREIGN KEY (workspace_id,request_id,expected_request_revision) REFERENCES vd_ops.request_revision (workspace_id,request_id,revision),
  FOREIGN KEY (workspace_id,case_id) REFERENCES public.vd_cases(workspace_id,case_id)
);

CREATE TABLE vd_ops.operational_transaction (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  action_id text NOT NULL,
  intent_id text NOT NULL,
  status text NOT NULL CHECK (status IN ('PENDING','FAILED','PARTIAL','SUCCESS')),
  result jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(result)='object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id,action_id),
  UNIQUE (workspace_id,intent_id),
  FOREIGN KEY (workspace_id,intent_id) REFERENCES vd_ops.action_intent (workspace_id,intent_id)
);

CREATE TABLE vd_ops.load_line (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  action_id text NOT NULL,
  source_line_id text NOT NULL,
  mapping_id text NOT NULL,
  sku text NOT NULL,
  quantity bigint NOT NULL CHECK (quantity > 0),
  funding_minor bigint NOT NULL CHECK (funding_minor >= 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  status text NOT NULL CHECK (status IN ('PENDING','FAILED','SUCCESS')),
  PRIMARY KEY (workspace_id,action_id,source_line_id),
  FOREIGN KEY (workspace_id,action_id) REFERENCES vd_ops.operational_transaction (workspace_id,action_id),
  FOREIGN KEY (workspace_id,mapping_id,sku) REFERENCES vd_ops.product_mapping (workspace_id,mapping_id,sku)
);

CREATE TABLE vd_ops.verification_receipt (
  workspace_id text NOT NULL REFERENCES vd_ops.workspace(workspace_id),
  verification_id text NOT NULL,
  action_id text NOT NULL,
  expected jsonb NOT NULL,
  observed jsonb NOT NULL,
  status text NOT NULL CHECK (status IN ('PASS','FAIL','PENDING')),
  verified_by text NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id,verification_id),
  FOREIGN KEY (workspace_id,action_id) REFERENCES vd_ops.operational_transaction (workspace_id,action_id)
);

CREATE INDEX ops_request_queue_idx ON vd_ops.operational_request(workspace_id,queue,state,received_at);

CREATE INDEX ops_mapping_lookup_idx ON vd_ops.product_mapping(workspace_id,vendor_id,country_code,vpn,valid_from,valid_to);

CREATE INDEX ops_entitlement_lookup_idx ON vd_ops.entitlement(workspace_id,programme_id,reseller_id,valid_from,valid_to);
COMMIT;
