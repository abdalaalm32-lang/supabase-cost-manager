ALTER TABLE public.pos_sale_items ADD COLUMN cost_snapshot jsonb;
ALTER TABLE public.pos_return_items ADD COLUMN cost_snapshot jsonb;
COMMENT ON COLUMN public.pos_sale_items.cost_snapshot IS 'Server-captured immutable sale-time recipe and branch costs. NULL means historical cost unavailable; never backfill from current costs.';
COMMENT ON COLUMN public.pos_return_items.cost_snapshot IS 'Cost copied from original sale, never current recipe or inventory costs.';

CREATE OR REPLACE FUNCTION public.capture_sale_line_cost() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 s public.pos_sales%ROWTYPE; p public.pos_items%ROWTYPE; r public.recipes%ROWTYPE;
 period_row public.menu_costing_periods%ROWTYPE; settings public.pos_item_cost_settings%ROWTYPE;
 ing record; cat text; main numeric := 0; side numeric := 0; packing numeric := 0; pct numeric := 0;
 ingredients jsonb := '[]'::jsonb; reasons jsonb := '[]'::jsonb; state text := 'complete';
 ingredient_count integer := 0; match_count integer; matched uuid;
BEGIN
 SELECT * INTO s FROM public.pos_sales WHERE id=NEW.sale_id;
 IF TG_OP='UPDATE' AND OLD.cost_snapshot IS NOT NULL AND OLD.cost_snapshot->>'status' <> 'pending' THEN
   NEW.cost_snapshot := OLD.cost_snapshot; RETURN NEW;
 END IF;
 IF TG_OP='UPDATE' AND OLD.cost_snapshot IS NULL THEN NEW.cost_snapshot := NULL; RETURN NEW; END IF;
 IF s.status <> 'مكتمل' THEN NEW.cost_snapshot := jsonb_build_object('status','pending','reasons',jsonb_build_array('sale_not_completed')); RETURN NEW; END IF;
 SELECT * INTO p FROM public.pos_items WHERE id=NEW.pos_item_id AND company_id=s.company_id;
 IF p.id IS NOT NULL AND p.branch_id IS DISTINCT FROM s.branch_id THEN
   SELECT count(*), (array_agg(id))[1] INTO match_count, matched FROM public.pos_items
   WHERE company_id=s.company_id AND branch_id=s.branch_id AND trim(regexp_replace(name,'\s+',' ','g'))=trim(regexp_replace(p.name,'\s+',' ','g'));
   IF match_count=1 THEN SELECT * INTO p FROM public.pos_items WHERE id=matched; ELSE p.id := NULL; END IF;
 END IF;
 IF p.id IS NULL OR s.branch_id IS NULL THEN reasons := reasons || jsonb_build_array('missing_branch_product'); END IF;
 SELECT * INTO r FROM public.recipes WHERE company_id=s.company_id AND menu_item_id=p.id AND (branch_id=s.branch_id OR branch_id IS NULL) ORDER BY branch_id NULLS LAST LIMIT 1;
 IF r.id IS NULL THEN reasons := reasons || jsonb_build_array('missing_recipe'); END IF;
 FOR ing IN
   SELECT ri.stock_item_id,ri.qty,si.name,si.conversion_factor,bc.avg_cost,bc.updated_at,si.company_id AS stock_company
   FROM public.recipe_ingredients ri LEFT JOIN public.stock_items si ON si.id=ri.stock_item_id
   LEFT JOIN public.stock_item_branch_costs bc ON bc.stock_item_id=ri.stock_item_id AND bc.branch_id=s.branch_id AND bc.company_id=s.company_id
   WHERE ri.recipe_id=r.id ORDER BY ri.id
 LOOP
   ingredient_count := ingredient_count+1;
   IF ing.stock_company IS DISTINCT FROM s.company_id OR ing.avg_cost IS NULL OR ing.avg_cost <= 0 OR ing.conversion_factor IS NULL OR ing.conversion_factor <= 0 OR ing.qty < 0 THEN
     reasons := reasons || jsonb_build_array('missing_ingredient_cost');
   ELSE main := main + ing.qty / ing.conversion_factor * ing.avg_cost; END IF;
   IF ing.updated_at > s.date + interval '1 minute' THEN reasons := reasons || jsonb_build_array('cost_updated_after_sale'); END IF;
   ingredients := ingredients || jsonb_build_array(jsonb_build_object('stock_item_id',ing.stock_item_id,'name',ing.name,'recipe_quantity',ing.qty,'conversion_factor',ing.conversion_factor,'branch_avg_cost',ing.avg_cost,'unit_cost',ing.qty/nullif(ing.conversion_factor,0)*ing.avg_cost));
 END LOOP;
 IF ingredient_count=0 THEN reasons := reasons || jsonb_build_array('empty_recipe'); END IF;
 IF r.last_updated > s.date + interval '1 minute' THEN reasons := reasons || jsonb_build_array('recipe_updated_after_sale'); END IF;
 IF (s.date AT TIME ZONE 'Africa/Cairo')::date < (now() AT TIME ZONE 'Africa/Cairo')::date OR s.created_at < now()-interval '1 day' THEN reasons := reasons || jsonb_build_array('backdated_sale'); END IF;
 SELECT count(*) INTO match_count FROM public.menu_costing_periods WHERE company_id=s.company_id AND branch_id=s.branch_id AND start_date <= (s.date AT TIME ZONE 'Africa/Cairo')::date AND end_date >= (s.date AT TIME ZONE 'Africa/Cairo')::date;
 SELECT * INTO period_row FROM public.menu_costing_periods WHERE company_id=s.company_id AND branch_id=s.branch_id AND start_date <= (s.date AT TIME ZONE 'Africa/Cairo')::date AND end_date >= (s.date AT TIME ZONE 'Africa/Cairo')::date ORDER BY start_date DESC,created_at DESC,id LIMIT 1;
 IF match_count <> 1 THEN reasons := reasons || jsonb_build_array('missing_or_ambiguous_cost_period'); END IF;
 SELECT coalesce(c.name,p.category,'بدون تصنيف') INTO cat FROM public.pos_items i LEFT JOIN public.categories c ON c.id=i.category_id AND c.company_id=s.company_id WHERE i.id=p.id;
 SELECT * INTO settings FROM public.pos_item_cost_settings WHERE company_id=s.company_id AND pos_item_id=p.id LIMIT 1;
 IF coalesce(period_row.consumables_bar_categories,'[]'::jsonb) ? cat THEN pct := coalesce(period_row.default_consumables_pct_bar,period_row.default_consumables_pct,0);
 ELSIF coalesce(period_row.consumables_kitchen_categories,'[]'::jsonb)='[]'::jsonb OR coalesce(period_row.consumables_kitchen_categories,'[]'::jsonb) ? cat THEN pct := coalesce(period_row.default_consumables_pct,0); END IF;
 pct := coalesce(settings.consumables_pct,pct,0);
 SELECT coalesce(sum(cost),0) INTO side FROM public.category_side_costs WHERE company_id=s.company_id AND period_id=period_row.id AND category_name=cat;
 SELECT coalesce(sum(cost),0) INTO packing FROM public.category_packing_items WHERE company_id=s.company_id AND period_id=period_row.id AND category_name=cat;
 side := side+coalesce(settings.side_cost,0); packing := packing+coalesce(settings.packing_cost,0);
 IF jsonb_array_length(reasons)>0 THEN state := 'provisional'; END IF;
 NEW.cost_snapshot := jsonb_build_object('version',1,'status',state,'reasons',reasons,'captured_at',now(),'sale_date',s.date,'branch_id',s.branch_id,'pos_item_id',p.id,'recipe_id',r.id,'recipe_last_updated',r.last_updated,'period_id',period_row.id,'ingredients',ingredients,'main_unit_cost',main,'side_unit_cost',side,'packing_unit_cost',packing,'consumables_pct',pct,'consumables_unit_cost',coalesce(p.price,0)*pct/100,'direct_unit_cost',main+side+packing+coalesce(p.price,0)*pct/100,'direct_total_cost',(main+side+packing+coalesce(p.price,0)*pct/100)*NEW.quantity);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.capture_sale_line_cost() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER capture_sale_line_cost BEFORE INSERT OR UPDATE ON public.pos_sale_items FOR EACH ROW EXECUTE FUNCTION public.capture_sale_line_cost();

