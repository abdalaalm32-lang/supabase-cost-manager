CREATE OR REPLACE FUNCTION public.resequence_inventory_category_codes()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  v_company uuid;
  v_changed uuid;
  v_skip boolean;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_company := OLD.company_id;
    v_changed := NULL;
  ELSE
    v_company := NEW.company_id;
    v_changed := NEW.id;
    IF TG_OP = 'UPDATE' AND NEW.identifier_code IS NOT DISTINCT FROM OLD.identifier_code THEN
      RETURN NULL;
    END IF;
  END IF;

  -- Serialize code changes within a company.
  PERFORM pg_advisory_xact_lock(hashtext(v_company::text));

  -- Only companies whose other groups already follow the item-code sequence are resequenced;
  -- companies using a different coding convention keep their codes untouched.
  SELECT
    COALESCE(bool_or(s.code IS NULL OR s.code !~ '^CAT_[0-9]+$'), false)
    OR COALESCE(bool_or(s.prev_key IS NOT NULL AND s.prev_key > s.sort_key), false)
  INTO v_skip
  FROM (
    SELECT
      k.code,
      k.sort_key,
      lag(k.sort_key) OVER (
        ORDER BY CASE WHEN k.code ~ '^CAT_[0-9]+$' THEN substring(k.code FROM 5)::integer END NULLS LAST, k.created_at, k.id
      ) AS prev_key
    FROM (
      SELECT
        c.id, c.code, c.created_at,
        (CASE WHEN NULLIF(upper(btrim(c.identifier_code)), '') IS NULL THEN '1'
              ELSE '0' || upper(btrim(c.identifier_code)) END) COLLATE "C" AS sort_key
      FROM public.inventory_categories c
      WHERE c.company_id = v_company
        AND (v_changed IS NULL OR c.id <> v_changed)
    ) k
  ) s;

  IF v_skip THEN
    RETURN NULL;
  END IF;

  UPDATE public.inventory_categories c
  SET code = r.new_code
  FROM (
    SELECT
      k.id,
      'CAT_' || CASE WHEN k.rn < 1000 THEN lpad(k.rn::text, 3, '0') ELSE k.rn::text END AS new_code
    FROM (
      SELECT
        c2.id,
        row_number() OVER (
          ORDER BY
            (CASE WHEN NULLIF(upper(btrim(c2.identifier_code)), '') IS NULL THEN '1'
                  ELSE '0' || upper(btrim(c2.identifier_code)) END) COLLATE "C",
            CASE WHEN c2.code ~ '^CAT_[0-9]+$' THEN substring(c2.code FROM 5)::integer END NULLS LAST,
            c2.created_at, c2.id
        ) AS rn
      FROM public.inventory_categories c2
      WHERE c2.company_id = v_company
    ) k
  ) r
  WHERE c.id = r.id
    AND c.code IS DISTINCT FROM r.new_code;

  RETURN NULL;
END;
$function$;

CREATE TRIGGER resequence_inventory_category_codes
AFTER INSERT OR DELETE OR UPDATE OF identifier_code ON public.inventory_categories
FOR EACH ROW EXECUTE FUNCTION public.resequence_inventory_category_codes();