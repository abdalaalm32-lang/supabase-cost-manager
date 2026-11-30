import { DecimalInput } from "@/components/ui/decimal-input";
import { getPurchasePaymentSummary } from "@/lib/purchasePaymentStatus";
import React, { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowRight, Plus, Search, Trash2, Save, Archive } from "lucide-react";
import { toast } from "sonner";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { calculateReplacedWeightedAverage, getBranchCost, recalculateGlobalPurchaseCost, upsertBranchCost } from "@/lib/branchCostUtils";
import { useLocationStock } from "@/hooks/useLocationStock";
import {
  buildPurchaseItemRows, buildPurchaseOrderDiscountFields, netUnitCosts, computeItemDiscount,
  computeInvoiceTotals, DISCOUNT_KIND_LABELS, readDiscountKind, type DiscountKind,
} from "@/lib/purchaseDiscounts";

interface InvoiceItem {
  id?: string;
  stock_item_id: string;
  name: string;
  code: string;
  quantity: number;
  unit_cost: number;
  /** Line total before any discount (quantity × unit price). */
  total: number;
  unit: string;
  discount_kind: DiscountKind;
  discount_value: number;
}

export const EditPurchaseInvoicePage: React.FC = () => {
  const { auth } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isViewOnly = searchParams.get("view") === "true";
  const companyId = auth.profile?.company_id;

  const [supplierId, setSupplierId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [destinationType, setDestinationType] = useState<"branch" | "warehouse" | "">("");
  const [destinationId, setDestinationId] = useState("");
  const { getLocationStock } = useLocationStock(destinationId || null, destinationType === "warehouse" ? "warehouse" : "branch");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [itemPickerOpen, setItemPickerOpen] = useState(false);
  const [itemSearch, setItemSearch] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [cartSearch, setCartSearch] = useState("");
  const [paymentType, setPaymentType] = useState<"نقدي" | "آجل">("نقدي");
  const [dueDate, setDueDate] = useState<string>("");
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [invoiceDiscountKind, setInvoiceDiscountKind] = useState<DiscountKind>("none");
  const [invoiceDiscountValue, setInvoiceDiscountValue] = useState<number>(0);

  const { data: order } = useQuery({
    queryKey: ["purchase-order", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("purchase_orders").select("*").eq("id", id!).single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
    staleTime: 0,
    refetchOnMount: "always",
  });

  const { data: linkedPayments = [] } = useQuery({
    queryKey: ["supplier-payments-for-order", id],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("supplier_payments")
        .select("id, amount, payment_date, payment_method")
        .eq("purchase_order_id", id!)
        .order("payment_date");
      if (error) throw error;
      return data as any[];
    },
    enabled: !!id,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const linkedPaidTotal = (linkedPayments as any[]).reduce((s, p) => s + (Number(p.amount) || 0), 0);

  const { data: existingItems = [], isFetched: itemsFetched } = useQuery({
    queryKey: ["purchase-items", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("purchase_items").select("*").eq("purchase_order_id", id!);
      if (error) throw error;
      return data;
    },
    enabled: !!id,
    staleTime: 0,
    refetchOnMount: "always",
  });

  

  const { data: suppliers = [] } = useQuery({
    queryKey: ["suppliers-active", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("suppliers").select("*").eq("active", true).order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ["branches-active", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("branches").select("*").eq("active", true).order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ["warehouses-active", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("warehouses").select("*").eq("active", true).order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ["departments-active", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("departments").select("*").eq("active", true).order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const { data: stockItems = [] } = useQuery({
    queryKey: ["stock-items-all", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("stock_items").select("*, inventory_categories(name)").eq("active", true).order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  useEffect(() => {
    if (order && itemsFetched && stockItems.length > 0 && !loaded) {
      setSupplierId(order.supplier_id || "");
      setDepartmentId((order as any).department_id || "");
      setDate(order.date);
      setNotes(order.notes || "");
      setPaymentType(((order as any).payment_type as any) || "نقدي");
      setDueDate((order as any).due_date || "");
      setPaidAmount(Number((order as any).paid_amount) || 0);
      setInvoiceDiscountKind(readDiscountKind((order as any).invoice_discount_type));
      setInvoiceDiscountValue(Number((order as any).invoice_discount_value) || 0);
      if (order.branch_id) { setDestinationType("branch"); setDestinationId(order.branch_id); }
      else if (order.warehouse_id) { setDestinationType("warehouse"); setDestinationId(order.warehouse_id); }
      setItems(existingItems.map((i: any) => {
        const si = stockItems.find((s: any) => s.id === i.stock_item_id);
        return {
          id: i.id,
          stock_item_id: i.stock_item_id || "",
          name: i.name,
          code: si?.code || "",
          quantity: Number(i.quantity),
          unit_cost: Number(i.quantity) > 0 ? Number(i.total) / Number(i.quantity) : Number(i.unit_cost),
          total: Number(i.total),
          unit: i.unit || si?.stock_unit || "",
          discount_kind: readDiscountKind(i.discount_type),
          discount_value: Number(i.discount_value) || 0,
        };
      }));
      setLoaded(true);
    }
  }, [order, existingItems, itemsFetched, loaded, stockItems]);

  const itemDiscounts = useMemo(
    () => items.map((i) => computeItemDiscount({ gross: i.total, kind: i.discount_kind, value: i.discount_value })),
    [items]
  );
  const totals = useMemo(
    () => computeInvoiceTotals(itemDiscounts, invoiceDiscountKind, invoiceDiscountValue),
    [itemDiscounts, invoiceDiscountKind, invoiceDiscountValue]
  );
  // Net payable after discounts: drives supplier debt; netUnits drive WAC.
  const totalAmount = totals.netInvoiceTotal;
  const netUnits = useMemo(() => netUnitCosts(items, itemDiscounts, totals), [items, itemDiscounts, totals]);

  const categories = useMemo(() => {
    const catSet = new Set<string>();
    stockItems.forEach((s: any) => {
      if (s.inventory_categories?.name) catSet.add(s.inventory_categories.name);
    });
    return Array.from(catSet).sort();
  }, [stockItems]);

  const filteredStockItems = useMemo(() => {
    let result = stockItems;
    if (categoryFilter && categoryFilter !== "all") {
      result = result.filter((s: any) => s.inventory_categories?.name === categoryFilter);
    }
    if (itemSearch.trim()) {
      const q = itemSearch.trim().toLowerCase();
      result = result.filter((s: any) =>
        s.name.toLowerCase().includes(q) ||
        (s.code || "").toLowerCase().includes(q) ||
        (s.inventory_categories?.name || "").toLowerCase().includes(q)
      );
    }
    return result;
  }, [stockItems, itemSearch, categoryFilter]);

  const toggleItemSelection = (sid: string) => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(sid)) next.delete(sid); else next.add(sid);
      return next;
    });
  };

  const confirmItemSelection = () => {
    const newItems: InvoiceItem[] = [];
    selectedItemIds.forEach((sid) => {
      if (items.some((i) => i.stock_item_id === sid)) return;
      const si = stockItems.find((s: any) => s.id === sid);
      if (si) {
        newItems.push({ stock_item_id: si.id, name: si.name, code: si.code || "", quantity: 0, unit_cost: 0, total: 0, unit: si.stock_unit || "", discount_kind: "none", discount_value: 0 });
      }
    });
    setItems((prev) => [...prev, ...newItems]);
    setItemPickerOpen(false);
    setSelectedItemIds(new Set());
    setItemSearch("");
  };

  const updateItemField = (idx: number, field: "quantity" | "total" | "discount_value", value: number) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: value };
      if (field === "quantity" && updated[idx].total > 0) updated[idx].unit_cost = updated[idx].total / (value || 1);
      else if (field === "total" && updated[idx].quantity > 0) updated[idx].unit_cost = value / (updated[idx].quantity || 1);
      return updated;
    });
  };

  const updateItemDiscountKind = (idx: number, kind: DiscountKind) => {
    setItems((prev) => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], discount_kind: kind, discount_value: kind === "none" ? 0 : updated[idx].discount_value };
      return updated;
    });
  };

  const removeItem = (idx: number) => setItems((prev) => prev.filter((_, i) => i !== idx));

  const saveMutation = useMutation({
    mutationFn: async (status: string) => {
      const selectedSupplier = suppliers.find((s: any) => s.id === supplierId);

      // Snapshot OLD purchase items + OLD branch BEFORE we replace anything
      // (needed to correctly reverse the previous per-branch WAC contribution
      //  so editing a purchase doesn't double-count its quantity)
      const { data: oldPurchaseItems } = await supabase
        .from("purchase_items")
        .select("stock_item_id, quantity, unit_cost")
        .eq("purchase_order_id", id!);
      const oldQtyMap = new Map<string, number>();
      const oldValueMap = new Map<string, number>();
      for (const oi of oldPurchaseItems || []) {
        if (oi.stock_item_id) {
          oldValueMap.set(oi.stock_item_id, (oldValueMap.get(oi.stock_item_id) ?? 0) + Number(oi.quantity ?? 0) * Number((oi as any).unit_cost ?? 0));
        }
      }
      for (const oi of oldPurchaseItems || []) {
        if (oi.stock_item_id) {
          const q = Number(oi.quantity ?? 0);
          oldQtyMap.set(oi.stock_item_id, (oldQtyMap.get(oi.stock_item_id) ?? 0) + q);
        }
      }
      const { data: oldOrder } = await supabase
        .from("purchase_orders")
        .select("branch_id, warehouse_id, status")
        .eq("id", id!)
        .maybeSingle();
      // Per-location WAC uses stock_item_branch_costs for both branches and
      // warehouses (the branch_id column stores whichever location id applies).
      const oldBranchId = (oldOrder as any)?.branch_id ?? (oldOrder as any)?.warehouse_id ?? null;
      const wasCompleted = (oldOrder as any)?.status === "مكتمل";

      const { error: orderErr } = await supabase.from("purchase_orders").update({
        supplier_id: supplierId,
        supplier_name: selectedSupplier?.name || "",
        department_id: departmentId || null,
        branch_id: destinationType === "branch" ? destinationId : null,
        warehouse_id: destinationType === "warehouse" ? destinationId : null,
        date, notes: notes || null, total_amount: totalAmount, status, is_edited: true,
        payment_type: paymentType,
        due_date: paymentType === "آجل" && dueDate ? dueDate : null,
        paid_amount: paymentType === "آجل" ? Math.min(Number(paidAmount) || 0, totalAmount) : totalAmount,
        ...buildPurchaseOrderDiscountFields(totals, invoiceDiscountKind, invoiceDiscountValue),
      } as any).eq("id", id!);
      if (orderErr) throw orderErr;

      // Delete old items and re-insert
      await supabase.from("purchase_items").delete().eq("purchase_order_id", id!);
      if (items.length > 0) {
        const insertItems = buildPurchaseItemRows(items, itemDiscounts, totals).map((r) => ({
          purchase_order_id: id!, ...r,
        }));
        const { error: itemsErr } = await supabase.from("purchase_items").insert(insertItems);
        if (itemsErr) throw itemsErr;
      }

      // Rebuild WAC from the current completed invoices after the edit.
      // This fixes edited/deleted/archived invoice drift instead of relying on
      // incremental reverse math that can keep old wrong averages around.
      if (wasCompleted || status === "مكتمل") {
        const allItemIds = Array.from(new Set<string>([
          ...Array.from(oldQtyMap.keys()),
          ...items.map((i) => i.stock_item_id).filter(Boolean) as string[],
        ]));

        // Replace the old invoice contribution with the new one on the
        // location's ACTUAL on-hand stock and CURRENT average (same numbers as
        // Inventory Balances), instead of rebuilding from old invoice prices.
        const newAgg = new Map<string, { qty: number; value: number }>();
        if (status === "مكتمل") {
          for (const [iIdx, i] of items.entries()) {
            if (!i.stock_item_id) continue;
            const p = newAgg.get(i.stock_item_id) ?? { qty: 0, value: 0 };
            const q = Number(i.quantity) || 0;
            newAgg.set(i.stock_item_id, { qty: p.qty + q, value: p.value + q * (netUnits[iIdx] ?? 0) });
          }
        }
        const sameLoc = wasCompleted && oldBranchId === destinationId;
        const readAvg = async (sid: string, loc: string) => {
          const { data } = await supabase.from("stock_item_branch_costs")
            .select("avg_cost").eq("stock_item_id", sid).eq("branch_id", loc).maybeSingle();
          return data ? Number(data.avg_cost ?? 0) : await getBranchCost(sid, loc);
        };
        for (const sid of allItemIds) {
          const oldQ = wasCompleted ? (oldQtyMap.get(sid) ?? 0) : 0;
          const oldC = oldQ > 0 ? (oldValueMap.get(sid) ?? 0) / oldQ : 0;
          const add = newAgg.get(sid) ?? { qty: 0, value: 0 };
          const addC = add.qty > 0 ? add.value / add.qty : 0;
          if (destinationId) {
            const stockNow = Math.max(getLocationStock(sid), 0);
            const avg = calculateReplacedWeightedAverage({
              stockBefore: stockNow,
              currentAverageCost: await readAvg(sid, destinationId),
              removeQty: sameLoc ? oldQ : 0,
              removeUnitCost: oldC,
              addQty: add.qty,
              addUnitCost: addC,
            });
            await upsertBranchCost({ companyId: companyId!, stockItemId: sid, branchId: destinationId, newAvgCost: avg,
              newStock: Math.max(stockNow - (sameLoc ? oldQ : 0) + add.qty, 0) });
          }
          if (wasCompleted && oldBranchId && oldBranchId !== destinationId && oldQ > 0) {
            // Invoice moved away from the old location: remove its contribution there.
            const { data: row } = await supabase.from("stock_item_branch_costs")
              .select("current_stock").eq("stock_item_id", sid).eq("branch_id", oldBranchId).maybeSingle();
            const oldLocStock = Math.max(Number(row?.current_stock ?? 0), 0);
            const avg = calculateReplacedWeightedAverage({
              stockBefore: oldLocStock, currentAverageCost: await readAvg(sid, oldBranchId),
              removeQty: oldQ, removeUnitCost: oldC, addQty: 0, addUnitCost: 0,
            });
            await upsertBranchCost({ companyId: companyId!, stockItemId: sid, branchId: oldBranchId, newAvgCost: avg,
              newStock: Math.max(oldLocStock - oldQ, 0) });
          }
          await recalculateGlobalPurchaseCost({ companyId: companyId!, stockItemId: sid });
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["purchase-orders"] });
      qc.invalidateQueries({ queryKey: ["purchase-order", id] });
      qc.invalidateQueries({ queryKey: ["purchase-items", id] });
      qc.invalidateQueries({ queryKey: ["stock-items"] });
      qc.invalidateQueries({ queryKey: ["stock-items-all"] });
      qc.invalidateQueries({ queryKey: ["branch-costs"] });
      qc.invalidateQueries({ queryKey: ["loc-stock-purchases"] });
      toast.success("تم تحديث الفاتورة بنجاح");
      navigate("/purchases/invoices");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleSave = (status: string) => {
    setSubmitted(true);
    if (!supplierId || !destinationType || !destinationId) return;
    if (items.length === 0) { toast.error("يرجى إضافة أصناف للفاتورة"); return; }
    if (linkedPaidTotal > 0) {
      if (paymentType !== "آجل") {
        toast.error("لا يمكن تحويل الفاتورة إلى نقدي لوجود دفعات مرتبطة بها في مديونية الموردين. احذف الدفعات أو فك ربطها أولاً");
        return;
      }
      if (order?.supplier_id && supplierId !== order.supplier_id) {
        toast.error("لا يمكن تغيير المورد لوجود دفعات مرتبطة بالفاتورة في مديونية الموردين");
        return;
      }
      const paidTotal = linkedPaidTotal + (Number(paidAmount) || 0);
      if (paidTotal > totalAmount + 0.005) {
        toast.error(`إجمالي الفاتورة (${totalAmount.toFixed(2)}) أقل من المدفوع عليها (${paidTotal.toFixed(2)}). عدّل الدفعات المرتبطة أولاً`);
        return;
      }
    }
    saveMutation.mutate(status);
  };

  if (!loaded) {
    return <div className="flex items-center justify-center py-20 text-muted-foreground">جاري التحميل...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/purchases/invoices")}><ArrowRight size={20} /></Button>
        <h1 className="text-2xl font-black text-gradient">{isViewOnly ? "عرض فاتورة مشتريات" : "تعديل فاتورة مشتريات"}</h1>
        {order?.invoice_number && <span className="font-mono text-sm text-muted-foreground">{order.invoice_number}</span>}
        {isViewOnly && (order as any)?.creator_name && (
          <span className="text-sm text-muted-foreground flex items-center gap-1">| المنشئ: {(order as any).creator_name}</span>
        )}
      </div>

      <div className="glass-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
           <div className="space-y-2">
             <Label>المورد</Label>
             <Select value={supplierId} onValueChange={setSupplierId} disabled={isViewOnly}>
               <SelectTrigger><SelectValue placeholder="اختر المورد" /></SelectTrigger>
               <SelectContent>{suppliers.map((s: any) => (<SelectItem key={s.id} value={s.id}>{s.name} {s.code ? `(${s.code})` : ""}</SelectItem>))}</SelectContent>
             </Select>
             {submitted && !supplierId && <p className="text-sm text-destructive">مطلوب</p>}
           </div>
           <div className="space-y-2">
             <Label>التاريخ</Label>
             <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="glass-input" disabled={isViewOnly} />
           </div>
           <div className="space-y-2">
             <Label>الوجهة</Label>
             <Select value={destinationType} onValueChange={(v) => { setDestinationType(v as any); setDestinationId(""); }} disabled={isViewOnly}>
               <SelectTrigger><SelectValue placeholder="فرع أو مخزن" /></SelectTrigger>
               <SelectContent>
                 <SelectItem value="branch">فرع</SelectItem>
                 <SelectItem value="warehouse">مخزن</SelectItem>
               </SelectContent>
             </Select>
             {submitted && !destinationType && <p className="text-sm text-destructive">مطلوب</p>}
           </div>
           {destinationType && (
             <div className="space-y-2">
               <Label>{destinationType === "branch" ? "الفرع" : "المخزن"}</Label>
               <Select value={destinationId} onValueChange={setDestinationId} disabled={isViewOnly}>
                 <SelectTrigger><SelectValue placeholder={`اختر ${destinationType === "branch" ? "الفرع" : "المخزن"}`} /></SelectTrigger>
                 <SelectContent>{(destinationType === "branch" ? branches : warehouses).map((d: any) => (<SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>))}</SelectContent>
               </Select>
               {submitted && !destinationId && <p className="text-sm text-destructive">مطلوب</p>}
             </div>
           )}

           {destinationType !== "warehouse" && (
             <div className="space-y-2">
               <Label>القسم المستلم</Label>
               <Select value={departmentId} onValueChange={setDepartmentId} disabled={isViewOnly}>
                 <SelectTrigger><SelectValue placeholder="اختر القسم" /></SelectTrigger>
                 <SelectContent>
                   {departments.map((d: any) => (
                     <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                   ))}
                 </SelectContent>
               </Select>
             </div>
           )}
         </div>
         <div className="space-y-2">
           <Label>ملاحظات (اختياري)</Label>
           <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ملاحظات إضافية..." className="glass-input" disabled={isViewOnly} />
         </div>
      </div>

      {/* Payment Section */}
      <div className="glass-card p-6 space-y-4">
        <h3 className="text-lg font-semibold">بيانات الدفع</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label>نوع الدفع</Label>
            <Select value={paymentType} onValueChange={(v) => { setPaymentType(v as any); if (v === "نقدي") { setDueDate(""); setPaidAmount(0); } }} disabled={isViewOnly}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="نقدي">نقدي</SelectItem>
                <SelectItem value="آجل">آجل</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {paymentType === "آجل" && (
            <>
              <div className="space-y-2">
                <Label>تاريخ الاستحقاق</Label>
                <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="glass-input" disabled={isViewOnly} />
              </div>
              <div className="space-y-2">
                <Label>مبلغ مدفوع مقدماً (اختياري)</Label>
                <Input type="number" min={0} max={totalAmount} step="0.01" value={paidAmount} onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)} className="glass-input" disabled={isViewOnly} />
              </div>
              {(() => {
                const pay = getPurchasePaymentSummary({ total_amount: totalAmount, paid_amount: paidAmount, payment_type: "آجل" }, linkedPaidTotal);
                return (
                  <>
                    {linkedPaidTotal > 0 && (
                      <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                        <div className="p-3 rounded-lg border border-border/60">
                          <div className="text-xs text-muted-foreground">دفعات مسددة من مديونية الموردين</div>
                          <div className="font-mono font-bold text-emerald-500">{linkedPaidTotal.toFixed(2)} ج.م</div>
                          <div className="text-[11px] text-muted-foreground mt-1">
                            {(linkedPayments as any[]).map((p) => `${p.payment_date}: ${Number(p.amount).toFixed(2)}`).join(" • ")}
                          </div>
                        </div>
                        <div className="p-3 rounded-lg border border-border/60">
                          <div className="text-xs text-muted-foreground">إجمالي المدفوع</div>
                          <div className="font-mono font-bold text-sky-500">{pay.paid.toFixed(2)} ج.م</div>
                        </div>
                        <div className="p-3 rounded-lg border border-border/60">
                          <div className="text-xs text-muted-foreground">حالة السداد</div>
                          <div className={pay.status === "credit_paid" ? "font-bold text-emerald-500" : pay.status === "credit_partial" ? "font-bold text-sky-500" : "font-bold text-amber-500"}>{pay.label}</div>
                        </div>
                      </div>
                    )}
                    <div className={pay.status === "credit_paid" ? "md:col-span-3 flex items-center gap-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-sm" : "md:col-span-3 flex items-center gap-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm"}>
                      <span className={pay.status === "credit_paid" ? "font-semibold text-emerald-600" : "font-semibold text-amber-600"}>
                        {pay.status === "credit_paid" && pay.remaining === 0 ? "تم السداد بالكامل:" : pay.remaining >= 0 ? "المتبقي للمورد:" : "المتبقي على المورد:"}
                      </span>
                      <span className={pay.status === "credit_paid" ? "font-mono text-lg font-bold text-emerald-600" : "font-mono text-lg font-bold text-amber-700 dark:text-amber-400"}>
                        {Math.abs(pay.remaining).toFixed(2)} ج.م
                      </span>
                    </div>
                  </>
                );
              })()}
            </>
          )}
        </div>
      </div>


      <div className="glass-card p-6 space-y-4">
       <div className="flex items-center justify-between">
           <h3 className="text-lg font-semibold">أصناف الفاتورة</h3>
           {!isViewOnly && <Button className="gap-2" onClick={() => setItemPickerOpen(true)}><Plus size={16} /> اختيار أصناف</Button>}
         </div>
         {items.length > 0 ? (
           <>
             <div className="relative max-w-md">
               <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
               <Input
                 placeholder="بحث في الأصناف المضافة بالاسم أو الكود..."
                 value={cartSearch}
                 onChange={(e) => setCartSearch(e.target.value)}
                 className="glass-input pr-9"
               />
             </div>
             <Table>
              <TableHeader><TableRow>
                <TableHead className="text-right">الكود</TableHead>
                <TableHead className="text-right">الصنف</TableHead>
                <TableHead className="text-right">الوحدة</TableHead>
                <TableHead className="text-right">الكمية</TableHead>
                <TableHead className="text-right">سعر الوحدة</TableHead>
                <TableHead className="text-right">الإجمالي قبل الخصم</TableHead>
                <TableHead className="text-right">نوع الخصم</TableHead>
                <TableHead className="text-right">قيمة الخصم</TableHead>
                <TableHead className="text-right">صافي الصنف</TableHead>
                {!isViewOnly && <TableHead className="text-right w-12"></TableHead>}
              </TableRow></TableHeader>
              <TableBody>
                {items.map((item, idx) => {
                  const q = cartSearch.trim().toLowerCase();
                  if (q && !((item.name || "").toLowerCase().includes(q) || (item.code || "").toLowerCase().includes(q))) return null;
                  const d = itemDiscounts[idx] ?? computeItemDiscount({ gross: item.total, kind: item.discount_kind, value: item.discount_value });
                  return (
                  <TableRow key={idx}>
                    <TableCell className="font-mono text-xs">{item.code || "—"}</TableCell>
                    <TableCell className="font-medium">{item.name}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{item.unit || "—"}</TableCell>
                    <TableCell>{isViewOnly ? item.quantity : <DecimalInput value={item.quantity} placeholder="0" onValueChange={(v) => updateItemField(idx, "quantity", v)} className="glass-input w-28" />}</TableCell>
                    <TableCell className="font-mono text-sm text-muted-foreground">{item.unit_cost.toFixed(2)}</TableCell>
                    <TableCell>{isViewOnly ? item.total.toFixed(2) : <Input type="number" min={0} step="0.01" value={item.total} onChange={(e) => updateItemField(idx, "total", parseFloat(e.target.value) || 0)} className="glass-input w-28" />}</TableCell>
                    <TableCell>
                      {isViewOnly ? (
                        <span className="text-sm text-muted-foreground">{DISCOUNT_KIND_LABELS[item.discount_kind]}</span>
                      ) : (
                        <Select value={item.discount_kind} onValueChange={(v) => updateItemDiscountKind(idx, v as DiscountKind)}>
                          <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {(Object.keys(DISCOUNT_KIND_LABELS) as DiscountKind[]).map((k) => (
                              <SelectItem key={k} value={k}>{DISCOUNT_KIND_LABELS[k]}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </TableCell>
                    <TableCell>
                      {item.discount_kind === "none" ? (
                        <span className="text-sm text-muted-foreground">—</span>
                      ) : isViewOnly ? (
                        <span className="font-mono text-sm">{d.discount.toFixed(2)} ج.م</span>
                      ) : (
                        <div className="space-y-1">
                          <DecimalInput value={item.discount_value} placeholder="0" onValueChange={(v) => updateItemField(idx, "discount_value", v)} className="glass-input w-24" />
                          <div className="text-[11px] font-mono text-muted-foreground">
                            {item.discount_kind === "percent"
                              ? `= ${d.discount.toFixed(2)} ج.م`
                              : `= ${d.percent.toFixed(2)}%`}
                          </div>
                          {d.capped && <div className="text-[11px] text-destructive">أقصى خصم: {d.gross.toFixed(2)} ج.م</div>}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-mono font-semibold text-emerald-600">{d.net.toFixed(2)}</TableCell>
                    {!isViewOnly && <TableCell><Button variant="ghost" size="icon" className="text-destructive" onClick={() => removeItem(idx)}><Trash2 size={15} /></Button></TableCell>}
                  </TableRow>
                  );
                })}
              </TableBody>
             </Table>
           </>
         ) : (
           <div className="text-center py-8 text-muted-foreground text-sm">لم يتم إضافة أصناف بعد</div>
          )}
       </div>

       {/* Invoice Total — below the items box */}
       <div className="glass-card p-4 flex items-center justify-between">
         <span className="text-sm font-medium text-muted-foreground">إجمالي الفاتورة</span>
         <span className="text-2xl font-black text-emerald-600">{totals.netInvoiceTotal.toFixed(2)} ج.م</span>
       </div>

       {/* Extra invoice-level discount */}
       <div className="glass-card p-6 space-y-4">
         <h3 className="text-lg font-semibold">خصم إضافي على الفاتورة</h3>
         <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
           <div className="space-y-2">
             <Label>نوع الخصم</Label>
             {isViewOnly ? (
               <div className="h-10 flex items-center text-sm text-muted-foreground">{DISCOUNT_KIND_LABELS[invoiceDiscountKind]}</div>
             ) : (
               <Select value={invoiceDiscountKind} onValueChange={(v) => { setInvoiceDiscountKind(v as DiscountKind); if (v === "none") setInvoiceDiscountValue(0); }}>
                 <SelectTrigger><SelectValue /></SelectTrigger>
                 <SelectContent>
                   {(Object.keys(DISCOUNT_KIND_LABELS) as DiscountKind[]).map((k) => (
                     <SelectItem key={k} value={k}>{DISCOUNT_KIND_LABELS[k]}</SelectItem>
                   ))}
                 </SelectContent>
               </Select>
             )}
           </div>
           <div className="space-y-2">
             <Label>قيمة الخصم</Label>
             <DecimalInput
               value={invoiceDiscountValue}
               placeholder="0"
               disabled={invoiceDiscountKind === "none" || isViewOnly}
               onValueChange={(v) => setInvoiceDiscountValue(v)}
               className="glass-input"
             />
             {invoiceDiscountKind !== "none" && (
               <p className="text-[11px] font-mono text-muted-foreground">
                 {invoiceDiscountKind === "percent"
                   ? `= ${totals.invoiceDiscount.toFixed(2)} ج.م`
                   : `= ${totals.invoiceDiscountPercent.toFixed(2)}%`}
               </p>
             )}
           </div>
           <div className="p-3 rounded-lg bg-muted/30 border border-border/60">
             <div className="text-xs text-muted-foreground">إجمالي الخصم الإضافي</div>
             <div className="font-mono text-lg font-bold text-red-500">{totals.invoiceDiscount.toFixed(2)} ج.م</div>
           </div>
         </div>
         {totals.invoiceDiscountCapped && !isViewOnly && (
           <p className="text-sm text-destructive">
             تم حدّ الخصم الإضافي عند صافي الأصناف ({totals.netItemsTotal.toFixed(2)} ج.م) — لا يمكن أن يتجاوزه.
           </p>
         )}
       </div>

       {/* Invoice financial summary */}
       <div className="glass-card p-6 space-y-3">
         <h3 className="text-lg font-semibold">ملخص الفاتورة</h3>
         <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8">
           {([
             { label: "إجمالي الأصناف قبل الخصم", value: totals.grossTotal, tone: "text-foreground" },
             { label: "إجمالي خصومات الأصناف", value: -totals.itemsDiscountTotal, tone: "text-red-500" },
             { label: "صافي الأصناف بعد خصومات الأصناف", value: totals.netItemsTotal, tone: "text-foreground" },
             { label: "الخصم الإضافي على الفاتورة", value: -totals.invoiceDiscount, tone: "text-red-500" },
             { label: "إجمالي الخصومات", value: -totals.totalDiscount, tone: "text-red-500" },
             { label: "صافي الفاتورة", value: totals.netInvoiceTotal, tone: "text-emerald-600" },
           ] as const).map((r) => (
             <div key={r.label} className="flex items-center justify-between py-2 border-b border-border/40 text-sm">
               <span className="text-muted-foreground">{r.label}</span>
               <span className={`font-mono font-bold ${r.tone}`}>{r.value.toFixed(2)} ج.م</span>
             </div>
           ))}
         </div>
         <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
           <span className="text-sm font-semibold text-emerald-600">إجمالي المستحق للمورد</span>
           <span className="font-mono text-xl font-black text-emerald-600">{totals.netInvoiceTotal.toFixed(2)} ج.م</span>
         </div>
         <p className="text-[11px] text-muted-foreground">
           لا توجد ضرائب أو مصاريف إضافية في النظام حاليًا، لذلك صافي الفاتورة هو المستحق للمورد.
         </p>
       </div>

       {!isViewOnly && (
         <div className="flex gap-3 justify-end">
           <Button variant="outline" className="gap-2" disabled={saveMutation.isPending} onClick={() => handleSave("مؤرشف")}><Archive size={16} /> حفظ كمؤرشفة</Button>
           <Button className="gap-2" disabled={saveMutation.isPending} onClick={() => handleSave("مكتمل")}><Save size={16} /> {saveMutation.isPending ? "جاري الحفظ..." : "حفظ التعديلات"}</Button>
         </div>
       )}

      <Dialog open={itemPickerOpen} onOpenChange={setItemPickerOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh]">
          <DialogHeader><DialogTitle>اختيار أصناف</DialogTitle></DialogHeader>
          <div className="space-y-4">
             <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="بحث بالصنف أو الكود..." value={itemSearch} onChange={(e) => setItemSearch(e.target.value)} className="glass-input pr-9" />
              </div>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-[180px]"><SelectValue placeholder="كل المجموعات" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل المجموعات</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
             </div>
            <div className="max-h-[50vh] overflow-y-auto space-y-1">
              {filteredStockItems.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground text-sm">لا توجد أصناف</p>
              ) : filteredStockItems.map((si: any) => {
                const isSelected = selectedItemIds.has(si.id);
                const alreadyAdded = items.some((i) => i.stock_item_id === si.id);
                return (
                  <div key={si.id} className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${alreadyAdded ? "bg-muted/50 opacity-50 cursor-not-allowed" : isSelected ? "bg-primary/10 border border-primary/30" : "hover:bg-muted/50"}`} onClick={() => !alreadyAdded && toggleItemSelection(si.id)}>
                    <Checkbox checked={isSelected || alreadyAdded} disabled={alreadyAdded} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{si.name}</span>
                        <span className="font-mono text-xs text-muted-foreground">{si.code}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">{si.inventory_categories?.name || "—"}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <Button className="w-full" disabled={selectedItemIds.size === 0} onClick={confirmItemSelection}>إضافة {selectedItemIds.size > 0 ? `(${selectedItemIds.size})` : ""} أصناف</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
