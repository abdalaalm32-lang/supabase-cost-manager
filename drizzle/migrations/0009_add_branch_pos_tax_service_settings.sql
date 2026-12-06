ALTER TABLE public.branches
  ADD COLUMN tax_rate numeric(7,4) NOT NULL DEFAULT 0,
  ADD COLUMN service_rate numeric(7,4) NOT NULL DEFAULT 0,
  ADD COLUMN tax_includes_service boolean NOT NULL DEFAULT true;

ALTER TABLE public.branches
  ADD CONSTRAINT branches_tax_rate_range CHECK (tax_rate >= 0 AND tax_rate <= 100),
  ADD CONSTRAINT branches_service_rate_range CHECK (service_rate >= 0 AND service_rate <= 100);

ALTER TABLE public.pos_sales
  ADD COLUMN service_rate numeric(7,4) NOT NULL DEFAULT 0,
  ADD COLUMN service_amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN tax_includes_service boolean NOT NULL DEFAULT true;

ALTER TABLE public.pos_sales
  ADD CONSTRAINT pos_sales_service_rate_range CHECK (service_rate >= 0 AND service_rate <= 100),
  ADD CONSTRAINT pos_sales_service_amount_nonnegative CHECK (service_amount >= 0);

COMMENT ON COLUMN public.branches.tax_rate IS 'Default POS tax percentage for this branch; zero disables tax on new invoices.';
COMMENT ON COLUMN public.branches.service_rate IS 'Default POS service percentage for this branch; zero disables service on new invoices.';
COMMENT ON COLUMN public.branches.tax_includes_service IS 'When true, POS tax is calculated after adding service to the discounted items subtotal.';
COMMENT ON COLUMN public.pos_sales.service_rate IS 'Service percentage captured from the branch when this sale was saved.';
COMMENT ON COLUMN public.pos_sales.service_amount IS 'Service value captured for this sale; legacy sales remain zero.';
COMMENT ON COLUMN public.pos_sales.tax_includes_service IS 'Tax basis captured for this sale to preserve historical recalculation and reprints.';