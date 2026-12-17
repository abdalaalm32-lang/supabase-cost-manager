-- Transactional regression test: all temporary rows are rolled back.
BEGIN;

INSERT INTO public.inventory_categories (id, company_id, name, code, identifier_code)
VALUES
  ('d0000000-0000-4000-8000-000000000001', '87b7da4e-55fa-4352-bd6b-99fa1550e7c1', '__CODE_SYNC_TEST_A__', 'TEST_CAT_A', 'OLD'),
  ('d0000000-0000-4000-8000-000000000002', '87b7da4e-55fa-4352-bd6b-99fa1550e7c1', '__CODE_SYNC_TEST_B__', 'TEST_CAT_B', 'OLD');

INSERT INTO public.stock_items (id, company_id, name, category_id, code, current_stock, avg_cost, standard_cost)
VALUES
  ('d0000000-0000-4000-8000-000000000101', '87b7da4e-55fa-4352-bd6b-99fa1550e7c1', '__CODE_SYNC_TEST_ITEM_A__', 'd0000000-0000-4000-8000-000000000001', 'OLD_7', 12.5, 33.25, 33.25),
  ('d0000000-0000-4000-8000-000000000102', '87b7da4e-55fa-4352-bd6b-99fa1550e7c1', '__CODE_SYNC_TEST_ITEM_B__', 'd0000000-0000-4000-8000-000000000002', 'OLD_7', 4, 10, 10);

UPDATE public.inventory_categories
SET identifier_code = 'NEW'
WHERE id = 'd0000000-0000-4000-8000-000000000001';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.stock_items
    WHERE id = 'd0000000-0000-4000-8000-000000000101'
      AND code = 'NEW_7'
      AND name = '__CODE_SYNC_TEST_ITEM_A__'
      AND current_stock = 12.5
      AND avg_cost = 33.25
      AND standard_cost = 33.25
      AND category_id = 'd0000000-0000-4000-8000-000000000001'
  ) THEN
    RAISE EXCEPTION 'Prefix synchronization must preserve the suffix, values and category link';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.stock_items
    WHERE id = 'd0000000-0000-4000-8000-000000000102' AND code = 'OLD_7'
  ) THEN
    RAISE EXCEPTION 'Items in another primary category must remain unchanged';
  END IF;
END $$;

DO $$
BEGIN
  BEGIN
    UPDATE public.inventory_categories
    SET identifier_code = 'NEW'
    WHERE id = 'd0000000-0000-4000-8000-000000000002';
    RAISE EXCEPTION 'A duplicate resulting item code must be rejected';
  EXCEPTION WHEN sqlstate '23505' THEN
    NULL;
  END;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.inventory_categories
    WHERE id = 'd0000000-0000-4000-8000-000000000002' AND identifier_code = 'OLD'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.stock_items
    WHERE id = 'd0000000-0000-4000-8000-000000000102' AND code = 'OLD_7'
  ) THEN
    RAISE EXCEPTION 'A rejected edit must roll back both category and item codes';
  END IF;
END $$;

ROLLBACK;
