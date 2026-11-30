import { DecimalInput } from "@/components/ui/decimal-input";
import React, { useState, useMemo } from "react";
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
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ArrowRight, Plus, Search, Trash2, Save, Archive, CalendarIcon } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { applyBranchCostIn, recalculateGlobalPurchaseCost } from "@/lib/branchCostUtils";
import { useLocationStock } from "@/hooks/useLocationStock";
import {
  buildPurchaseItemRows, buildPurchaseOrderDiscountFields, netUnitCosts, computeItemDiscount,
  computeInvoiceTotals, DISCOUNT_KIND_LABELS, type DiscountKind,
} from "@/lib/purchaseDiscounts";

interface InvoiceItem {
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

export const AddPurchaseInvoicePage: React.FC = () => {
  const { auth } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const companyId = auth.profile?.company_id;

  const [supplierId, setSupplierId] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [destinationType, setDestinationType] = useState<"branch" | "warehouse" | "">("");
  const [destinationId, setDestinationId] = useState("");
  const { getLocationStock } = useLocationStock(destinationId || null, destinationType === "warehouse" ? "warehouse" : "branch");
  const [date, setDate] = useState<Date>(new Date());
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [itemPickerOpen, setItemPickerOpen] = useState(false);
  const [itemSearch, setItemSearch] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(new Set());
  const [categoryFilter, setCategoryFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [cartSearch, setCartSearch] = useState("");
  const [paymentType, setPaymentType] = useState<"نقدي" | "آجل">("نقدي");
  const [dueDate, setDueDate] = useState<Date | undefined>(undefined);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [invoiceDiscountKind, setInvoiceDiscountKind] = useState<DiscountKind>("none");
  const [invoiceDiscountValue, setInvoiceDiscountValue] = useState<number>(0);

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
      const { data, error } = await supabase.from("stock_items").select("*, inventory_categories(name), departments(name)").eq("active", true).order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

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
    if (departmentFilter && departmentFilter !== "all") {
      result = result.filter((s: any) => s.department_id === departmentFilter);
    }
    if (itemSearch.trim()) {
      const q = itemSearch.trim().toLowerCase();
      result = result.filter((s: any) =>
        s.name.toLowerCase().includes(q) ||
        (s.code || "").toLowerCase().includes(q) ||
        (s.inventory_categories?.name || "").toLowerCase().includes(q) ||
        (s.departments?.name || "").toLowerCase().includes(q)
      );
    }
    return result;
  }, [stockItems, itemSearch, categoryFilter, departmentFilter]);