CREATE OR REPLACE FUNCTION public.complete_sale_cost_snapshots() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status='مكتمل' AND OLD.status IS DISTINCT FROM NEW.status THEN
   UPDATE public.pos_sale_items SET cost_snapshot=cost_snapshot WHERE sale_id=NEW.id AND cost_snapshot->>'status'='pending';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.complete_sale_cost_snapshots() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER complete_sale_cost_snapshots AFTER UPDATE OF status ON public.pos_sales FOR EACH ROW EXECUTE FUNCTION public.complete_sale_cost_snapshots();

CREATE OR REPLACE FUNCTION public.capture_return_line_cost() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE original_sale uuid; original_branch uuid; original_company uuid; unit_cost numeric; states integer; qty numeric; source_lines jsonb;
BEGIN
 IF TG_OP='UPDATE' THEN NEW.cost_snapshot := OLD.cost_snapshot; RETURN NEW; END IF;
 SELECT sale_id,branch_id,company_id INTO original_sale,original_branch,original_company FROM public.pos_returns WHERE id=NEW.return_id;
 SELECT sum(l.quantity), sum(l.quantity*(l.cost_snapshot->>'direct_unit_cost')::numeric)/nullif(sum(l.quantity),0), count(*) FILTER (WHERE l.cost_snapshot IS NULL OR l.cost_snapshot->>'status' IS DISTINCT FROM 'complete'), jsonb_agg(jsonb_build_object('sale_line_id',l.id,'quantity',l.quantity,'snapshot',l.cost_snapshot))
 INTO qty,unit_cost,states,source_lines FROM public.pos_sale_items l JOIN public.pos_sales s ON s.id=l.sale_id
 WHERE l.sale_id=original_sale AND l.pos_item_id=NEW.pos_item_id AND s.company_id=original_company AND s.branch_id=original_branch;
 IF qty > 0 AND states=0 AND unit_cost IS NOT NULL THEN
   NEW.cost_snapshot := jsonb_build_object('version',1,'status','complete','captured_at',now(),'sale_id',original_sale,'source_lines',source_lines,'direct_unit_cost',unit_cost,'direct_total_cost',unit_cost*NEW.quantity,'reasons','[]'::jsonb);
 ELSE NEW.cost_snapshot := jsonb_build_object('version',1,'status','unavailable','sale_id',original_sale,'reasons',jsonb_build_array('original_sale_cost_unavailable')); END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.capture_return_line_cost() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER capture_return_line_cost BEFORE INSERT OR UPDATE ON public.pos_return_items FOR EACH ROW EXECUTE FUNCTION public.capture_return_line_cost();