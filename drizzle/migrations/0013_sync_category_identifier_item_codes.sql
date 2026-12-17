CREATE OR REPLACE FUNCTION public.sync_stock_item_codes_on_category_identifier_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_prefix text;
  v_item record;
  v_suffix text;
  v_next_num integer;
  v_candidate text;
BEGIN
  IF NEW.identifier_code IS NOT DISTINCT FROM OLD.identifier_code THEN
    RETURN NEW;
  END IF;

  v_prefix := COALESCE(NULLIF(upper(btrim(NEW.identifier_code)), ''), 'ITM');

  -- Serialize code-prefix changes within a company so concurrent edits cannot create duplicates.
  PERFORM pg_advisory_xact_lock(hashtext(NEW.company_id::text));

  FOR v_item IN
    SELECT id, code
    FROM public.stock_items
    WHERE company_id = NEW.company_id
      AND category_id = NEW.id
    ORDER BY created_at, id
    FOR UPDATE
  LOOP
    v_suffix := substring(v_item.code FROM '_([0-9]+)$');

    IF v_suffix IS NULL THEN
      v_next_num := 1;
      WHILE EXISTS (
        SELECT 1
        FROM public.stock_items
        WHERE company_id = NEW.company_id
          AND code = v_prefix || '_' || v_next_num::text
      ) LOOP
        v_next_num := v_next_num + 1;
      END LOOP;
      v_suffix := v_next_num::text;
    END IF;

    v_candidate := v_prefix || '_' || v_suffix;

    IF EXISTS (
      SELECT 1
      FROM public.stock_items
      WHERE company_id = NEW.company_id
        AND code = v_candidate
        AND id <> v_item.id
    ) THEN
      RAISE EXCEPTION 'ITEM_CODE_CONFLICT: %', v_candidate USING ERRCODE = '23505';
    END IF;

    UPDATE public.stock_items
    SET code = v_candidate
    WHERE id = v_item.id;
  END LOOP;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_stock_item_codes_on_category_identifier_change ON public.inventory_categories;

CREATE TRIGGER sync_stock_item_codes_on_category_identifier_change
AFTER UPDATE OF identifier_code ON public.inventory_categories
FOR EACH ROW
EXECUTE FUNCTION public.sync_stock_item_codes_on_category_identifier_change();