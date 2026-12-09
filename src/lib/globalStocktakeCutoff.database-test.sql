-- Read-only regression checks: no records are created or changed.
-- Match the deployed function's Egypt-local calendar-day predicate.
WITH clock AS (
  SELECT (TIMESTAMPTZ '2026-12-09 07:10:00+00' AT TIME ZONE 'Africa/Cairo')::date AS today
), checks AS (
  SELECT 'future branch/warehouse count excluded' AS rule,
    NOT (DATE '2026-12-31' <= today) AS passed FROM clock
  UNION ALL
  SELECT 'today count included', DATE '2026-12-09' <= today FROM clock
  UNION ALL
  SELECT 'past count included', DATE '2026-11-30' <= today FROM clock
  UNION ALL
  SELECT 'future count becomes effective on its date',
    DATE '2026-12-31' <= (TIMESTAMPTZ '2026-12-30 22:00:00+00' AT TIME ZONE 'Africa/Cairo')::date
  UNION ALL
  SELECT 'local midnight does not wait for UTC midnight',
    (TIMESTAMPTZ '2026-12-08 22:01:00+00' AT TIME ZONE 'Africa/Cairo')::date = DATE '2026-12-09'
  UNION ALL
  SELECT 'deployed global function filters the stocktake date',
    position('st.date <= (current_timestamp AT TIME ZONE ''Africa/Cairo'')::date'
      IN pg_get_functiondef('public.get_actual_global_stock(uuid)'::regprocedure)) > 0
)
SELECT rule, passed FROM checks;