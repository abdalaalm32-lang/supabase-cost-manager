-- Rollback-only integration regression: no business rows persist.
BEGIN;
DO $$
DECLARE
 company uuid; branch uuid; stock uuid; product uuid; recipe uuid;
 sale uuid; line uuid; return_record uuid; returned uuid; pending_sale uuid;
 snapshot jsonb;
BEGIN
 SELECT id INTO company FROM public.companies ORDER BY id LIMIT 1;
 IF company IS NULL THEN RAISE EXCEPTION 'Test requires an existing company'; END IF;
 INSERT INTO public.branches(company_id,name) VALUES(company,'__historical_cost_rollback_test__') RETURNING id INTO branch;
 INSERT INTO public.menu_costing_periods(company_id,branch_id,name,start_date,end_date,default_consumables_pct)
 VALUES(company,branch,'__snapshot_test__',(now() AT TIME ZONE 'Africa/Cairo')::date-2,(now() AT TIME ZONE 'Africa/Cairo')::date+1,0);
 INSERT INTO public.stock_items(company_id,name,avg_cost,conversion_factor) VALUES(company,'__snapshot_ingredient__',99,1000) RETURNING id INTO stock;
 INSERT INTO public.stock_item_branch_costs(company_id,branch_id,stock_item_id,avg_cost) VALUES(company,branch,stock,30);
 INSERT INTO public.pos_items(company_id,branch_id,name,price) VALUES(company,branch,'__snapshot_product__',50) RETURNING id INTO product;
 INSERT INTO public.recipes(company_id,branch_id,menu_item_id) VALUES(company,branch,product) RETURNING id INTO recipe;
 INSERT INTO public.recipe_ingredients(recipe_id,stock_item_id,qty) VALUES(recipe,stock,1000);
 INSERT INTO public.pos_sales(company_id,branch_id,date,status,total_amount) VALUES(company,branch,now(),'مكتمل',50) RETURNING id INTO sale;
 INSERT INTO public.pos_sale_items(sale_id,pos_item_id,quantity,unit_price,total,cost_snapshot)
 VALUES(sale,product,1,50,50,'{"status":"complete","direct_unit_cost":1}') RETURNING id,cost_snapshot INTO line,snapshot;
 IF snapshot->>'status'<>'complete' OR (snapshot->>'direct_unit_cost')::numeric<>30 OR (snapshot->>'direct_total_cost')::numeric<>30 THEN RAISE EXCEPTION 'Sale snapshot did not capture branch cost 30: %',snapshot; END IF;
 IF jsonb_array_length(snapshot->'ingredients')<>1 OR (snapshot->'ingredients'->0->>'conversion_factor')::numeric<>1000 THEN RAISE EXCEPTION 'Ingredient snapshot missing'; END IF;
 UPDATE public.stock_item_branch_costs SET avg_cost=36 WHERE branch_id=branch AND stock_item_id=stock;
 UPDATE public.recipe_ingredients SET qty=2000 WHERE recipe_id=recipe;
 UPDATE public.pos_sale_items SET cost_snapshot='{"status":"complete","direct_unit_cost":72}' WHERE id=line RETURNING cost_snapshot INTO snapshot;
 IF (snapshot->>'direct_unit_cost')::numeric<>30 THEN RAISE EXCEPTION 'Historic sale cost changed after price/recipe update'; END IF;
 INSERT INTO public.pos_returns(company_id,branch_id,sale_id,total_amount) VALUES(company,branch,sale,50) RETURNING id INTO return_record;
 INSERT INTO public.pos_return_items(return_id,pos_item_id,item_name,quantity,unit_price,total)
 VALUES(return_record,product,'__snapshot_product__',1,50,50) RETURNING id,cost_snapshot INTO returned,snapshot;
 IF snapshot->>'status'<>'complete' OR (snapshot->>'direct_unit_cost')::numeric<>30 THEN RAISE EXCEPTION 'Return did not retain original 30 cost'; END IF;
 INSERT INTO public.pos_sales(company_id,branch_id,date,status,total_amount) VALUES(company,branch,now()-interval '1 day','مكتمل',50) RETURNING id INTO pending_sale;
 INSERT INTO public.pos_sale_items(sale_id,pos_item_id,quantity,unit_price,total) VALUES(pending_sale,product,1,50,50) RETURNING cost_snapshot INTO snapshot;
 IF snapshot->>'status'<>'provisional' OR NOT (snapshot->'reasons' ? 'backdated_sale') THEN RAISE EXCEPTION 'Backdated sale incorrectly confirmed'; END IF;
 INSERT INTO public.pos_sales(company_id,branch_id,date,status,total_amount) VALUES(company,branch,now(),'معلق',50) RETURNING id INTO pending_sale;
 INSERT INTO public.pos_sale_items(sale_id,pos_item_id,quantity,unit_price,total) VALUES(pending_sale,product,1,50,50) RETURNING id,cost_snapshot INTO line,snapshot;
 IF snapshot->>'status'<>'pending' THEN RAISE EXCEPTION 'Held sale captured finalized cost too early'; END IF;
 UPDATE public.pos_sales SET status='مكتمل' WHERE id=pending_sale;
 SELECT cost_snapshot INTO snapshot FROM public.pos_sale_items WHERE id=line;
 IF snapshot->>'status'<>'complete' OR (snapshot->>'direct_unit_cost')::numeric<>72 THEN RAISE EXCEPTION 'Held sale did not capture completion-time recipe'; END IF;
 UPDATE public.stock_item_branch_costs SET avg_cost=0 WHERE branch_id=branch AND stock_item_id=stock;
 INSERT INTO public.pos_sale_items(sale_id,pos_item_id,quantity,unit_price,total) VALUES(pending_sale,product,1,50,50) RETURNING cost_snapshot INTO snapshot;
 IF snapshot->>'status'<>'provisional' OR NOT (snapshot->'reasons' ? 'missing_ingredient_cost') THEN RAISE EXCEPTION 'Missing inventory cost incorrectly confirmed'; END IF;
END $$;
ROLLBACK;