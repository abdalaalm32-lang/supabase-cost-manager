-- Transactional regression test: all temporary rows are rolled back.
BEGIN;

-- Company whose groups follow the item-code sequence: a new group lands in its place and later codes shift.
INSERT INTO public.inventory_categories (id, company_id, name, code, identifier_code)
VALUES ('d0000000-0000-4000-8000-000000000201', '87b7da4e-55fa-4352-bd6b-99fa1550e7c1', '__RESEQ_TEST__', 'CAT_999', 'BK');

DO $$
BEGIN
  IF (SELECT code FROM public.inventory_categories WHERE id = 'd0000000-0000-4000-8000-000000000201') <> 'CAT_022'
     OR (SELECT code FROM public.inventory_categories WHERE company_id = '87b7da4e-55fa-4352-bd6b-99fa1550e7c1' AND identifier_code = 'CA') <> 'CAT_023' THEN
    RAISE EXCEPTION 'A new group must take its place by item code and shift the following group codes';
  END IF;
END $$;

-- Changing the item code moves the group; deleting it closes the gap.
UPDATE public.inventory_categories SET identifier_code = 'AAA' WHERE id = 'd0000000-0000-4000-8000-000000000201';
DO $$
BEGIN
  IF (SELECT code FROM public.inventory_categories WHERE id = 'd0000000-0000-4000-8000-000000000201') <> 'CAT_002' THEN
    RAISE EXCEPTION 'Editing the item code must move the group to its new place';
  END IF;
END $$;

DELETE FROM public.inventory_categories WHERE id = 'd0000000-0000-4000-8000-000000000201';
DO $$
BEGIN
  IF (SELECT code FROM public.inventory_categories WHERE company_id = '87b7da4e-55fa-4352-bd6b-99fa1550e7c1' AND identifier_code = 'BJ') <> 'CAT_021'
     OR (SELECT code FROM public.inventory_categories WHERE company_id = '87b7da4e-55fa-4352-bd6b-99fa1550e7c1' AND identifier_code = 'EA') <> 'CAT_024'
     OR (SELECT count(DISTINCT code) FROM public.inventory_categories WHERE company_id = '87b7da4e-55fa-4352-bd6b-99fa1550e7c1') <> 24 THEN
    RAISE EXCEPTION 'Deleting a group must restore a gap-free sequence';
  END IF;
END $$;

-- Company with a different coding convention keeps every code untouched.
DO $$
DECLARE
  v_company uuid := (SELECT id FROM public.companies WHERE name = '3M');
  v_before text := (SELECT string_agg(code || ':' || identifier_code, ',' ORDER BY id) FROM public.inventory_categories WHERE company_id = v_company);
BEGIN
  INSERT INTO public.inventory_categories (id, company_id, name, code, identifier_code)
  VALUES ('d0000000-0000-4000-8000-000000000202', v_company, '__RESEQ_TEST_2__', 'CAT_015', 'AA');
  IF (SELECT code FROM public.inventory_categories WHERE id = 'd0000000-0000-4000-8000-000000000202') <> 'CAT_015'
     OR v_before <> (SELECT string_agg(code || ':' || identifier_code, ',' ORDER BY id) FROM public.inventory_categories WHERE company_id = v_company AND id <> 'd0000000-0000-4000-8000-000000000202') THEN
    RAISE EXCEPTION 'Companies not following the item-code sequence must not be renumbered';
  END IF;
END $$;

ROLLBACK;
