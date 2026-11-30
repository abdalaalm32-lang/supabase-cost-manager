ALTER TABLE public.purchase_items
  ADD COLUMN IF NOT EXISTS discount_type text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS discount_value numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS discount_amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS net_total numeric NOT NULL DEFAULT 0;

UPDATE public.purchase_items SET net_total = total WHERE net_total = 0 AND total <> 0;

ALTER TABLE public.purchase_orders
  ADD COLUMN IF NOT EXISTS items_discount_total numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS invoice_discount_type text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS invoice_discount_value numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS invoice_discount_amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS net_total numeric NOT NULL DEFAULT 0;

UPDATE public.purchase_orders SET net_total = total_amount WHERE net_total = 0 AND total_amount <> 0;