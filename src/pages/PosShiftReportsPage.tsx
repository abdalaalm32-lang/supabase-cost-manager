import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { format, startOfDay, endOfDay } from "date-fns";
import {
  CalendarIcon, Clock, Layers, Receipt, DollarSign, TrendingUp,
  RotateCcw, Wallet, CreditCard, Package, Smartphone, BarChart3, Banknote, MinusCircle, Scale, Store, Percent, ListChecks,
} from "lucide-react";
import { ExportButtons } from "@/components/ExportButtons";
import { PrintButton } from "@/components/PrintButton";
import type { ExportColumn } from "@/lib/exportUtils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { summarizeShiftReport } from "@/lib/shiftReport";
import { summarizeSalesByChannelAndPayment } from "@/lib/posChannelPayments";

export const PosShiftReportsPage: React.FC = () => {
  const { auth } = useAuth();
  const companyId = auth.profile?.company_id;

  const [date, setDate] = useState<Date>(new Date());
  const [branchId, setBranchId] = useState<string>("all");
  const [shiftMode, setShiftMode] = useState<string>("all-day"); // all-day | <shiftId>

  const dayStart = useMemo(() => startOfDay(date).toISOString(), [date]);
  const dayEnd = useMemo(() => endOfDay(date).toISOString(), [date]);

  // ── Branches
  const { data: branches } = useQuery({
    queryKey: ["branches-active", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("branches").select("id, name").eq("company_id", companyId!).eq("active", true);
      if (error) throw error;
      return data || [];
    },
    enabled: !!companyId,
  });

  // ── Shifts of selected day
  const { data: dayShifts } = useQuery({
    queryKey: ["shift-reports-shifts", companyId, branchId, dayStart, dayEnd],
    queryFn: async () => {
      let q = supabase.from("pos_shifts").select("*")
        .eq("company_id", companyId!)
        .gte("opened_at", dayStart)
        .lte("opened_at", dayEnd)
        .order("opened_at", { ascending: true });
      if (branchId !== "all") q = q.eq("branch_id", branchId);
      const { data, error } = await q;
      if (error) throw error;
      return data || [];
    },
    enabled: !!companyId,
  });

  const selectedShift = shiftMode !== "all-day" ? dayShifts?.find((s: any) => s.id === shiftMode) : null;

  const SALE_COLS = "id, total_amount, payment_method, status, shift_id, created_at, branch_id, channel_id, order_type, discount_amount, tax_amount, service_amount, delivery_fee";
  const RETURN_COLS = "id, total_amount, payment_method, shift_id, created_at, branch_id";

  // ── Raw rows for the chosen scope
  const { data: raw, isLoading } = useQuery({
    queryKey: ["shift-report-rows", companyId, branchId, dayStart, dayEnd, shiftMode, selectedShift?.id ?? null, selectedShift?.closed_at ?? null],
    queryFn: async () => {
      const salesBase = () => {
        let q = supabase.from("pos_sales").select(SALE_COLS).eq("company_id", companyId!).eq("status", "مكتمل");
        if (branchId !== "all") q = q.eq("branch_id", branchId);
        return q;
      };
      const returnsBase = () => {
        let q = supabase.from("pos_returns").select(RETURN_COLS).eq("company_id", companyId!);
        if (branchId !== "all") q = q.eq("branch_id", branchId);
        return q;
      };

      let sales: any[] = [];
      let returns: any[] = [];
      if (shiftMode === "all-day") {
        [sales, returns] = await Promise.all([
          fetchAllRows<any>((from, to) => salesBase().gte("created_at", dayStart).lte("created_at", dayEnd).order("id").range(from, to)),
          fetchAllRows<any>((from, to) => returnsBase().gte("created_at", dayStart).lte("created_at", dayEnd).order("id").range(from, to)),
        ]);
      } else {
        if (!selectedShift) return { sales: [], returns: [], itemsCount: 0 };
        const shiftStart = selectedShift.opened_at;
        const shiftEnd = selectedShift.closed_at || new Date().toISOString();
        const [bySales, fbSales, byRet, fbRet] = await Promise.all([
          fetchAllRows<any>((from, to) => salesBase().eq("shift_id", selectedShift.id).order("id").range(from, to)),
          fetchAllRows<any>((from, to) => salesBase().is("shift_id", null).gte("created_at", shiftStart).lte("created_at", shiftEnd).order("id").range(from, to)),
          fetchAllRows<any>((from, to) => returnsBase().eq("shift_id", selectedShift.id).order("id").range(from, to)),
          fetchAllRows<any>((from, to) => returnsBase().is("shift_id", null).gte("created_at", shiftStart).lte("created_at", shiftEnd).order("id").range(from, to)),
        ]);
        sales = [...bySales, ...fbSales];
        returns = [...byRet, ...fbRet];
      }
      const itemsCount = await countItems(sales.map((s: any) => s.id));
      return { sales, returns, itemsCount };
    },
    enabled: !!companyId,
  });

  // ── Shifts in scope + their expenses
  const scopeShifts = useMemo(
    () => (shiftMode === "all-day" ? (dayShifts || []) : selectedShift ? [selectedShift] : []),
    [shiftMode, dayShifts, selectedShift],
  );
  const scopeShiftIds = useMemo(() => scopeShifts.map((s: any) => s.id), [scopeShifts]);

  const { data: expenses = [] } = useQuery({
    queryKey: ["shift-report-expenses", companyId, scopeShiftIds],
    queryFn: async () => {
      if (!scopeShiftIds.length) return [];
      return fetchAllRows<any>((from, to) =>
        supabase.from("pos_shift_expenses").select("id, shift_id, description, amount, created_at")
          .eq("company_id", companyId!).in("shift_id", scopeShiftIds).order("created_at").order("id").range(from, to));
    },
    enabled: !!companyId,
  });

  const { data: channels = [] } = useQuery({
    queryKey: ["shift-report-channels", companyId],
    queryFn: async () => {
      const { data, error } = await supabase.from("pos_channels").select("id, name, sort_order").eq("company_id", companyId!);
      if (error) throw error;
      return data || [];
    },
    enabled: !!companyId,
  });

  const stats = useMemo(() => ({
    ...summarizeShiftReport({ sales: raw?.sales || [], returns: raw?.returns || [], expenses, shifts: scopeShifts as any[] }),
    itemsCount: raw?.itemsCount || 0,
  }), [raw, expenses, scopeShifts]);

  const channelRows = useMemo(() => summarizeSalesByChannelAndPayment(raw?.sales || [], channels as any[]), [raw, channels]);
  const shiftLabel = (id: string | null | undefined) => {
    const sh: any = scopeShifts.find((x: any) => x.id === id);
    return sh ? (sh.shift_name || sh.shift_number || `شيفت ${format(new Date(sh.opened_at), "HH:mm")}`) : "—";
  };
  const money = (v: number | null | undefined) => (v == null ? "—" : `${v.toFixed(2)} EGP`);

  // Reset shift when day/branch changes if the selected shift no longer exists
  React.useEffect(() => {
    if (shiftMode !== "all-day" && dayShifts && !dayShifts.find((s: any) => s.id === shiftMode)) {
      setShiftMode("all-day");
    }
  }, [dayShifts, shiftMode]);

  // ── Export data (rows for tabular exports)
  const branchName = branchId === "all" ? "كل الفروع" : (branches?.find((b: any) => b.id === branchId)?.name || "—");
  const scopeLabel = shiftMode === "all-day"
    ? "إجمالي اليوم"
    : selectedShift
      ? `${selectedShift.shift_name || "شيفت"} — ${format(new Date(selectedShift.opened_at), "HH:mm")}${selectedShift.closed_at ? " → " + format(new Date(selectedShift.closed_at), "HH:mm") : " (مفتوح)"}`
      : "—";

  const exportColumns: ExportColumn[] = [
    { key: "label", label: "البيان" },
    { key: "value", label: "القيمة" },
    { key: "details", label: "تفاصيل" },
  ];

  const exportRows = useMemo(() => {
    const s = stats;
    const section = (label: string) => ({ label: `■ ${label}`, value: "", details: "" });
    const row = (label: string, value: string, details = "") => ({ label, value, details });
    const rows = [
      section("ملخص المبيعات"),
      row("إجمالي المبيعات", money(s.totalSales), `${s.invoiceCount} فاتورة`),
      row("المرتجعات", money(s.returnsTotal)),
      row("صافي المبيعات", money(s.netSales)),
      row("المصروفات", money(s.expensesTotal), `${expenses.length} بند`),
      row("الصافي بعد المصروفات", money(s.netAfterExpenses)),
      row("عدد الأصناف المباعة", s.itemsCount.toFixed(0)),
      row("متوسط الفاتورة", money(s.avgInvoice)),
      section("المبيعات حسب طريقة الدفع"),
      row("كاش", money(s.cashSales)),
      row("فيزا", money(s.visaSales)),
      row("انستا باي", money(s.instapaySales)),
      row("فودافون كاش", money(s.vodafoneSales)),
      ...(Math.abs(s.otherSales) > 0.005 ? [row("طرق أخرى", money(s.otherSales))] : []),
      section("المرتجعات حسب طريقة الدفع"),
      row("كاش", money(s.returnsCash)),
      row("فيزا", money(s.returnsVisa)),
      row("انستا باي", money(s.returnsInstapay)),
      row("فودافون كاش", money(s.returnsVodafone)),
      ...(Math.abs(s.returnsOther) > 0.005 ? [row("طرق أخرى", money(s.returnsOther))] : []),
      section("تسوية الدرج النقدي"),
      row("رصيد أول الشيفت", money(s.openingCash)),
      row("(+) مبيعات كاش", money(s.cashSales)),
      row("(-) مرتجعات كاش", money(s.returnsCash)),
      row("(-) المصروفات", money(s.expensesTotal)),
      row("المتوقع في الدرج", money(s.expectedCash)),
      row("النقدية الفعلية", money(s.actualCash), s.actualCash == null ? "لم يُغلق الشيفت بعد" : ""),
      row("العجز / الزيادة", money(s.variance)),
      section("الخصومات والضريبة والخدمة"),
      row("الخصومات", money(s.discountTotal)),
      row("الضريبة", money(s.taxTotal)),
      row("الخدمة", money(s.serviceTotal)),
      row("رسوم التوصيل", money(s.deliveryTotal)),
      section("المبيعات حسب نوع الطلب"),
      ...s.orderTypes.map((o) => row(o.type, money(o.total), `${o.count} فاتورة`)),
      section("المبيعات حسب القناة وطريقة الدفع"),
      ...channelRows.flatMap((c) => [
        row(c.channelName, money(c.total), `${c.count} فاتورة`),
        ...c.methods.map((m) => row(`   ${c.channelName} — ${m.method}`, money(m.total), `${m.count} فاتورة`)),
      ]),
      section("المصروفات"),
      ...expenses.map((e: any) => row(e.description || "—", money(Number(e.amount) || 0), `${shiftLabel(e.shift_id)} — ${format(new Date(e.created_at), "HH:mm")}`)),
      section("الشيفتات"),
      ...scopeShifts.map((sh: any) => {
        const p = s.perShift.find((x) => x.id === sh.id);
        return row(
          `${shiftLabel(sh.id)} — ${sh.opened_by || "—"}`,
          money(p?.sales ?? 0),
          `${format(new Date(sh.opened_at), "HH:mm")}${sh.closed_at ? " → " + format(new Date(sh.closed_at), "HH:mm") : " (مفتوح)"} | مصروفات ${money(p?.expenses ?? 0)} | فرق ${money(p?.variance)}`,
        );
      }),
    ];
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats, channelRows, expenses, scopeShifts]);

  const filters = [
    { label: "التاريخ", value: format(date, "yyyy-MM-dd") },
    { label: "الفرع", value: branchName },
    { label: "النطاق", value: scopeLabel },
  ];
  const title = "تقرير الشيفت";
  const filename = `shift-report-${format(date, "yyyy-MM-dd")}`;

  // ── KPI cards config
  const kpis = [
    { icon: DollarSign, label: shiftMode === "all-day" ? "إجمالي اليوم" : "إجمالي الشيفت", value: stats.totalSales, tone: "primary", suffix: "EGP" },
    { icon: RotateCcw, label: "المرتجعات", value: stats.returnsTotal, tone: "destructive", suffix: "EGP" },
    { icon: TrendingUp, label: "صافي المبيعات", value: stats.netSales, tone: "emerald", suffix: "EGP" },
    { icon: MinusCircle, label: "المصروفات", value: stats.expensesTotal, tone: "destructive", suffix: "EGP" },
    { icon: Scale, label: "الصافي بعد المصروفات", value: stats.netAfterExpenses, tone: "emerald", suffix: "EGP" },
    { icon: Banknote, label: "المتوقع في الدرج", value: stats.expectedCash, tone: "blue", suffix: "EGP" },
    { icon: Receipt, label: "عدد الفواتير", value: stats.invoiceCount, tone: "accent", suffix: "" },
    { icon: Package, label: "عدد الأصناف", value: stats.itemsCount, tone: "violet", suffix: "" },
    { icon: BarChart3, label: "متوسط الفاتورة", value: stats.avgInvoice, tone: "secondary", suffix: "EGP" },
  ];

  const toneStyles: Record<string, { bg: string; text: string; ring: string }> = {
    primary: { bg: "bg-primary/10", text: "text-primary", ring: "ring-primary/20" },
    destructive: { bg: "bg-destructive/10", text: "text-destructive", ring: "ring-destructive/20" },
    emerald: { bg: "bg-emerald-500/10", text: "text-emerald-500", ring: "ring-emerald-500/20" },
    accent: { bg: "bg-accent/20", text: "text-accent-foreground", ring: "ring-accent/30" },
    violet: { bg: "bg-violet-500/10", text: "text-violet-400", ring: "ring-violet-500/20" },
    secondary: { bg: "bg-secondary/40", text: "text-secondary-foreground", ring: "ring-border/30" },
    blue: { bg: "bg-blue-500/10", text: "text-blue-400", ring: "ring-blue-500/20" },
  };

  return (
    <div className="p-4 md:p-6 space-y-4" dir="rtl">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl">
                <Clock className="h-5 w-5 text-primary" />
                تقارير الشيفتات
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1">
                تقرير شامل للشيفت أو اليوم — مبيعات، مرتجعات، مصروفات، تسوية الدرج، القنوات، وقائمة الشيفتات
              </p>
            </div>
            <div className="flex items-center gap-2">
              <PrintButton title={title} data={exportRows} columns={exportColumns} filters={filters} />
              <ExportButtons title={title} filename={filename} data={exportRows} columns={exportColumns} filters={filters} />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 h-9">
                  <CalendarIcon className="h-4 w-4" />
                  {format(date, "yyyy-MM-dd")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={date} onSelect={(d) => d && setDate(d)} initialFocus className={cn("p-3 pointer-events-auto")} />
              </PopoverContent>
            </Popover>

            <Select value={branchId} onValueChange={(v) => setBranchId(v)}>
              <SelectTrigger className="h-9 w-[180px]">
                <SelectValue placeholder="اختر الفرع" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الفروع</SelectItem>
                {(branches || []).map((b: any) => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={shiftMode} onValueChange={setShiftMode}>
              <SelectTrigger className="h-9 w-[240px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all-day">
                  <span className="flex items-center gap-1.5"><Layers className="h-3.5 w-3.5" /> إجمالي اليوم</span>
                </SelectItem>
                {(dayShifts || []).map((s: any) => (
                  <SelectItem key={s.id} value={s.id}>
                    {(s.shift_name || `شيفت ${format(new Date(s.opened_at), "HH:mm")}`)}
                    {" — "}
                    {format(new Date(s.opened_at), "HH:mm")}
                    {s.closed_at ? ` → ${format(new Date(s.closed_at), "HH:mm")}` : " (مفتوح)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="mr-auto flex items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className="font-normal">
                عدد الشيفتات: {dayShifts?.length || 0}
              </Badge>
              <Badge variant="outline" className="font-normal">{scopeLabel}</Badge>
            </div>
          </div>

          {/* KPI grid */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {kpis.map((k, i) => {
              const t = toneStyles[k.tone] || toneStyles.primary;
              const raw = Number(k.value || 0);
              const display = k.suffix ? raw.toFixed(2) : raw.toFixed(0);
              return (
                <div
                  key={i}
                  className={cn(
                    "flex items-center gap-3 p-4 rounded-xl bg-card border border-border/50 ring-1 shadow-sm hover:shadow-md transition-all",
                    t.ring
                  )}
                >
                  <span className={cn("flex items-center justify-center h-12 w-12 rounded-xl shrink-0", t.bg)}>
                    <k.icon className={cn("h-6 w-6", t.text)} />
                  </span>
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="text-xs text-muted-foreground">{k.label}</span>
                    <span className="text-xl font-bold text-foreground truncate">
                      {isLoading ? "…" : display}
                      {k.suffix && <span className="text-xs font-medium text-muted-foreground mr-1">{k.suffix}</span>}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Split summary: sales vs returns */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            <Card className="border-emerald-500/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                  تفصيل المبيعات حسب طريقة الدفع
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <PayRow label="كاش" value={stats?.cashSales || 0} icon={Wallet} color="text-emerald-500" />
                <PayRow label="فيزا" value={stats?.visaSales || 0} icon={CreditCard} color="text-blue-400" />
                <PayRow label="انستا باي" value={stats?.instapaySales || 0} icon={Smartphone} color="text-violet-400" />
                <PayRow label="فودافون كاش" value={stats?.vodafoneSales || 0} icon={Smartphone} color="text-destructive" />
                {Math.abs(stats.otherSales) > 0.005 && <PayRow label="طرق أخرى" value={stats.otherSales} icon={Wallet} color="text-muted-foreground" />}
                <div className="pt-2 mt-2 border-t border-border/50 flex items-center justify-between font-bold">
                  <span>الإجمالي</span>
                  <span>{(stats?.totalSales || 0).toFixed(2)} EGP</span>
                </div>
              </CardContent>
            </Card>
            <Card className="border-destructive/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-destructive" />
                  تفصيل المرتجعات حسب طريقة الدفع
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <PayRow label="كاش" value={stats?.returnsCash || 0} icon={Wallet} color="text-emerald-500" />
                <PayRow label="فيزا" value={stats?.returnsVisa || 0} icon={CreditCard} color="text-blue-400" />
                <PayRow label="انستا باي" value={stats?.returnsInstapay || 0} icon={Smartphone} color="text-violet-400" />
                <PayRow label="فودافون كاش" value={stats?.returnsVodafone || 0} icon={Smartphone} color="text-destructive" />
                {Math.abs(stats.returnsOther) > 0.005 && <PayRow label="طرق أخرى" value={stats.returnsOther} icon={Wallet} color="text-muted-foreground" />}
                <div className="pt-2 mt-2 border-t border-border/50 flex items-center justify-between font-bold">
                  <span>الإجمالي</span>
                  <span>{(stats?.returnsTotal || 0).toFixed(2)} EGP</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Drawer reconciliation + charges */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="border-blue-500/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Banknote className="h-4 w-4 text-blue-400" />
                  تسوية الدرج النقدي
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <PayRow label="رصيد أول الشيفت" value={stats.openingCash} icon={Wallet} color="text-muted-foreground" />
                <PayRow label="(+) مبيعات كاش" value={stats.cashSales} icon={TrendingUp} color="text-emerald-500" />
                <PayRow label="(-) مرتجعات كاش" value={stats.returnsCash} icon={RotateCcw} color="text-destructive" />
                <PayRow label="(-) المصروفات" value={stats.expensesTotal} icon={MinusCircle} color="text-destructive" />
                <div className="pt-2 mt-2 border-t border-border/50 space-y-1.5">
                  <div className="flex items-center justify-between font-bold">
                    <span>المتوقع في الدرج</span>
                    <span>{money(stats.expectedCash)}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">النقدية الفعلية</span>
                    <span className="font-semibold">{stats.actualCash == null ? "لم يُغلق بعد" : money(stats.actualCash)}</span>
                  </div>
                  <div className="flex items-center justify-between font-bold">
                    <span>العجز / الزيادة</span>
                    <span className={cn(stats.variance == null ? "text-muted-foreground" : stats.variance < 0 ? "text-destructive" : "text-emerald-500")}>
                      {money(stats.variance)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Percent className="h-4 w-4 text-primary" />
                  الخصومات والرسوم ونوع الطلب
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <PayRow label="الخصومات" value={stats.discountTotal} icon={Percent} color="text-destructive" />
                <PayRow label="الضريبة" value={stats.taxTotal} icon={Receipt} color="text-blue-400" />
                <PayRow label="الخدمة" value={stats.serviceTotal} icon={Receipt} color="text-violet-400" />
                <PayRow label="رسوم التوصيل" value={stats.deliveryTotal} icon={Package} color="text-muted-foreground" />
                <div className="pt-2 mt-2 border-t border-border/50 space-y-1">
                  {stats.orderTypes.length === 0 && <p className="text-xs text-muted-foreground text-center py-1">لا توجد مبيعات</p>}
                  {stats.orderTypes.map((o) => (
                    <div key={o.type} className="flex items-center justify-between py-1 px-2">
                      <span className="text-muted-foreground">{o.type} <span className="text-xs">({o.count} فاتورة)</span></span>
                      <span className="font-semibold">{money(o.total)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Channels x payment methods */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Store className="h-4 w-4 text-primary" />
                المبيعات حسب القناة وطريقة السداد
              </CardTitle>
            </CardHeader>
            <CardContent>
              {channelRows.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-3">لا توجد مبيعات</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {channelRows.map((c) => (
                    <div key={c.channelId ?? "none"} className="rounded-lg border border-border/50 p-3 text-sm">
                      <div className="flex items-center justify-between font-bold pb-2 mb-2 border-b border-border/50">
                        <span>{c.channelName} <span className="text-xs font-normal text-muted-foreground">({c.count} فاتورة)</span></span>
                        <span>{money(c.total)}</span>
                      </div>
                      {c.methods.map((m) => (
                        <div key={m.method} className="flex items-center justify-between py-0.5 text-muted-foreground">
                          <span>{m.method} <span className="text-xs">({m.count})</span></span>
                          <span className="font-medium text-foreground">{money(m.total)}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Expenses */}
          <Card className="border-destructive/20">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center justify-between gap-2">
                <span className="flex items-center gap-2"><MinusCircle className="h-4 w-4 text-destructive" /> مصروفات الشيفت</span>
                <span className="font-bold">{money(stats.expensesTotal)}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {expenses.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-3">لا توجد مصروفات مسجلة</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-right">البيان</TableHead>
                        <TableHead className="text-right">الشيفت</TableHead>
                        <TableHead className="text-right">الوقت</TableHead>
                        <TableHead className="text-right">المبلغ</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {expenses.map((e: any) => (
                        <TableRow key={e.id}>
                          <TableCell className="text-right">{e.description || "—"}</TableCell>
                          <TableCell className="text-right whitespace-nowrap">{shiftLabel(e.shift_id)}</TableCell>
                          <TableCell className="text-right whitespace-nowrap">{format(new Date(e.created_at), "HH:mm")}</TableCell>
                          <TableCell className="text-right font-semibold whitespace-nowrap">{money(Number(e.amount) || 0)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Shifts list */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-primary" />
                الشيفتات
              </CardTitle>
            </CardHeader>
            <CardContent>
              {scopeShifts.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-3">لا توجد شيفتات في هذا اليوم</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-right">الشيفت</TableHead>
                        <TableHead className="text-right">الكاشير</TableHead>
                        <TableHead className="text-right">الفتح</TableHead>
                        <TableHead className="text-right">الإغلاق</TableHead>
                        <TableHead className="text-right">رصيد أول</TableHead>
                        <TableHead className="text-right">المبيعات</TableHead>
                        <TableHead className="text-right">المصروفات</TableHead>
                        <TableHead className="text-right">المتوقع</TableHead>
                        <TableHead className="text-right">الفعلي</TableHead>
                        <TableHead className="text-right">الفرق</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {scopeShifts.map((sh: any) => {
                        const p = stats.perShift.find((x) => x.id === sh.id);
                        return (
                          <TableRow key={sh.id}>
                            <TableCell className="text-right whitespace-nowrap font-medium">{shiftLabel(sh.id)}</TableCell>
                            <TableCell className="text-right whitespace-nowrap">{sh.opened_by || "—"}</TableCell>
                            <TableCell className="text-right whitespace-nowrap">{format(new Date(sh.opened_at), "HH:mm")}</TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {sh.closed_at ? format(new Date(sh.closed_at), "HH:mm") : <Badge variant="outline" className="text-emerald-500 border-emerald-500/40">مفتوح</Badge>}
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">{money(p?.openingCash ?? 0)}</TableCell>
                            <TableCell className="text-right whitespace-nowrap font-semibold">{money(p?.sales ?? 0)}</TableCell>
                            <TableCell className="text-right whitespace-nowrap">{money(p?.expenses ?? 0)}</TableCell>
                            <TableCell className="text-right whitespace-nowrap">{money(p?.expectedCash)}</TableCell>
                            <TableCell className="text-right whitespace-nowrap">{money(p?.actualCash)}</TableCell>
                            <TableCell className={cn("text-right whitespace-nowrap font-semibold", p?.variance == null ? "" : p.variance < 0 ? "text-destructive" : "text-emerald-500")}>
                              {money(p?.variance)}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </CardContent>
      </Card>
    </div>
  );
};

const PayRow: React.FC<{ label: string; value: number; icon: React.ElementType; color: string }> = ({ label, value, icon: Icon, color }) => (
  <div className="flex items-center justify-between py-1.5 px-2 rounded-md hover:bg-muted/30 transition-colors">
    <span className="flex items-center gap-2 text-muted-foreground">
      <Icon className={cn("h-4 w-4", color)} />
      {label}
    </span>
    <span className="font-semibold">{value.toFixed(2)} EGP</span>
  </div>
);

async function countItems(saleIds: string[]): Promise<number> {
  let total = 0;
  for (let i = 0; i < saleIds.length; i += 200) {
    const chunk = saleIds.slice(i, i + 200);
    const rows = await fetchAllRows<any>((from, to) =>
      supabase.from("pos_sale_items").select("id, quantity").in("sale_id", chunk).order("id").range(from, to));
    total += rows.reduce((s: number, r: any) => s + Number(r.quantity || 0), 0);
  }
  return total;
}

export default PosShiftReportsPage;