  const selectableFilteredItems = useMemo(
    () => filteredStockItems.filter((si: any) => !items.some((i) => i.stock_item_id === si.id)),
    [filteredStockItems, items]
  );
  const allFilteredSelected = selectableFilteredItems.length > 0 &&
    selectableFilteredItems.every((si: any) => selectedItemIds.has(si.id));
  const toggleSelectAllFiltered = () => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        selectableFilteredItems.forEach((si: any) => next.delete(si.id));
      } else {
        selectableFilteredItems.forEach((si: any) => next.add(si.id));
      }
      return next;
    });
  };

  const toggleItemSelection = (id: string) => {
    setSelectedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const confirmItemSelection = () => {
    const newItems: InvoiceItem[] = [];
    selectedItemIds.forEach((id) => {
      if (items.some((i) => i.stock_item_id === id)) return;
      const si = stockItems.find((s: any) => s.id === id);
      if (si) {
        newItems.push({
          stock_item_id: si.id,
          name: si.name,
          code: si.code || "",
          quantity: 0,
          unit_cost: 0,
          total: 0,
          unit: si.stock_unit || "",
          discount_kind: "none",
          discount_value: 0,
        });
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
      if (field === "quantity" && updated[idx].total > 0) {
        updated[idx].unit_cost = updated[idx].total / (value || 1);
      } else if (field === "total" && updated[idx].quantity > 0) {
        updated[idx].unit_cost = value / (updated[idx].quantity || 1);
      }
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

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const saveMutation = useMutation({
    mutationFn: async (status: string) => {
      const selectedSupplier = suppliers.find((s: any) => s.id === supplierId);
      const { data: invoiceNum, error: numErr } = await supabase.rpc(
        "generate_purchase_invoice_number", { p_company_id: companyId! }
      );
      if (numErr) throw numErr;

      const { data: order, error: orderErr } = await supabase
        .from("purchase_orders")
        .insert({
          company_id: companyId!,
          supplier_id: supplierId,
          supplier_name: selectedSupplier?.name || "",
          department_id: departmentId || null,
          branch_id: destinationType === "branch" ? destinationId : null,
          warehouse_id: destinationType === "warehouse" ? destinationId : null,
          date: format(date, "yyyy-MM-dd"),
          notes: notes || null,
          total_amount: totalAmount,
          status,
          invoice_number: invoiceNum,
          creator_name: auth.profile?.full_name || "",
          payment_type: paymentType,
          due_date: paymentType === "آجل" && dueDate ? format(dueDate, "yyyy-MM-dd") : null,
          paid_amount: paymentType === "آجل" ? Math.min(Number(paidAmount) || 0, totalAmount) : totalAmount,
          ...buildPurchaseOrderDiscountFields(totals, invoiceDiscountKind, invoiceDiscountValue),
        } as any)
        .select("id")
        .single();
      if (orderErr) throw orderErr;

      if (items.length > 0) {
        const insertItems = buildPurchaseItemRows(items, itemDiscounts, totals).map((r) => ({
          purchase_order_id: order.id,
          ...r,
        }));
        const { error: itemsErr } = await supabase.from("purchase_items").insert(insertItems);
        if (itemsErr) throw itemsErr;
      }

      // Rebuild avg_cost and current_stock for each item when status is مكتمل
      // from the actual completed purchase invoices. This keeps new/edited/
      // archived invoices consistent for both branches and warehouses.
      if (status === "مكتمل") {
        // New purchase: incremental WAC on the location's ACTUAL on-hand stock
        // and its CURRENT average (same numbers shown in Inventory Balances):
        // (oldQty × oldAvg + newQty × newCost) ÷ (oldQty + newQty).
        // Rebuilding from old invoice prices ignored transfers/production
        // costs and produced a wrong average.
        const incoming = new Map<string, { qty: number; value: number }>();
        for (const [itIdx, it] of items.entries()) {
          if (!it.stock_item_id) continue;
          const q = Number(it.quantity) || 0;
          const prev = incoming.get(it.stock_item_id) ?? { qty: 0, value: 0 };
          incoming.set(it.stock_item_id, { qty: prev.qty + q, value: prev.value + q * (netUnits[itIdx] ?? 0) });
        }
        for (const [stockItemId, inc] of incoming) {
          if (inc.qty <= 0 || !destinationId) continue;
          await applyBranchCostIn({
            companyId: companyId!,
            stockItemId,
            branchId: destinationId,
            incomingQty: inc.qty,
            incomingUnitCost: inc.value / inc.qty,
            branchStockBefore: Math.max(getLocationStock(stockItemId), 0),
          });
          await recalculateGlobalPurchaseCost({ companyId: companyId!, stockItemId });
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["purchase-orders"] });
      qc.invalidateQueries({ queryKey: ["stock-items"] });
      qc.invalidateQueries({ queryKey: ["stock-items-all"] });
      qc.invalidateQueries({ queryKey: ["branch-costs"] });
      qc.invalidateQueries({ queryKey: ["loc-stock-purchases"] });
      toast.success("تم حفظ الفاتورة بنجاح");
      navigate("/purchases/invoices");
    },
    onError: (e: any) => toast.error(e.message),
  });

  const handleSave = (status: string) => {
    setSubmitted(true);
    if (!supplierId || !destinationType || !destinationId) return;
    if (items.length === 0) { toast.error("يرجى إضافة أصناف للفاتورة"); return; }
    if (paymentType === "آجل" && !dueDate) { toast.error("يرجى تحديد تاريخ الاستحقاق للفاتورة الآجلة"); return; }
    saveMutation.mutate(status);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/purchases/invoices")}>
          <ArrowRight size={20} />
        </Button>
        <h1 className="text-2xl font-black text-gradient">إضافة فاتورة مشتريات</h1>
      </div>

      {/* Form Fields */}
      <div className="glass-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>المورد</Label>
            <Select value={supplierId} onValueChange={setSupplierId}>
              <SelectTrigger><SelectValue placeholder="اختر المورد" /></SelectTrigger>
              <SelectContent>
                {suppliers.map((s: any) => (
                  <SelectItem key={s.id} value={s.id}>{s.name} {s.code ? `(${s.code})` : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {submitted && !supplierId && <p className="text-sm text-destructive">هذا الحقل مطلوب</p>}
          </div>

          <div className="space-y-2">
            <Label>التاريخ</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-full justify-start text-right font-normal", !date && "text-muted-foreground")}>
                  <CalendarIcon className="ml-2 h-4 w-4" />
                  {date ? format(date, "yyyy-MM-dd") : "اختر التاريخ"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={date} onSelect={(d) => d && setDate(d)} initialFocus className={cn("p-3 pointer-events-auto")} />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <Label>الوجهة</Label>
            <Select value={destinationType} onValueChange={(v) => { setDestinationType(v as any); setDestinationId(""); if (v === "warehouse") setDepartmentId(""); }}>
              <SelectTrigger><SelectValue placeholder="فرع أو مخزن" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="branch">فرع</SelectItem>
                <SelectItem value="warehouse">مخزن</SelectItem>
              </SelectContent>
            </Select>
            {submitted && !destinationType && <p className="text-sm text-destructive">هذا الحقل مطلوب</p>}
          </div>

          {destinationType && (
            <div className="space-y-2">
              <Label>{destinationType === "branch" ? "الفرع" : "المخزن"}</Label>
              <Select value={destinationId} onValueChange={setDestinationId}>
                <SelectTrigger><SelectValue placeholder={`اختر ${destinationType === "branch" ? "الفرع" : "المخزن"}`} /></SelectTrigger>
                <SelectContent>
                  {(destinationType === "branch" ? branches : warehouses).map((d: any) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {submitted && !destinationId && <p className="text-sm text-destructive">هذا الحقل مطلوب</p>}
            </div>
          )}

          {destinationType !== "warehouse" && (
            <div className="space-y-2">
              <Label>القسم المستلم</Label>
              <Select value={departmentId} onValueChange={setDepartmentId}>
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
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="ملاحظات إضافية..." className="glass-input" />
        </div>
      </div>

      {/* Payment Section */}
      <div className="glass-card p-6 space-y-4">
        <h3 className="text-lg font-semibold">بيانات الدفع</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label>نوع الدفع</Label>
            <Select value={paymentType} onValueChange={(v) => { setPaymentType(v as any); if (v === "نقدي") { setDueDate(undefined); setPaidAmount(0); } }}>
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
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("w-full justify-start text-right font-normal", !dueDate && "text-muted-foreground")}>
                      <CalendarIcon className="ml-2 h-4 w-4" />
                      {dueDate ? format(dueDate, "yyyy-MM-dd") : "اختر التاريخ"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar mode="single" selected={dueDate} onSelect={setDueDate} initialFocus className={cn("p-3 pointer-events-auto")} />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label>مبلغ مدفوع مقدماً (اختياري)</Label>
                <Input type="number" min={0} max={totalAmount} step="0.01" value={paidAmount} onChange={(e) => setPaidAmount(parseFloat(e.target.value) || 0)} className="glass-input" />
              </div>
              <div className="md:col-span-3 flex items-center gap-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm">
                <span className="font-semibold text-amber-600">{(totalAmount - (Number(paidAmount) || 0)) >= 0 ? "المتبقي للمورد:" : "المتبقي على المورد:"}</span>
                <span className="font-mono text-lg font-bold text-amber-700 dark:text-amber-400">
                  {Math.abs(totalAmount - (Number(paidAmount) || 0)).toFixed(2)} ج.م
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Items Section */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold">أصناف الفاتورة</h3>
          <Button className="gap-2" onClick={() => setItemPickerOpen(true)}>
            <Plus size={16} /> اختيار أصناف
          </Button>
        </div>

        {items.length > 0 && (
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
            <TableHeader>
              <TableRow>
                <TableHead className="text-right">الكود</TableHead>
                <TableHead className="text-right">الصنف</TableHead>
                <TableHead className="text-right">الوحدة</TableHead>
                <TableHead className="text-right">الكمية</TableHead>
                <TableHead className="text-right">سعر الوحدة</TableHead>
                <TableHead className="text-right">الإجمالي قبل الخصم</TableHead>
                <TableHead className="text-right">نوع الخصم</TableHead>
                <TableHead className="text-right">قيمة الخصم</TableHead>
                <TableHead className="text-right">صافي الصنف</TableHead>
                <TableHead className="text-right w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item, idx) => {
                const q = cartSearch.trim().toLowerCase();
                if (q && !(item.name?.toLowerCase().includes(q) || item.code?.toLowerCase().includes(q))) return null;
                const d = itemDiscounts[idx] ?? computeItemDiscount({ gross: item.total, kind: item.discount_kind, value: item.discount_value });
                return (
                <TableRow key={item.stock_item_id}>
                  <TableCell className="font-mono text-xs">{item.code}</TableCell>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{item.unit || "—"}</TableCell>
                  <TableCell>
                    <DecimalInput value={item.quantity} placeholder="0" onValueChange={(v) => updateItemField(idx, "quantity", v)} className="glass-input w-28" />
                  </TableCell>
                  <TableCell className="font-mono text-sm text-muted-foreground">{item.unit_cost.toFixed(2)}</TableCell>
                  <TableCell>
                    <Input type="number" min={0} step="0.01" value={item.total} onChange={(e) => updateItemField(idx, "total", parseFloat(e.target.value) || 0)} className="glass-input w-28" />
                  </TableCell>
                  <TableCell>
                    <Select value={item.discount_kind} onValueChange={(v) => updateItemDiscountKind(idx, v as DiscountKind)}>
                      <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(Object.keys(DISCOUNT_KIND_LABELS) as DiscountKind[]).map((k) => (
                          <SelectItem key={k} value={k}>{DISCOUNT_KIND_LABELS[k]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    {item.discount_kind === "none" ? (
                      <span className="text-sm text-muted-foreground">—</span>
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
                  <TableCell>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => removeItem(idx)}><Trash2 size={15} /></Button>
                  </TableCell>
                </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </>
        )}

        {items.length === 0 && (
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
            <Select value={invoiceDiscountKind} onValueChange={(v) => { setInvoiceDiscountKind(v as DiscountKind); if (v === "none") setInvoiceDiscountValue(0); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(DISCOUNT_KIND_LABELS) as DiscountKind[]).map((k) => (
                  <SelectItem key={k} value={k}>{DISCOUNT_KIND_LABELS[k]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>قيمة الخصم</Label>
            <DecimalInput
              value={invoiceDiscountValue}
              placeholder="0"
              disabled={invoiceDiscountKind === "none"}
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
        {totals.invoiceDiscountCapped && (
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

      {/* Save Buttons */}
      <div className="flex gap-3 justify-end">
        <Button variant="outline" className="gap-2" disabled={saveMutation.isPending} onClick={() => handleSave("مؤرشف")}>
          <Archive size={16} /> حفظ كمؤرشفة
        </Button>
        <Button className="gap-2" disabled={saveMutation.isPending} onClick={() => handleSave("مكتمل")}>
          <Save size={16} /> {saveMutation.isPending ? "جاري الحفظ..." : "حفظ الفاتورة"}
        </Button>
      </div>

      {/* Item Picker Dialog */}
      <Dialog open={itemPickerOpen} onOpenChange={setItemPickerOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[80vh]">
          <DialogHeader><DialogTitle>اختيار أصناف</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="flex gap-2 flex-wrap">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="بحث بالصنف أو الكود..." value={itemSearch} onChange={(e) => setItemSearch(e.target.value)} className="glass-input pr-9" />
              </div>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-[160px]"><SelectValue placeholder="كل المجموعات" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل المجموعات</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
                <SelectTrigger className="w-[160px]"><SelectValue placeholder="كل الأقسام" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">كل الأقسام</SelectItem>
                  {departments.map((d: any) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectableFilteredItems.length > 0 && (
              <div
                className="flex items-center gap-3 p-2 rounded-lg bg-muted/30 cursor-pointer hover:bg-muted/50"
                onClick={toggleSelectAllFiltered}
              >
                <Checkbox checked={allFilteredSelected} />
                <span className="text-sm font-medium">
                  تحديد كل الأصناف الظاهرة ({selectableFilteredItems.length})
                </span>
              </div>
            )}
            <div className="max-h-[50vh] overflow-y-auto space-y-1">
              {filteredStockItems.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground text-sm">لا توجد أصناف</p>
              ) : (
                filteredStockItems.map((si: any) => {
                  const isSelected = selectedItemIds.has(si.id);
                  const alreadyAdded = items.some((i) => i.stock_item_id === si.id);
                  return (
                    <div
                      key={si.id}
                      className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                        alreadyAdded ? "bg-muted/50 opacity-50 cursor-not-allowed" :
                        isSelected ? "bg-primary/10 border border-primary/30" : "hover:bg-muted/50"
                      }`}
                      onClick={() => !alreadyAdded && toggleItemSelection(si.id)}
                    >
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
                })
              )}
            </div>
            <Button className="w-full" disabled={selectedItemIds.size === 0} onClick={confirmItemSelection}>
              إضافة {selectedItemIds.size > 0 ? `(${selectedItemIds.size})` : ""} أصناف
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
