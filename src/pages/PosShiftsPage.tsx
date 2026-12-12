import React, { useState } from "react";
import { summarizeSalesByChannelAndPayment } from "@/lib/posChannelPayments";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { format, startOfDay, endOfDay } from "date-fns";
import { CalendarIcon, Clock, Eye, Layers, Receipt, Printer, Trash2, Plus, Users, Check, X, Edit2 } from "lucide-react";
import { ExportButtons } from "@/components/ExportButtons";
import { toast } from "sonner";

export const PosShiftsPage: React.FC = () => {
  const { auth } = useAuth();
  const companyId = auth.profile?.company_id;
  const queryClient = useQueryClient();

  // Shifts tab state
  const [branchId, setBranchId] = useState("");
  const [dateFrom, setDateFrom] = useState<Date | undefined>(new Date());
  const [dateTo, setDateTo] = useState<Date | undefined>(new Date());
  const [detailShift, setDetailShift] = useState<any>(null);
  const [deleteShift, setDeleteShift] = useState<any>(null);

  // Definitions tab state
  const [showDefDialog, setShowDefDialog] = useState(false);
  const [editingDef, setEditingDef] = useState<any>(null);
  const [defName, setDefName] = useState("");
  const [defCashierId, setDefCashierId] = useState("");
  const [defPassword, setDefPassword] = useState("");
  const [deleteDef, setDeleteDef] = useState<any>(null);

  // ---- Queries ----
  const { data: branches } = useQuery({
    queryKey: ["branches", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("branches").select("*").eq("company_id", companyId!).eq("active", true);
      if (error) throw error;
      return data;
    },
    enabled: !!companyId,
  });

  const { data: shifts, isLoading } = useQuery({
    queryKey: ["pos-shifts-list", companyId, branchId, dateFrom?.toISOString(), dateTo?.toISOString()],
    queryFn: async () => {
      let query = supabase.from("pos_shifts").select("*").eq("company_id", companyId!).order("opened_at", { ascending: false });
      if (branchId) query = query.eq("branch_id", branchId);
      if (dateFrom) query = query.gte("opened_at", startOfDay(dateFrom).toISOString());
      if (dateTo) query = query.lte("opened_at", endOfDay(dateTo).toISOString());
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: cashiers } = useQuery({
    queryKey: ["pos-cashiers", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_company_profiles_directory", { _company_id: companyId! });
      if (error) throw error;
      const { data: roles } = await supabase.from("job_roles").select("id, name").eq("company_id", companyId!);
      const isCashierText = (t?: string | null) => {
        const v = (t || "").toLowerCase();
        return v.includes("كاشير") || v.includes("cashier");
      };
      const cashierRoleIds = new Set((roles || []).filter((r: any) => isCashierText(r.name)).map((r: any) => r.id));
      return (data || [])
        .filter((p: any) => p.status === "نشط")
        .filter((p: any) => (p.job_role_id && cashierRoleIds.has(p.job_role_id)))
        .map((p: any) => ({ id: p.id, full_name: p.full_name, user_code: p.user_code }))
        .sort((a: any, b: any) => (a.full_name || "").localeCompare(b.full_name || ""));
    },
    enabled: !!companyId,
  });

  const { data: definitions } = useQuery({
    queryKey: ["pos-shift-definitions", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("pos_shift_definitions")
        .select("*, profiles:cashier_profile_id(id, full_name, user_code)")
        .eq("company_id", companyId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!companyId,
  });

  // Detail queries
  const { data: detailChannels } = useQuery({
    queryKey: ["pos-shift-detail-channels", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("pos_channels").select("id, name, sort_order").eq("company_id", companyId!);
      if (error) throw error;
      return data || [];
    },
    enabled: !!companyId,
  });

  const { data: detailSales } = useQuery({
    queryKey: ["pos-shift-detail-sales", detailShift?.id],
    queryFn: async () => {
      if (!detailShift) return [];
      let query = supabase.from("pos_sales").select("*").eq("company_id", companyId!).eq("status", "مكتمل").gte("date", detailShift.opened_at);
      if (detailShift.closed_at) query = query.lte("date", detailShift.closed_at);
      if (detailShift.branch_id) query = query.eq("branch_id", detailShift.branch_id);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!detailShift,
  });

  const { data: detailExpenses } = useQuery({
    queryKey: ["pos-shift-detail-expenses", detailShift?.id],
    queryFn: async () => {
      if (!detailShift) return [];
      const { data, error } = await supabase.from("pos_shift_expenses").select("*").eq("shift_id", detailShift.id).order("created_at");
      if (error) throw error;
      return data || [];
    },
    enabled: !!detailShift,
  });

  const { data: detailReturns } = useQuery({
    queryKey: ["pos-shift-detail-returns", detailShift?.id],
    queryFn: async () => {
      if (!detailShift) return [];
      let query = supabase.from("pos_returns").select("*").eq("company_id", companyId!).gte("date", detailShift.opened_at);
      if (detailShift.closed_at) query = query.lte("date", detailShift.closed_at);
      if (detailShift.branch_id) query = query.eq("branch_id", detailShift.branch_id);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!detailShift,
  });

  // ---- Mutations ----
  const deleteShiftMutation = useMutation({
    mutationFn: async (shiftId: string) => {
      await supabase.from("pos_shift_expenses").delete().eq("shift_id", shiftId);
      const { error } = await supabase.from("pos_shifts").delete().eq("id", shiftId);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("تم حذف الشيفت"); queryClient.invalidateQueries({ queryKey: ["pos-shifts-list"] }); setDeleteShift(null); },
    onError: () => { toast.error("فشل في حذف الشيفت"); },
  });

  const saveDefMutation = useMutation({
    mutationFn: async () => {
      if (!defName.trim()) throw new Error("اسم الشيفت مطلوب");
      if (editingDef) {
        const { error } = await supabase.from("pos_shift_definitions").update({
          shift_name: defName.trim(),
          cashier_profile_id: defCashierId || null,
          pos_password: defPassword || null,
        }).eq("id", editingDef.id);
        if (error) throw error;
      } else {
        const { data: codeData } = await supabase.rpc("generate_shift_definition_code", { p_company_id: companyId! });
        const { error } = await supabase.from("pos_shift_definitions").insert({
          company_id: companyId!,
          definition_code: codeData,
          shift_name: defName.trim(),
          cashier_profile_id: defCashierId || null,
          pos_password: defPassword || null,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(editingDef ? "تم تعديل التعريف" : "تم إضافة تعريف الشيفت");
      queryClient.invalidateQueries({ queryKey: ["pos-shift-definitions"] });
      closeDefDialog();
    },
    onError: (e: any) => { toast.error(e.message || "فشل في الحفظ"); },
  });

  const deleteDefMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("pos_shift_definitions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("تم الحذف"); queryClient.invalidateQueries({ queryKey: ["pos-shift-definitions"] }); setDeleteDef(null); },
    onError: () => { toast.error("فشل في الحذف"); },
  });

  // ---- Helpers ----
  const closeDefDialog = () => { setShowDefDialog(false); setEditingDef(null); setDefName(""); setDefCashierId(""); setDefPassword(""); };

  const openEditDef = (def: any) => {
    setEditingDef(def);
    setDefName(def.shift_name || "");
    setDefCashierId(def.cashier_profile_id || "");
    setDefPassword(def.pos_password || "");
    setShowDefDialog(true);
  };

  const handlePrintShift = (shift: any) => {
    const html = `<!DOCTYPE html><html dir="rtl"><head><meta charset="utf-8"><title>شيفت ${shift.shift_number || ""}</title>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@700;800;900&display=swap');
      *{margin:0;padding:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
      body{font-family:'Cairo','Tahoma',sans-serif;direction:rtl;padding:16px;font-size:14px;color:#000;font-weight:700;line-height:1.6}
      h2{text-align:center;margin-bottom:16px;font-size:20px;font-weight:900;color:#000;border-bottom:3px solid #000;padding-bottom:8px}
      .row{display:flex;justify-content:space-between;padding:6px 0;border-bottom:2px solid #000;font-size:14px}
      .label{color:#000;font-weight:800}
      .value{font-weight:900;color:#000}
      .section{margin:10px 0;padding:10px;background:#f0f0f0;border:2px solid #000;border-radius:4px}
      @media print{@page{margin:10mm}}
    </style></head><body>
    <h2>تقرير الشيفت ${shift.shift_number || ""}</h2>
    <div class="section">
      <div class="row"><span class="label">كود الشيفت:</span><span class="value">${shift.shift_number || "—"}</span></div>
      ${shift.shift_name ? `<div class="row"><span class="label">اسم الشيفت:</span><span class="value">${shift.shift_name}</span></div>` : ""}
      <div class="row"><span class="label">الحالة:</span><span class="value">${shift.status}</span></div>
      <div class="row"><span class="label">الكاشير (فتح):</span><span class="value">${shift.opened_by || "—"}</span></div>
      ${shift.closed_by ? `<div class="row"><span class="label">الكاشير (إغلاق):</span><span class="value">${shift.closed_by}</span></div>` : ""}
      <div class="row"><span class="label">وقت الفتح:</span><span class="value">${format(new Date(shift.opened_at), "yyyy/MM/dd HH:mm")}</span></div>
      <div class="row"><span class="label">وقت الإغلاق:</span><span class="value">${shift.closed_at ? format(new Date(shift.closed_at), "yyyy/MM/dd HH:mm") : "مفتوح"}</span></div>
      <div class="row"><span class="label">المبلغ الافتتاحي:</span><span class="value">${(shift.opening_cash || 0).toFixed(2)} EGP</span></div>
    </div></body></html>`;
    const w = window.open("", "_blank", "width=500,height=700");
    if (w) { w.document.write(html); w.document.close(); setTimeout(() => w.print(), 300); }
  };

  // ---- Computed ----
  const totalShifts = shifts?.length || 0;
  const openShifts = shifts?.filter((s: any) => s.status === "مفتوح").length || 0;
  const closedShifts = shifts?.filter((s: any) => s.status === "مغلق").length || 0;

  const dTotalSales = detailSales?.reduce((s: number, sale: any) => s + sale.total_amount, 0) ?? 0;
  const dTotalCash = detailSales?.filter((s: any) => s.payment_method === "كاش").reduce((s: number, sale: any) => s + sale.total_amount, 0) ?? 0;
  const dTotalVisa = detailSales?.filter((s: any) => s.payment_method === "فيزا").reduce((s: number, sale: any) => s + sale.total_amount, 0) ?? 0;
  const dTotalInstapay = detailSales?.filter((s: any) => s.payment_method === "انستا باي").reduce((s: number, sale: any) => s + sale.total_amount, 0) ?? 0;
  const dTotalVodafone = detailSales?.filter((s: any) => s.payment_method === "فودافون كاش").reduce((s: number, sale: any) => s + (Number(sale.total_amount) || 0), 0) ?? 0;
  const dInvoiceCount = detailSales?.length ?? 0;
  const dChannelBreakdown = summarizeSalesByChannelAndPayment(detailSales, detailChannels);
  const dTotalExpenses = detailExpenses?.reduce((s: number, e: any) => s + (e.amount || 0), 0) ?? 0;
  const dTotalReturns = detailReturns?.reduce((s: number, r: any) => s + (r.total_amount || 0), 0) ?? 0;
  const dNetCash = (detailShift?.opening_cash ?? 0) + dTotalCash - dTotalExpenses - dTotalReturns;

  const tableData = (shifts || []).map((s: any) => ({
    "كود الشيفت": s.shift_number || "—",
    "اسم الشيفت": s.shift_name || "—",
    "الحالة": s.status,
    "الكاشير": s.opened_by || "—",
    "وقت الفتح": format(new Date(s.opened_at), "yyyy/MM/dd HH:mm"),
    "وقت الإغلاق": s.closed_at ? format(new Date(s.closed_at), "yyyy/MM/dd HH:mm") : "—",
    "المبلغ الافتتاحي": (s.opening_cash || 0).toFixed(2),
    "مبلغ الإغلاق": s.actual_cash != null ? Number(s.actual_cash).toFixed(2) : "—",
  }));

  return (
    <div className="space-y-6" dir="rtl">
      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="glass-card border-border/50">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="p-3 rounded-xl bg-primary/10"><Layers className="h-5 w-5 text-primary" /></div>
            <div><p className="text-xs text-muted-foreground">إجمالي الشيفتات</p><p className="text-xl font-black text-foreground">{totalShifts}</p></div>
          </CardContent>
        </Card>
        <Card className="glass-card border-border/50">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="p-3 rounded-xl bg-green-500/10"><Clock className="h-5 w-5 text-green-500" /></div>
            <div><p className="text-xs text-muted-foreground">مفتوح</p><p className="text-xl font-black text-green-500">{openShifts}</p></div>
          </CardContent>
        </Card>
        <Card className="glass-card border-border/50">
          <CardContent className="flex items-center gap-4 p-4">
            <div className="p-3 rounded-xl bg-muted"><Receipt className="h-5 w-5 text-muted-foreground" /></div>
            <div><p className="text-xs text-muted-foreground">مغلق</p><p className="text-xl font-black text-foreground">{closedShifts}</p></div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="shifts" className="space-y-4">
        <TabsList>
          <TabsTrigger value="shifts" className="gap-2"><Receipt className="h-4 w-4" /> سجل الشيفتات</TabsTrigger>
          <TabsTrigger value="definitions" className="gap-2"><Users className="h-4 w-4" /> تعريف الشيفتات</TabsTrigger>
        </TabsList>

        {/* ===== Tab: Shifts History ===== */}
        <TabsContent value="shifts" className="space-y-4">
          <Card className="glass-card border-border/50">
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center gap-3">
                {branches && branches.length > 1 && (
                  <Select value={branchId} onValueChange={setBranchId}>
                    <SelectTrigger className="glass-input w-[180px]"><SelectValue placeholder="كل الفروع" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">كل الفروع</SelectItem>
                      {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("glass-input w-[150px] justify-start text-sm", !dateFrom && "text-muted-foreground")}>
                      <CalendarIcon className="h-4 w-4 ml-1" />{dateFrom ? format(dateFrom, "yyyy/MM/dd") : "من"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={dateFrom} onSelect={setDateFrom} className="pointer-events-auto" /></PopoverContent>
                </Popover>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className={cn("glass-input w-[150px] justify-start text-sm", !dateTo && "text-muted-foreground")}>
                      <CalendarIcon className="h-4 w-4 ml-1" />{dateTo ? format(dateTo, "yyyy/MM/dd") : "إلى"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={dateTo} onSelect={setDateTo} className="pointer-events-auto" /></PopoverContent>
                </Popover>
                <div className="mr-auto">
                  <ExportButtons data={tableData} filename="سجل_الشيفتات" title="سجل الشيفتات" columns={[
                    { label: "كود الشيفت", key: "كود الشيفت" },
                    { label: "اسم الشيفت", key: "اسم الشيفت" },
                    { label: "الحالة", key: "الحالة" },
                    { label: "الكاشير", key: "الكاشير" },
                    { label: "وقت الفتح", key: "وقت الفتح" },
                    { label: "وقت الإغلاق", key: "وقت الإغلاق" },
                    { label: "المبلغ الافتتاحي", key: "المبلغ الافتتاحي" },
                    { label: "مبلغ الإغلاق", key: "مبلغ الإغلاق" },
                  ]} filters={[
                    { label: "الفرع", value: !branchId ? "الكل" : (branches?.find((b: any) => b.id === branchId)?.name ?? "—") },
                    { label: "من تاريخ", value: dateFrom ? format(dateFrom, "yyyy/MM/dd") : "—" },
                    { label: "إلى تاريخ", value: dateTo ? format(dateTo, "yyyy/MM/dd") : "—" },
                  ]} />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="glass-card border-border/50">
            <CardContent className="p-0">
              <ScrollArea className="h-[calc(100vh-480px)]">
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/50">
                      <TableHead className="text-right whitespace-nowrap">كود الشيفت</TableHead>
                      <TableHead className="text-right whitespace-nowrap">اسم الشيفت</TableHead>
                      <TableHead className="text-right whitespace-nowrap">الحالة</TableHead>
                      <TableHead className="text-right whitespace-nowrap">الكاشير</TableHead>
                      <TableHead className="text-right whitespace-nowrap">وقت الفتح</TableHead>
                      <TableHead className="text-right whitespace-nowrap">وقت الإغلاق</TableHead>
                      <TableHead className="text-right whitespace-nowrap">المبلغ الافتتاحي</TableHead>
                      <TableHead className="text-right whitespace-nowrap">مبلغ الإغلاق</TableHead>
                      <TableHead className="text-center whitespace-nowrap">إجراءات</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-8">جاري التحميل...</TableCell></TableRow>
                    ) : !shifts?.length ? (
                      <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-8">لا توجد شيفتات</TableCell></TableRow>
                    ) : (
                      shifts.map((shift: any) => (
                        <TableRow key={shift.id} className="border-border/30 hover:bg-muted/30">
                          <TableCell className="text-right font-mono text-xs font-bold text-primary py-3 whitespace-nowrap">{shift.shift_number || "—"}</TableCell>
                          <TableCell className="text-right text-sm py-3 whitespace-nowrap">{shift.shift_name || "—"}</TableCell>
                          <TableCell className="text-right py-3 whitespace-nowrap">
                            <Badge variant={shift.status === "مفتوح" ? "default" : "secondary"} className={cn("text-[10px]", shift.status === "مفتوح" && "bg-green-500/20 text-green-500 border-green-500/30")}>
                              {shift.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-sm py-3 whitespace-nowrap">{shift.opened_by || "—"}</TableCell>
                          <TableCell className="text-right text-xs text-muted-foreground py-3 whitespace-nowrap">{format(new Date(shift.opened_at), "yyyy/MM/dd HH:mm")}</TableCell>
                          <TableCell className="text-right text-xs text-muted-foreground py-3 whitespace-nowrap">{shift.closed_at ? format(new Date(shift.closed_at), "yyyy/MM/dd HH:mm") : "—"}</TableCell>
                          <TableCell className="text-right font-bold text-sm py-3 whitespace-nowrap">{(shift.opening_cash || 0).toFixed(2)} EGP</TableCell>
                          <TableCell className="text-right font-bold text-sm py-3 whitespace-nowrap">{shift.actual_cash != null ? `${Number(shift.actual_cash).toFixed(2)} EGP` : "—"}</TableCell>
                          <TableCell className="text-center py-3 whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setDetailShift(shift)} title="تفاصيل"><Eye className="h-4 w-4" /></Button>
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => handlePrintShift(shift)} title="طباعة"><Printer className="h-4 w-4" /></Button>
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => setDeleteShift(shift)} title="حذف"><Trash2 className="h-4 w-4" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===== Tab: Shift Definitions ===== */}
        <TabsContent value="definitions" className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">تعريف أنواع الشيفتات مع تحديد الكاشير المسؤول والباسورد</p>
            <Button className="gap-2" onClick={() => { closeDefDialog(); setShowDefDialog(true); }}>
              <Plus className="h-4 w-4" /> إضافة تعريف شيفت
            </Button>
          </div>

          <Card className="glass-card border-border/50">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="border-border/50">
                    <TableHead className="text-right whitespace-nowrap">كود الشيفت</TableHead>
                    <TableHead className="text-right whitespace-nowrap">اسم الشيفت</TableHead>
                    <TableHead className="text-right whitespace-nowrap">الكاشير المسؤول</TableHead>
                    <TableHead className="text-center whitespace-nowrap">الباسورد</TableHead>
                    <TableHead className="text-center whitespace-nowrap">الحالة</TableHead>
                    <TableHead className="text-center whitespace-nowrap">إجراءات</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!definitions?.length ? (
                    <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">لا توجد تعريفات — أضف تعريف شيفت جديد</TableCell></TableRow>
                  ) : (
                    definitions.map((def: any) => (
                      <TableRow key={def.id} className="border-border/30 hover:bg-muted/30">
                        <TableCell className="font-mono text-xs font-bold text-primary py-3 whitespace-nowrap">{def.definition_code || "—"}</TableCell>
                        <TableCell className="text-sm font-medium py-3 whitespace-nowrap">{def.shift_name}</TableCell>
                        <TableCell className="text-sm py-3 whitespace-nowrap">
                          {def.profiles ? (
                            <span>{def.profiles.full_name} <span className="text-xs text-muted-foreground">({def.profiles.user_code || "—"})</span></span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center py-3 whitespace-nowrap">
                          {def.pos_password ? (
                            <Badge className="bg-green-500/20 text-green-500 border-green-500/30 text-[10px]"><Check className="h-3 w-3 ml-1" /> مُعيّن</Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[10px]"><X className="h-3 w-3 ml-1" /> غير مُعيّن</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-center py-3 whitespace-nowrap">
                          <Badge variant={def.active ? "default" : "secondary"} className={cn("text-[10px]", def.active && "bg-green-500/20 text-green-500 border-green-500/30")}>
                            {def.active ? "نشط" : "غير نشط"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center py-3 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1">
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => openEditDef(def)} title="تعديل"><Edit2 className="h-4 w-4" /></Button>
                            <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => setDeleteDef(def)} title="حذف"><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ===== Detail Dialog ===== */}
      <Dialog open={!!detailShift} onOpenChange={(open) => !open && setDetailShift(null)}>
        <DialogContent className="max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-primary" />
              تفاصيل الشيفت {detailShift?.shift_number || ""}
            </DialogTitle>
          </DialogHeader>
          {detailShift && (
            <div className="space-y-3 text-sm">
              <div className="p-3 rounded-lg bg-muted/50 space-y-1">
                <p><span className="text-muted-foreground">كود الشيفت:</span> <span className="font-bold text-primary">{detailShift.shift_number || "—"}</span></p>
                {detailShift.shift_name && <p><span className="text-muted-foreground">اسم الشيفت:</span> <span className="font-bold">{detailShift.shift_name}</span></p>}
                <p><span className="text-muted-foreground">الحالة:</span> <Badge variant={detailShift.status === "مفتوح" ? "default" : "secondary"} className="text-[10px] mr-1">{detailShift.status}</Badge></p>
                <p><span className="text-muted-foreground">وقت الفتح:</span> {format(new Date(detailShift.opened_at), "yyyy/MM/dd HH:mm")}</p>
                <p><span className="text-muted-foreground">وقت الإغلاق:</span> {detailShift.closed_at ? format(new Date(detailShift.closed_at), "yyyy/MM/dd HH:mm") : "مفتوح"}</p>
                <p><span className="text-muted-foreground">الكاشير (فتح):</span> {detailShift.opened_by || "—"}</p>
                {detailShift.closed_by && <p><span className="text-muted-foreground">الكاشير (إغلاق):</span> {detailShift.closed_by}</p>}
                <p><span className="text-muted-foreground">المبلغ الافتتاحي:</span> {(detailShift.opening_cash || 0).toFixed(2)} EGP</p>
              </div>
              <div className="p-3 rounded-lg bg-primary/5 space-y-1">
                <p><span className="text-muted-foreground">عدد الفواتير:</span> <span className="font-bold">{dInvoiceCount}</span></p>
                <p><span className="text-muted-foreground">إجمالي المبيعات:</span> <span className="font-bold text-primary">{dTotalSales.toFixed(2)} EGP</span></p>
                <p><span className="text-muted-foreground">كاش:</span> <span className="font-bold">{dTotalCash.toFixed(2)} EGP</span></p>
                <p><span className="text-muted-foreground">فيزا:</span> <span className="font-bold">{dTotalVisa.toFixed(2)} EGP</span></p>
                {dTotalInstapay > 0 && (
                  <p><span className="text-muted-foreground">انستا باي:</span> <span className="font-bold">{dTotalInstapay.toFixed(2)} EGP</span></p>
                )}
                <p><span className="text-muted-foreground">فودافون كاش:</span> <span className="font-bold">{dTotalVodafone.toFixed(2)} EGP</span></p>
              </div>
              {dChannelBreakdown.length > 0 && (
                <div className="p-3 rounded-lg bg-muted/50 border border-border/50 space-y-2">
                  <p className="font-bold">المبيعات حسب القناة وطريقة السداد</p>
                  {dChannelBreakdown.map((ch) => (
                    <div key={ch.channelId ?? "none"} className="space-y-0.5">
                      <p className="flex justify-between font-bold"><span>{ch.channelName} ({ch.count} فاتورة)</span><span className="text-primary">{ch.total.toFixed(2)} EGP</span></p>
                      {ch.methods.map((m) => (
                        <p key={m.method} className="flex justify-between text-xs pr-3"><span className="text-muted-foreground">— {m.method} ({m.count})</span><span>{m.total.toFixed(2)} EGP</span></p>
                      ))}
                    </div>
                  ))}
                </div>
              )}
              {dTotalExpenses > 0 && (
                <div className="p-3 rounded-lg bg-destructive/5 border border-destructive/10 space-y-1">
                  <p className="font-bold text-destructive text-xs">المصروفات ({detailExpenses?.length || 0})</p>
                  {detailExpenses?.map((e: any) => (
                    <p key={e.id} className="text-xs"><span className="text-muted-foreground">{e.description}:</span> <span className="font-bold">{e.amount?.toFixed(2)} EGP</span></p>
                  ))}
                  <p className="text-xs font-bold border-t border-destructive/10 pt-1 mt-1">إجمالي: {dTotalExpenses.toFixed(2)} EGP</p>
                </div>
              )}
              {dTotalReturns > 0 && (
                <div className="p-3 rounded-lg bg-destructive/5 border border-destructive/10 space-y-1">
                  <p className="font-bold text-destructive text-xs">المرتجعات ({detailReturns?.length || 0})</p>
                  <p className="text-xs font-bold">إجمالي: {dTotalReturns.toFixed(2)} EGP</p>
                </div>
              )}
              <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 space-y-1">
                <p><span className="text-muted-foreground">صافي الشيفت:</span> <span className="font-bold text-primary text-lg">{(dTotalSales - dTotalExpenses - dTotalReturns).toFixed(2)} EGP</span></p>
                <p className="text-xs"><span className="text-muted-foreground">المتوقع في الدرج (كاش):</span> <span className="font-bold">{dNetCash.toFixed(2)} EGP</span></p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ===== Delete Shift Confirmation ===== */}
      <AlertDialog open={!!deleteShift} onOpenChange={(open) => !open && setDeleteShift(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد حذف الشيفت</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف الشيفت <span className="font-bold text-primary">{deleteShift?.shift_number || ""}</span>؟
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleteShift && deleteShiftMutation.mutate(deleteShift.id)}>حذف</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ===== Delete Definition Confirmation ===== */}
      <AlertDialog open={!!deleteDef} onOpenChange={(open) => !open && setDeleteDef(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد حذف التعريف</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف تعريف الشيفت <span className="font-bold text-primary">{deleteDef?.shift_name || ""}</span>؟
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row-reverse gap-2">
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleteDef && deleteDefMutation.mutate(deleteDef.id)}>حذف</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ===== Add/Edit Definition Dialog ===== */}
      <Dialog open={showDefDialog} onOpenChange={(open) => !open && closeDefDialog()}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>{editingDef ? "تعديل تعريف الشيفت" : "إضافة تعريف شيفت جديد"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">اسم الشيفت *</label>
              <Input value={defName} onChange={(e) => setDefName(e.target.value)} placeholder="مثال: صباحي، مسائي..." className="glass-input" />
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">الكاشير المسؤول</label>
              <Select value={defCashierId} onValueChange={setDefCashierId}>
                <SelectTrigger className="glass-input"><SelectValue placeholder="اختر الكاشير" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">بدون تحديد</SelectItem>
                  {cashiers?.map((c: any) => (
                    <SelectItem key={c.id} value={c.id}>{c.full_name} {c.user_code ? `(${c.user_code})` : ""}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">باسورد الشيفت</label>
              <Input type="password" value={defPassword} onChange={(e) => setDefPassword(e.target.value)} placeholder="اختياري" className="glass-input" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDefDialog}>إلغاء</Button>
            <Button onClick={() => saveDefMutation.mutate()} disabled={saveDefMutation.isPending}>
              {editingDef ? "حفظ التعديلات" : "إضافة"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
