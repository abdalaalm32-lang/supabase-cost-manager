CREATE OR REPLACE FUNCTION public.save_production_with_costs(p_record_id uuid, p_record jsonb, p_ingredients jsonb, p_cost_updates jsonb, p_changes jsonb DEFAULT '[]'::jsonb, p_editor_name text DEFAULT '') RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
 r public.production_records%ROWTYPE;
 old_record public.production_records%ROWTYPE;
 c public.stock_item_branch_costs%ROWTYPE;
 u jsonb;
 actual_avg numeric;
 sid uuid;
 lid uuid;
 cid uuid;
 saved_id uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'يجب تسجيل الدخول'; END IF;
 IF p_record_id IS NOT NULL THEN
  SELECT * INTO old_record FROM public.production_records WHERE id = p_record_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'عملية الإنتاج غير متاحة'; END IF;
  IF p_ingredients IS NOT NULL AND old_record.status <> 'مؤرشف' THEN RAISE EXCEPTION 'يجب أرشفة العملية قبل تعديلها'; END IF;
  SELECT * INTO r FROM jsonb_populate_record(NULL::public.production_records, to_jsonb(old_record) || p_record);
  IF r.company_id IS DISTINCT FROM old_record.company_id THEN RAISE EXCEPTION 'لا يمكن تغيير الشركة'; END IF;
 ELSE
  SELECT * INTO r FROM jsonb_populate_record(NULL::public.production_records, p_record);
 END IF;
 cid := r.company_id;
 IF cid IS NULL OR r.product_id IS NULL OR r.produced_qty <= 0 OR r.unit_cost < 0 OR (r.branch_id IS NULL AND r.warehouse_id IS NULL) THEN
  RAISE EXCEPTION 'بيانات الإنتاج غير مكتملة';
 END IF;
 IF r.status NOT IN ('مكتمل', 'مؤرشف') THEN RAISE EXCEPTION 'حالة إنتاج غير صالحة'; END IF;
 -- Lock and compare the averages read by the caller. A concurrent transaction
 -- must force a refresh instead of silently overwriting another incoming cost.
 FOR u IN SELECT value FROM jsonb_array_elements(p_cost_updates) LOOP
  sid := (u->>'stock_item_id')::uuid;
  lid := (u->>'branch_id')::uuid;
  SELECT avg_cost INTO actual_avg FROM public.stock_items WHERE id = sid AND company_id = cid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'الخامة غير متاحة للشركة'; END IF;
  IF lid IS NULL THEN
   IF actual_avg IS DISTINCT FROM (u->>'expected_avg_cost')::numeric THEN RAISE EXCEPTION 'تغيرت التكلفة أثناء الحفظ؛ أعد فتح العملية'; END IF;
  ELSE
   SELECT * INTO c FROM public.stock_item_branch_costs WHERE stock_item_id = sid AND branch_id = lid AND company_id = cid FOR UPDATE;
   IF FOUND THEN
    IF c.avg_cost IS DISTINCT FROM (u->>'expected_avg_cost')::numeric THEN RAISE EXCEPTION 'تغيرت تكلفة الموقع أثناء الحفظ؛ أعد فتح العملية'; END IF;
   ELSIF u->>'expected_avg_cost' IS NOT NULL THEN
    RAISE EXCEPTION 'تغيرت تكلفة الموقع أثناء الحفظ؛ أعد فتح العملية';
   END IF;
  END IF;
 END LOOP;
 IF p_record_id IS NULL THEN
  INSERT INTO public.production_records(company_id,record_number,date,product_id,product_name,produced_qty,unit,total_production_cost,unit_cost,status,branch_id,warehouse_id,branch_name,department_id,creator_name,notes)
  VALUES(r.company_id,r.record_number,r.date,r.product_id,r.product_name,r.produced_qty,r.unit,r.total_production_cost,r.unit_cost,r.status,r.branch_id,r.warehouse_id,r.branch_name,r.department_id,r.creator_name,r.notes) RETURNING id INTO saved_id;
 ELSE
  UPDATE public.production_records SET date=r.date,product_id=r.product_id,product_name=r.product_name,produced_qty=r.produced_qty,unit=r.unit,total_production_cost=r.total_production_cost,unit_cost=r.unit_cost,status=r.status,branch_id=r.branch_id,warehouse_id=r.warehouse_id,branch_name=r.branch_name,department_id=r.department_id,is_edited=r.is_edited,notes=r.notes WHERE id=p_record_id RETURNING id INTO saved_id;
  IF saved_id IS NULL THEN RAISE EXCEPTION 'لا توجد صلاحية لحفظ الإنتاج'; END IF;
 END IF;
 IF p_ingredients IS NOT NULL THEN
  DELETE FROM public.production_ingredients WHERE production_record_id=saved_id;
  INSERT INTO public.production_ingredients(production_record_id,stock_item_id,name,unit,required_qty,unit_cost,total_cost)
  SELECT saved_id,x.stock_item_id,x.name,x.unit,x.required_qty,x.unit_cost,x.total_cost
  FROM jsonb_to_recordset(p_ingredients) AS x(stock_item_id uuid,name text,unit text,required_qty numeric,unit_cost numeric,total_cost numeric);
 END IF;
 FOR u IN SELECT value FROM jsonb_array_elements(p_cost_updates) LOOP
  sid := (u->>'stock_item_id')::uuid; lid := (u->>'branch_id')::uuid;
  IF lid IS NULL THEN
   UPDATE public.stock_items SET avg_cost=(u->>'avg_cost')::numeric,current_stock=(u->>'current_stock')::numeric WHERE id=sid AND company_id=cid;
  ELSE
   UPDATE public.stock_item_branch_costs SET avg_cost=(u->>'avg_cost')::numeric,current_stock=(u->>'current_stock')::numeric WHERE stock_item_id=sid AND branch_id=lid AND company_id=cid;
   IF NOT FOUND THEN
    INSERT INTO public.stock_item_branch_costs(company_id,stock_item_id,branch_id,avg_cost,current_stock) VALUES(cid,sid,lid,(u->>'avg_cost')::numeric,(u->>'current_stock')::numeric);
   END IF;
  END IF;
 END LOOP;
 IF jsonb_array_length(p_changes)>0 THEN
  INSERT INTO public.production_edit_history(production_record_id,editor_name,changes) VALUES(saved_id,p_editor_name,p_changes);
 END IF;
 RETURN saved_id;
END;
$$;
REVOKE ALL ON FUNCTION public.save_production_with_costs(uuid,jsonb,jsonb,jsonb,jsonb,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_production_with_costs(uuid,jsonb,jsonb,jsonb,jsonb,text) TO authenticated, service_role;