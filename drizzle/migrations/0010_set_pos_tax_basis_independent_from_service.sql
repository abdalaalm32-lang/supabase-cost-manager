ALTER TABLE public.branches ALTER COLUMN tax_includes_service SET DEFAULT false;
UPDATE public.branches SET tax_includes_service = false;
ALTER TABLE public.pos_sales ALTER COLUMN tax_includes_service SET DEFAULT false;

COMMENT ON COLUMN public.branches.tax_includes_service IS 'POS tax basis flag. New branch invoices use false: tax and service are independently calculated on discounted items.';
COMMENT ON COLUMN public.pos_sales.tax_includes_service IS 'Captured tax basis for historical recalculation; new sales use independent tax and service on discounted items.';