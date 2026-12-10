import React, { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePnlData, IndirectExpenseItem, CostingMethod } from "@/hooks/usePnlData";
import { useDepartmentVariances } from "@/hooks/useDepartmentVariances";
import { Card, CardContent } from "@/components/ui/card";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { format, startOfMonth, endOfMonth, subMonths, startOfYear, endOfYear, startOfQuarter, endOfQuarter } from "date-fns";
import { ar } from "date-fns/locale";
import {
  CalendarIcon, TrendingUp, TrendingDown, DollarSign, Percent, BarChart3,
  Plus, Trash2, Printer, FileSpreadsheet, FileText, Download, GitCompare, Building2,
} from "lucide-react";
import { exportToPDF, exportToExcel } from "@/lib/exportUtils";

const fmt = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const pct = (value: number, base: number) =>
  base > 0 ? ((value / base) * 100).toFixed(1) + "%" : "0.0%";

type Preset = "thisMonth" | "lastMonth" | "quarter" | "halfYear" | "year" | "custom";

const presetLabels: Record<Preset, string> = {
  thisMonth: "هذا الشهر",
  lastMonth: "الشهر الماضي",
  quarter: "ربع سنوي",
  halfYear: "نصف سنوي",
  year: "سنوي",
  custom: "مخصص",
};

function getPresetDates(preset: Preset): [Date, Date] {
  const now = new Date();
  switch (preset) {
    case "thisMonth": return [startOfMonth(now), endOfMonth(now)];
    case "lastMonth": {
      const prev = subMonths(now, 1);
      return [startOfMonth(prev), endOfMonth(prev)];
    }
    case "quarter": return [startOfQuarter(now), endOfQuarter(now)];
    case "halfYear": return [subMonths(startOfMonth(now), 5), endOfMonth(now)];
    case "year": return [startOfYear(now), endOfYear(now)];
    default: return [startOfMonth(now), endOfMonth(now)];
  }
}

// Child component: fetches P&L for a single compare branch and reports up
// Loads that branch's own persisted overrides (manual expenses, deletions, edits)
// so the comparison column reflects exactly what the user saved on that branch.
const CompareBranchLoader: React.FC<{
  branchId: string;
  dateFrom: string;
  dateTo: string;
  companyId: string | undefined;
  costingMethod: CostingMethod;
  onData: (branchId: string, data: ReturnType<typeof usePnlData>) => void;
}> = ({ branchId, dateFrom, dateTo, companyId, costingMethod, onData }) => {
  const overrides = React.useMemo(() => {
    try {
      const key = `pnl-overrides-${companyId || "none"}-${branchId || "all"}`;
      const raw = typeof window !== "undefined" ? localStorage.getItem(key) : null;
      const parsed = raw ? JSON.parse(raw) : null;
      return {
        manualExpenses: (parsed?.manualExpenses || []) as IndirectExpenseItem[],
        deletedAutoExpenses: new Set<string>(parsed?.deletedAutoExpenses || []),
        autoExpenseOverrides: (parsed?.autoExpenseOverrides || {}) as Record<string, number>,
        lockedAutoExpenses: (parsed?.lockedAutoExpenses || null) as IndirectExpenseItem[] | null,
      };
    } catch {
      return { manualExpenses: [], deletedAutoExpenses: new Set<string>(), autoExpenseOverrides: {}, lockedAutoExpenses: null };
    }
  }, [companyId, branchId, dateFrom, dateTo]);
  const data = usePnlData(
    dateFrom,
    dateTo,
    branchId,
    overrides.manualExpenses,
    overrides.deletedAutoExpenses,
    overrides.autoExpenseOverrides,
    overrides.lockedAutoExpenses,
    costingMethod,
  );

  React.useEffect(() => {
    onData(branchId, data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    branchId,
    data.netSales,
    data.totalCogs,
    data.netProfit,
    data.grossProfit,
    data.totalIndirectExpenses,
    data.wasteCost,
    data.isLoading,
    data.indirectExpenses.length,
  ]);
  return null;
};

// Child component: fetches department variances for a compare branch
const CompareVariancesLoader: React.FC<{
  branchId: string;
  dateFrom: string;
  dateTo: string;
  onData: (branchId: string, data: ReturnType<typeof useDepartmentVariances>) => void;
}> = ({ branchId, dateFrom, dateTo, onData }) => {
  const data = useDepartmentVariances(dateFrom, dateTo, branchId);
  React.useEffect(() => {
    onData(branchId, data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId, data.totalDeficit, data.isLoading, data.variances.length]);
  return null;
};


const BranchPnlView: React.FC = () => {
  const { auth } = useAuth();
  const companyId = auth.profile?.company_id;

  // Filters
  const [preset, setPreset] = useState<Preset>("thisMonth");
  const [customFrom, setCustomFrom] = useState<Date>(startOfMonth(new Date()));
  const [customTo, setCustomTo] = useState<Date>(endOfMonth(new Date()));
  const [branchId, setBranchId] = useState("all");
  // Multiple compare branches (replaces single compareBranchId)
  const [compareBranchIds, setCompareBranchIds] = useState<string[]>([]);
  const [showComparison, setShowComparison] = useState(false);
  // Comparison mode: branch vs branch  OR period vs period (same branch)
  const [compareMode, setCompareMode] = useState<"branch" | "period">("branch");
  // Period comparison (when compareMode === "period")
  const [comparePreset, setComparePreset] = useState<Preset>("lastMonth");
  const [compareCustomFrom, setCompareCustomFrom] = useState<Date>(startOfMonth(subMonths(new Date(), 1)));
  const [compareCustomTo, setCompareCustomTo] = useState<Date>(endOfMonth(subMonths(new Date(), 1)));
  // Inventory costing method: perpetual (default, uses recipes & WAC) or periodic (Opening + Purchases - Closing)
  const [costingMethod, setCostingMethod] = useState<CostingMethod>(() => {
    try {
      const v = typeof window !== "undefined" ? localStorage.getItem("pnl-costing-method") : null;
      return v === "periodic" ? "periodic" : "perpetual";
    } catch { return "perpetual"; }
  });
  React.useEffect(() => {
    try { localStorage.setItem("pnl-costing-method", costingMethod); } catch {}
  }, [costingMethod]);


  // Persistence key (per company + per branch so each branch keeps its own edits)
  const storageKey = `pnl-overrides-${companyId || "none"}-${branchId || "all"}`;
  const loadFromStorage = (key: string) => {
    try {
      const raw = typeof window !== "undefined" ? localStorage.getItem(key) : null;
      if (!raw) return null;
      return JSON.parse(raw);
    } catch { return null; }
  };
  const initial = loadFromStorage(storageKey);

  // Manual expenses
  const [manualExpenses, setManualExpenses] = useState<IndirectExpenseItem[]>(initial?.manualExpenses || []);
  const [manualExpensesCompare, setManualExpensesCompare] = useState<IndirectExpenseItem[]>([]);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [newExpName, setNewExpName] = useState("");
  const [newExpAmount, setNewExpAmount] = useState("");
  const [addingForCompare, setAddingForCompare] = useState(false);

  // Overrides for auto expenses (from costing period): deleted names & amount edits
  const [deletedAutoExpenses, setDeletedAutoExpenses] = useState<Set<string>>(
    new Set<string>(initial?.deletedAutoExpenses || [])
  );
  const [autoExpenseOverrides, setAutoExpenseOverrides] = useState<Record<string, number>>(
    initial?.autoExpenseOverrides || {}
  );
  const [lockedAutoExpenses, setLockedAutoExpenses] = useState<IndirectExpenseItem[] | null>(
    initial?.lockedAutoExpenses || null
  );
  const [editingExpense, setEditingExpense] = useState<{ name: string; amount: number } | null>(null);

  // When branch changes, reload that branch's saved overrides (each branch isolated)
  const lastLoadedKeyRef = React.useRef(storageKey);
  const [loadedStorageKey, setLoadedStorageKey] = useState(storageKey);
  React.useEffect(() => {
    if (lastLoadedKeyRef.current === storageKey) return;
    lastLoadedKeyRef.current = storageKey;
    const data = loadFromStorage(storageKey);
    setManualExpenses(data?.manualExpenses || []);
    setDeletedAutoExpenses(new Set<string>(data?.deletedAutoExpenses || []));
    setAutoExpenseOverrides(data?.autoExpenseOverrides || {});
    setLockedAutoExpenses(data?.lockedAutoExpenses ?? null);
    setLoadedStorageKey(storageKey);
  }, [storageKey]);

  // Persist edits across navigation (per branch)
  React.useEffect(() => {
    if (!companyId || loadedStorageKey !== storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        manualExpenses,
        deletedAutoExpenses: Array.from(deletedAutoExpenses),
        autoExpenseOverrides,
        lockedAutoExpenses,
      }));
    } catch {}
  }, [companyId, storageKey, loadedStorageKey, manualExpenses, deletedAutoExpenses, autoExpenseOverrides, lockedAutoExpenses]);

  // Dates
  const [dateFrom, dateTo] = useMemo(() => {
    if (preset === "custom") return [customFrom, customTo];
    return getPresetDates(preset);
  }, [preset, customFrom, customTo]);

  const [compareDateFrom, compareDateTo] = useMemo(() => {
    if (comparePreset === "custom") return [compareCustomFrom, compareCustomTo];
    return getPresetDates(comparePreset);
  }, [comparePreset, compareCustomFrom, compareCustomTo]);

  const dateFromStr = format(dateFrom, "yyyy-MM-dd");
  const dateToStr = format(dateTo, "yyyy-MM-dd");
  const compareDateFromStr = format(compareDateFrom, "yyyy-MM-dd");
  const compareDateToStr = format(compareDateTo, "yyyy-MM-dd");

  // Branches
  const { data: branches } = useQuery({
    queryKey: ["pnl-branches", companyId],
    queryFn: async () => {
      const { data } = await supabase
        .from("branches")
        .select("id, name")
        .eq("company_id", companyId!)
        .eq("active", true);
      return data || [];
    },
    enabled: !!companyId,
  });

  // P&L data (main)
  const pnl = usePnlData(dateFromStr, dateToStr, branchId, manualExpenses, deletedAutoExpenses, autoExpenseOverrides, lockedAutoExpenses, costingMethod);

  // Department variances (deficit/surplus) — appear between Gross Profit and Operating Expenses
  // Only relevant for perpetual costing; periodic costing already incorporates inventory differences
  // through the (Opening + Purchases - Closing) formula, so showing them again would double-count.
  const rawDeptVariances = useDepartmentVariances(dateFromStr, dateToStr, branchId);
  const deptVariances = costingMethod === "periodic"
    ? { variances: [], totalDeficit: 0, isLoading: rawDeptVariances.isLoading }
    : rawDeptVariances;
  // Adjusted net profit after variances
  const adjustedNetProfit = pnl.grossProfit - deptVariances.totalDeficit - pnl.totalIndirectExpenses - pnl.wasteCost;
  const adjustedNetProfitPct = pnl.netSales > 0 ? (adjustedNetProfit / pnl.netSales) * 100 : 0;

  React.useEffect(() => {
    if (lockedAutoExpenses || pnl.isLoading) return;
    const initialAutoExpenses = pnl.indirectExpenses
      .filter((expense) => !expense.isManual)
      .map((expense) => ({ name: expense.name, amount: expense.amount }));
    if (initialAutoExpenses.length > 0) {
      setLockedAutoExpenses(initialAutoExpenses);
    }
  }, [lockedAutoExpenses, pnl.isLoading, pnl.indirectExpenses]);

  // Comparison: period mode uses single hook call (same branch, different period)
  const pnlComparePeriod = usePnlData(
    compareMode === "period" ? compareDateFromStr : dateFromStr,
    compareMode === "period" ? compareDateToStr : dateToStr,
    compareMode === "period" ? branchId : "___none___",
    manualExpensesCompare,
    new Set<string>(),
    {},
    null,
    costingMethod,
  );


  // Branch mode: results collected from child loaders, keyed by branchId
  const [branchCompareData, setBranchCompareData] = useState<Record<string, ReturnType<typeof usePnlData>>>({});
  const handleBranchCompareData = React.useCallback(
    (id: string, data: ReturnType<typeof usePnlData>) => {
      setBranchCompareData((prev) => ({ ...prev, [id]: data }));
    },
    []
  );

  // Department variances for compare period (period mode) — empty for periodic costing
  const rawPnlComparePeriodVariances = useDepartmentVariances(
    compareMode === "period" ? compareDateFromStr : dateFromStr,
    compareMode === "period" ? compareDateToStr : dateToStr,
    compareMode === "period" ? branchId : "___none___",
  );
  const pnlComparePeriodVariances = costingMethod === "periodic"
    ? { variances: [], totalDeficit: 0, isLoading: rawPnlComparePeriodVariances.isLoading }
    : rawPnlComparePeriodVariances;

  // Department variances per compare branch (branch mode)
  const [branchCompareVariances, setBranchCompareVariances] = useState<Record<string, ReturnType<typeof useDepartmentVariances>>>({});
  const handleBranchCompareVariances = React.useCallback(
    (id: string, data: ReturnType<typeof useDepartmentVariances>) => {
      setBranchCompareVariances((prev) => ({ ...prev, [id]: data }));
    },
    []
  );

  // Should comparison columns render?
  const comparisonActive =
    showComparison &&
    (compareMode === "period" || (compareMode === "branch" && compareBranchIds.length > 0));

  const addManualExpense = () => {

    if (!newExpName.trim() || !Number(newExpAmount)) return;
    const entry: IndirectExpenseItem = {
      name: newExpName.trim(),
      amount: Number(newExpAmount),
      isManual: true,
    };
    if (addingForCompare) {
      setManualExpensesCompare((prev) => [...prev, entry]);
    } else {
      setManualExpenses((prev) => [...prev, entry]);
    }
    setNewExpName("");
    setNewExpAmount("");
    setShowAddExpense(false);
  };

  const removeManualExpense = (index: number, isCompare = false) => {
    if (isCompare) {
      setManualExpensesCompare((prev) => prev.filter((_, i) => i !== index));
    } else {
      setManualExpenses((prev) => prev.filter((_, i) => i !== index));
    }
  };

  // Build P&L rows
  const buildRows = (
    d: typeof pnl,
    variances: { name: string; amount: number }[] = [],
    totalDeficit = 0,
    expenseNames: string[] | null = null,
    wasteRowEnabled = true,
  ) => {
    const rows: { label: string; amount: number; pctVal: string; type: "item" | "subtotal" | "total" | "header" | "separator"; indent?: boolean; expenseName?: string; isAutoExpense?: boolean }[] = [];
    rows.push({ label: "إجمالي المبيعات", amount: d.grossSales, pctVal: pct(d.grossSales, d.netSales), type: "item" });
    rows.push({ label: "(-) ضريبة المبيعات", amount: d.taxAmount, pctVal: pct(d.taxAmount, d.netSales), type: "item", indent: true });
    rows.push({ label: "(-) خصم المبيعات", amount: d.discountAmount, pctVal: pct(d.discountAmount, d.netSales), type: "item", indent: true });
    rows.push({ label: "صافي المبيعات", amount: d.netSales, pctVal: "100%", type: "subtotal" });
    rows.push({ label: "تكلفة البضاعة المباعة", amount: 0, pctVal: "", type: "header" });
    if (d.costingMethod === "periodic" && d.periodicBreakdown) {
      const pb = d.periodicBreakdown;
      rows.push({ label: "جرد أول المدة" + (pb.openingDate ? ` (${pb.openingDate})` : ""), amount: pb.openingStock, pctVal: pct(pb.openingStock, d.netSales), type: "item", indent: true });
      rows.push({ label: "(+) المشتريات خلال الفترة", amount: pb.purchases, pctVal: pct(pb.purchases, d.netSales), type: "item", indent: true });
      if (pb.transfersIn) rows.push({ label: "(+) تحويلات واردة للفرع خلال الفترة", amount: pb.transfersIn, pctVal: pct(pb.transfersIn, d.netSales), type: "item", indent: true });
      if (pb.transfersOut) rows.push({ label: "(-) تحويلات صادرة من الفرع خلال الفترة", amount: pb.transfersOut, pctVal: pct(pb.transfersOut, d.netSales), type: "item", indent: true });
      rows.push({ label: "(-) جرد آخر المدة" + (pb.closingDate ? ` (${pb.closingDate})` : ""), amount: pb.closingStock, pctVal: pct(pb.closingStock, d.netSales), type: "item", indent: true });
    } else {
      d.cogsByCategory.forEach((c) => {
        rows.push({ label: c.category, amount: c.amount, pctVal: pct(c.amount, d.netSales), type: "item", indent: true });
      });
    }
    rows.push({ label: "إجمالي تكلفة البضاعة المباعة", amount: d.totalCogs, pctVal: pct(d.totalCogs, d.netSales), type: "subtotal" });

    rows.push({ label: "", amount: 0, pctVal: "", type: "separator" });
    rows.push({ label: "إجمالي الربح", amount: d.grossProfit, pctVal: pct(d.grossProfit, d.netSales), type: "total" });

    // Variances section (between Gross Profit and Operating Expenses)
    if (variances.length > 0) {
      rows.push({ label: "", amount: 0, pctVal: "", type: "separator" });
      rows.push({ label: "فروقات وتسويات التكلفة", amount: 0, pctVal: "", type: "header" });
      variances.forEach((v) => {
        rows.push({ label: v.name, amount: v.amount, pctVal: pct(Math.abs(v.amount), d.netSales), type: "item", indent: true });
      });
      rows.push({ label: "إجمالي فروقات التكلفة", amount: totalDeficit, pctVal: pct(Math.abs(totalDeficit), d.netSales), type: "subtotal" });
      rows.push({ label: "", amount: 0, pctVal: "", type: "separator" });
      const adjustedGP = d.grossProfit - totalDeficit;
      rows.push({ label: "إجمالي الربح بعد التسويات", amount: adjustedGP, pctVal: pct(adjustedGP, d.netSales), type: "total" });
    }

    rows.push({ label: "", amount: 0, pctVal: "", type: "separator" });
    rows.push({ label: "المصاريف التشغيلية", amount: 0, pctVal: "", type: "header" });
    // Use aligned union list across columns when provided, otherwise this column's own expenses
    const expMap = new Map<string, { amount: number; isManual: boolean }>();
    d.indirectExpenses.forEach((e) => expMap.set(e.name, { amount: e.amount, isManual: !!e.isManual }));
    const namesToRender = expenseNames ?? d.indirectExpenses.map((e) => e.name);
    namesToRender.forEach((name) => {
      const entry = expMap.get(name);
      const amount = entry?.amount ?? 0;
      const isManual = entry?.isManual ?? true;
      rows.push({ label: name + (isManual ? " ⚡" : ""), amount, pctVal: pct(amount, d.netSales), type: "item", indent: true, expenseName: name, isAutoExpense: !isManual });
    });
    rows.push({ label: "إجمالي المصاريف التشغيلية", amount: d.totalIndirectExpenses, pctVal: pct(d.totalIndirectExpenses, d.netSales), type: "subtotal" });
    if (wasteRowEnabled) {
      rows.push({ label: "", amount: 0, pctVal: "", type: "separator" });
      rows.push({ label: "الهالك والفاقد", amount: d.wasteCost, pctVal: pct(d.wasteCost, d.netSales), type: "item" });
    }
    rows.push({ label: "", amount: 0, pctVal: "", type: "separator" });
    const finalNet = d.grossProfit - totalDeficit - d.totalIndirectExpenses - d.wasteCost;
    rows.push({
      label: finalNet >= 0 ? "صافي الربح التشغيلي" : "صافي خسارة تشغيلية",
      amount: finalNet,
      pctVal: pct(finalNet, d.netSales),
      type: "total",
    });
    return rows;
  };

  const getBranchName = (id: string) =>
    id === "all" ? "جميع الفروع" : branches?.find((b) => b.id === id)?.name || "";

  // Collect variances per column (main + compares) and union of department names for alignment
  // Periodic costing: hide variances entirely (already captured in COGS formula).
  const varianceColumnsData = useMemo(() => {
    const list: { key: string; variances: { departmentName: string; varianceValue: number }[]; totalDeficit: number }[] = [];
    if (costingMethod === "periodic") return list;
    list.push({ key: "__main__", variances: deptVariances.variances, totalDeficit: deptVariances.totalDeficit });
    if (comparisonActive) {
      if (compareMode === "period") {
        list.push({ key: "period", variances: pnlComparePeriodVariances.variances, totalDeficit: pnlComparePeriodVariances.totalDeficit });
      } else {
        compareBranchIds.forEach((id) => {
          const v = branchCompareVariances[id];
          if (v) list.push({ key: id, variances: v.variances, totalDeficit: v.totalDeficit });
        });
      }
    }
    return list;
  }, [costingMethod, deptVariances, comparisonActive, compareMode, pnlComparePeriodVariances, compareBranchIds, branchCompareVariances]);

  const unionDeptNames = useMemo(() => {
    const seen = new Set<string>();
    const names: string[] = [];
    varianceColumnsData.forEach((col) => {
      col.variances.forEach((v) => {
        if (!seen.has(v.departmentName)) {
          seen.add(v.departmentName);
          names.push(v.departmentName);
        }
      });
    });
    return names;
  }, [varianceColumnsData]);

  const buildAlignedVarianceRows = (variances: { departmentName: string; varianceValue: number }[]) => {
    if (unionDeptNames.length === 0) return [];
    const map = new Map(variances.map((v) => [v.departmentName, v.varianceValue]));
    return unionDeptNames.map((name) => {
      const val = map.get(name) ?? 0;
      return { name: `تسوية مخزون - ${name}`, amount: -val };
    });
  };

  // Union of expense names across main + compare columns (for aligned rendering)
  const unionExpenseNames = useMemo(() => {
    const seen = new Set<string>();
    const names: string[] = [];
    const add = (list: { name: string }[]) => list.forEach((e) => { if (!seen.has(e.name)) { seen.add(e.name); names.push(e.name); } });
    add(pnl.indirectExpenses);
    if (comparisonActive) {
      if (compareMode === "period") {
        add(pnlComparePeriod.indirectExpenses);
      } else {
        compareBranchIds.forEach((id) => {
          const data = branchCompareData[id];
          if (data) add(data.indirectExpenses);
        });
      }
    }
    return names;
  }, [pnl.indirectExpenses, comparisonActive, compareMode, pnlComparePeriod.indirectExpenses, compareBranchIds, branchCompareData]);

  // Should we render the waste row? Show if any column has waste > 0 (keeps rows aligned)
  const wasteRowEnabled = useMemo(() => {
    if (pnl.wasteCost > 0) return true;
    if (!comparisonActive) return false;
    if (compareMode === "period") return pnlComparePeriod.wasteCost > 0;
    return compareBranchIds.some((id) => (branchCompareData[id]?.wasteCost ?? 0) > 0);
  }, [pnl.wasteCost, comparisonActive, compareMode, pnlComparePeriod.wasteCost, compareBranchIds, branchCompareData]);

  const mainVarianceRows = buildAlignedVarianceRows(deptVariances.variances);
  const rows = buildRows(pnl, mainVarianceRows, deptVariances.totalDeficit, unionExpenseNames, wasteRowEnabled);

  // Build the unified list of comparison columns (1 entry for period mode, N for branch mode)
  const compareColumns = useMemo(() => {
    if (!comparisonActive) return [] as { key: string; label: string; data: typeof pnl; rows: ReturnType<typeof buildRows> }[];
    if (compareMode === "period") {
      const vRows = buildAlignedVarianceRows(pnlComparePeriodVariances.variances);
      return [{
        key: "period",
        label: `${format(compareDateFrom, "yyyy/MM/dd")} - ${format(compareDateTo, "yyyy/MM/dd")}`,
        data: pnlComparePeriod,
        rows: buildRows(pnlComparePeriod, vRows, pnlComparePeriodVariances.totalDeficit, unionExpenseNames, wasteRowEnabled),
      }];
    }
    return compareBranchIds
      .map((id) => {
        const data = branchCompareData[id];
        if (!data) return null;
        const v = costingMethod === "periodic" ? null : branchCompareVariances[id];
        const vRows = buildAlignedVarianceRows(v?.variances || []);
        return { key: id, label: getBranchName(id), data, rows: buildRows(data, vRows, v?.totalDeficit || 0, unionExpenseNames, wasteRowEnabled) };
      })
      .filter(Boolean) as { key: string; label: string; data: typeof pnl; rows: ReturnType<typeof buildRows> }[];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comparisonActive, compareMode, compareDateFrom, compareDateTo, pnlComparePeriod, pnlComparePeriodVariances, compareBranchIds, branchCompareData, branchCompareVariances, branches, unionDeptNames, unionExpenseNames, wasteRowEnabled]);


  const mainLabel = compareMode === "period"
    ? `${format(dateFrom, "yyyy/MM/dd")} - ${format(dateTo, "yyyy/MM/dd")}`
    : getBranchName(branchId);

  // Export
  const handlePrint = () => {
    const dateStr = new Date().toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" });
    const logoSrc = `${window.location.origin}/logo.png`;
    const periodStr = `${format(dateFrom, "yyyy/MM/dd")} — ${format(dateTo, "yyyy/MM/dd")}`;
    const branchName = branchId !== "all" && branches ? getBranchName(branchId) : "جميع الفروع";

    let tableRows = "";
    rows.forEach((row) => {
      if (row.type === "separator") {
        tableRows += `<tr><td colspan="3" style="height:4px;background:#eee;"></td></tr>`;
        return;
      }
      const isTotal = row.type === "total";
      const isSubtotal = row.type === "subtotal";
      const isHeader = row.type === "header";
      const bg = isTotal ? "background:#f0f9ff;" : isSubtotal ? "background:#f5f5f5;" : isHeader ? "background:#fafafa;" : "";
      const fw = isTotal || isSubtotal || isHeader ? "font-weight:bold;" : "";
      const pl = row.indent ? "padding-right:30px;" : "";
      const color = isTotal && row.amount < 0 ? "color:red;" : isHeader ? "color:#2563eb;" : "";

      tableRows += `<tr style="${bg}">
        <td style="border:1px solid #ddd;padding:6px 10px;text-align:right;${fw}${pl}${color}font-size:11px;">${row.label}</td>
        <td style="border:1px solid #ddd;padding:6px 10px;text-align:left;${fw}${color}font-size:11px;font-variant-numeric:tabular-nums;">${isHeader ? "" : fmt(row.amount)}</td>
        <td style="border:1px solid #ddd;padding:6px 10px;text-align:left;font-size:10px;color:#666;">${row.pctVal}</td>
      </tr>`;
    });

    // COGS breakdown table
    let cogsBreakdownHTML = "";
    if (pnl.cogsByCategory.length > 0) {
      let cogsRows = "";
      pnl.cogsByCategory.forEach((c) => {
        const costPct = c.salesAmount > 0 ? (c.amount / c.salesAmount) * 100 : 0;
        cogsRows += `<tr>
          <td style="border:1px solid #ddd;padding:6px 10px;text-align:right;font-size:11px;">${c.category}</td>
          <td style="border:1px solid #ddd;padding:6px 10px;text-align:left;font-size:11px;font-variant-numeric:tabular-nums;">${fmt(c.salesAmount)}</td>
          <td style="border:1px solid #ddd;padding:6px 10px;text-align:left;font-size:11px;font-variant-numeric:tabular-nums;">${fmt(c.amount)}</td>
          <td style="border:1px solid #ddd;padding:6px 10px;text-align:left;font-size:11px;">${costPct.toFixed(1)}%</td>
        </tr>`;
      });
      cogsBreakdownHTML = `
        <h2 style="font-size:14px;font-weight:bold;margin:20px 0 8px;border-bottom:1px solid #000;padding-bottom:4px;">تفصيل تكلفة البضاعة المباعة حسب المجموعة</h2>
        <table>
          <thead><tr style="background:#f0f0f0;">
            <th style="border:1px solid #ddd;padding:6px 10px;text-align:right;font-size:11px;">المجموعة</th>
            <th style="border:1px solid #ddd;padding:6px 10px;text-align:left;font-size:11px;">المبيعات (ج.م)</th>
            <th style="border:1px solid #ddd;padding:6px 10px;text-align:left;font-size:11px;">التكلفة (ج.م)</th>
            <th style="border:1px solid #ddd;padding:6px 10px;text-align:left;font-size:11px;">Food Cost %</th>
          </tr></thead>
          <tbody>${cogsRows}</tbody>
        </table>`;
    }

    const printHTML = `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <title>قائمة الأرباح والخسائر</title>
  <style>
    @font-face { font-family:'CairoLocal'; src:url('${window.location.origin}/fonts/Cairo-Regular.ttf') format('truetype'); }
    @font-face { font-family:'AmiriLocal'; src:url('${window.location.origin}/fonts/Amiri-Regular.ttf') format('truetype'); }
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family:'CairoLocal','AmiriLocal',sans-serif; direction:rtl; padding:20px; color:#000; background:#fff; }
    @media print { @page { size:auto; margin:10mm; } body { padding:0; } }
    .header { text-align:center; margin-bottom:15px; border-bottom:1px solid #000; padding-bottom:10px; display:flex; align-items:center; justify-content:center; gap:10px; }
    .logo { width:190px; height:56px; object-fit:contain; }
    .header h1 { font-size:18px; font-weight:bold; margin-bottom:2px; }
    .header p { font-size:11px; }
    table { width:100%; border-collapse:collapse; }
    .kpi-row { display:flex; justify-content:space-around; margin-bottom:15px; gap:10px; }
    .kpi-box { border:1px solid #ddd; border-radius:8px; padding:10px 15px; text-align:center; flex:1; }
    .kpi-box .title { font-size:10px; color:#666; margin-bottom:4px; }
    .kpi-box .value { font-size:16px; font-weight:bold; }
    .footer { text-align:center; margin-top:15px; font-size:9px; border-top:1px solid #000; padding-top:8px; }
  </style>
</head>
<body>
  <div class="header">
    <img src="${logoSrc}" alt="Logo" class="logo" />
    <div>
      <h1>قائمة الأرباح والخسائر</h1>
      <p style="font-size:13px;font-weight:bold;color:#000;margin-top:4px;">الفرع: ${branchName}</p>
      <p>${periodStr} • ${dateStr}</p>
    </div>
  </div>
  <div class="kpi-row">
    <div class="kpi-box"><div class="title">صافي المبيعات</div><div class="value">${fmt(pnl.netSales)}</div></div>
    <div class="kpi-box"><div class="title">إجمالي الربح</div><div class="value">${fmt(pnl.grossProfit)} (${pnl.grossProfitPct.toFixed(1)}%)</div></div>
    <div class="kpi-box"><div class="title">${adjustedNetProfit >= 0 ? "صافي الربح التشغيلي" : "صافي خسارة تشغيلية"}</div><div class="value">${fmt(adjustedNetProfit)} (${adjustedNetProfitPct.toFixed(1)}%)</div></div>
    <div class="kpi-box"><div class="title">تكلفة البضاعة</div><div class="value">${fmt(pnl.totalCogs)}</div></div>
  </div>
  <table>
    <thead><tr style="background:#f0f0f0;">
      <th style="border:1px solid #ddd;padding:6px 10px;text-align:right;font-size:11px;">البند</th>
      <th style="border:1px solid #ddd;padding:6px 10px;text-align:left;font-size:11px;">المبلغ (ج.م)</th>
      <th style="border:1px solid #ddd;padding:6px 10px;text-align:left;font-size:11px;">النسبة</th>
    </tr></thead>
    <tbody>${tableRows}</tbody>
  </table>
  ${cogsBreakdownHTML}
  <div class="footer">Powered by Mohamed Abdel Aal</div>
  <script>
    (async function(){try{if(document.fonts&&document.fonts.ready)await document.fonts.ready;}catch(e){}window.print();window.onafterprint=function(){window.close();};})();
  </script>
</body>
</html>`;
    const w = window.open("", "_blank");
    if (w) { w.document.write(printHTML); w.document.close(); }
  };

  const buildCogsBreakdownRows = () => {
    if (!pnl.cogsByCategory.length) return [];
    const out: any[] = [];
    out.push({
      label: "── تفصيل تكلفة البضاعة المباعة حسب المجموعة ──",
      amount: "",
      pct: "",
      __rowType: "group-total",
    });
    out.push({ label: "المجموعة", amount: "المبيعات / التكلفة (ج.م)", pct: "Food Cost %" });
    pnl.cogsByCategory.forEach((c) => {
      const costPct = c.salesAmount > 0 ? (c.amount / c.salesAmount) * 100 : 0;
      out.push({
        label: c.category,
        amount: `${fmt(c.salesAmount)} / ${fmt(c.amount)}`,
        pct: costPct.toFixed(1) + "%",
      });
    });
    return out;
  };

  const handleExportPDF = () => {
    const exportData = rows
      .filter((r) => r.type !== "separator")
      .map((r) => ({
        label: r.type === "header" ? r.label : (r.indent ? "    " + r.label : r.label),
        amount: r.type === "header" ? "" : fmt(r.amount),
        pct: r.pctVal,
        __rowType: r.type === "total" ? "grand-total" : r.type === "subtotal" ? "group-total" : undefined,
      }))
      .concat(buildCogsBreakdownRows());
    exportToPDF({
      title: `قائمة الأرباح والخسائر - ${format(dateFrom, "yyyy/MM/dd")} إلى ${format(dateTo, "yyyy/MM/dd")}`,
      filename: `PnL_${dateFromStr}_${dateToStr}`,
      columns: [
        { key: "label", label: "البند" },
        { key: "amount", label: "المبلغ (ج.م)" },
        { key: "pct", label: "النسبة" },
      ],
      data: exportData,
    });
  };

  const handleExportExcel = () => {
    const exportData = rows
      .filter((r) => r.type !== "separator")
      .map((r) => ({
        label: r.type === "header" ? r.label : (r.indent ? "    " + r.label : r.label),
        amount: r.type === "header" ? "" : fmt(r.amount),
        pct: r.pctVal,
        __rowType: r.type === "total" ? "grand-total" : r.type === "subtotal" ? "group-total" : undefined,
      }))
      .concat(buildCogsBreakdownRows());
    exportToExcel({
      title: `قائمة الأرباح والخسائر`,
      filename: `PnL_${dateFromStr}_${dateToStr}`,
      columns: [
        { key: "label", label: "البند" },
        { key: "amount", label: "المبلغ (ج.م)" },
        { key: "pct", label: "النسبة" },
      ],
      data: exportData,
    });
  };

  const kpiCards = [
    {
      title: "صافي المبيعات",
      value: fmt(pnl.netSales),
      icon: DollarSign,
      color: "from-blue-500/20 to-blue-600/10 border-blue-500/30",
      textColor: "text-blue-600",
      suffix: "ج.م",
    },
    {
      title: "إجمالي الربح",
      value: fmt(pnl.grossProfit),
      icon: TrendingUp,
      color: "from-emerald-500/20 to-emerald-600/10 border-emerald-500/30",
      textColor: "text-emerald-600",
      suffix: `(${pnl.grossProfitPct.toFixed(1)}%)`,
    },
    {
      title: adjustedNetProfit >= 0 ? "صافي الربح التشغيلي" : "صافي خسارة تشغيلية",
      value: fmt(adjustedNetProfit),
      icon: adjustedNetProfit >= 0 ? TrendingUp : TrendingDown,
      color: adjustedNetProfit >= 0
        ? "from-green-500/20 to-green-600/10 border-green-500/30"
        : "from-red-500/20 to-red-600/10 border-red-500/30",
      textColor: adjustedNetProfit >= 0 ? "text-green-600" : "text-red-600",
      suffix: `(${adjustedNetProfitPct.toFixed(1)}%)`,
    },
    {
      title: "تكلفة البضاعة",
      value: fmt(pnl.totalCogs),
      icon: Percent,
      color: "from-amber-500/20 to-amber-600/10 border-amber-500/30",
      textColor: "text-amber-600",
      suffix: pnl.netSales > 0 ? `(${((pnl.totalCogs / pnl.netSales) * 100).toFixed(1)}%)` : "",
    },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5 print:p-2" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <BarChart3 className="h-7 w-7 text-primary" />
            قائمة الأرباح والخسائر
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {format(dateFrom, "d MMMM yyyy", { locale: ar })} — {format(dateTo, "d MMMM yyyy", { locale: ar })}
            {branchId !== "all" && branches && ` • ${getBranchName(branchId)}`}
          </p>
        </div>
        <div className="flex items-center gap-2 print:hidden flex-wrap">
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="h-4 w-4 ml-1" /> طباعة
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportPDF}>
            <FileText className="h-4 w-4 ml-1" /> PDF
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="h-4 w-4 ml-1" /> Excel
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="print:hidden">
        <CardContent className="p-4">
          <div className="flex flex-wrap items-end gap-3">
            {/* Period presets */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">الفترة</label>
              <div className="flex gap-1 flex-wrap">
                {(Object.keys(presetLabels) as Preset[]).map((p) => (
                  <Button
                    key={p}
                    size="sm"
                    variant={preset === p ? "default" : "outline"}
                    className="text-xs h-8"
                    onClick={() => setPreset(p)}
                  >
                    {presetLabels[p]}
                  </Button>
                ))}
              </div>
            </div>

            {/* Custom dates */}
            {preset === "custom" && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">من</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm" className="w-36 justify-start text-xs">
                        <CalendarIcon className="h-3.5 w-3.5 ml-1" />
                        {format(customFrom, "yyyy/MM/dd")}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar mode="single" selected={customFrom} onSelect={(d) => d && setCustomFrom(d)} />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">إلى</label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm" className="w-36 justify-start text-xs">
                        <CalendarIcon className="h-3.5 w-3.5 ml-1" />
                        {format(customTo, "yyyy/MM/dd")}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar mode="single" selected={customTo} onSelect={(d) => d && setCustomTo(d)} />
                    </PopoverContent>
                  </Popover>
                </div>
              </>
            )}

            {/* Branch */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">الفرع</label>
              <Select value={branchId} onValueChange={setBranchId}>
                <SelectTrigger className="w-40 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">جميع الفروع</SelectItem>
                  {(branches || []).map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Costing method (Perpetual vs Periodic) */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">طريقة التقفيل</label>
              <Select value={costingMethod} onValueChange={(v) => setCostingMethod(v as CostingMethod)}>
                <SelectTrigger className="w-48 h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="perpetual">جرد مستمر (Recipes/WAC)</SelectItem>
                  <SelectItem value="periodic">جرد دوري (جرد + مشتريات)</SelectItem>
                </SelectContent>
              </Select>
            </div>


            {/* Comparison toggle */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">مقارنة</label>
              <Button
                size="sm"
                variant={showComparison ? "default" : "outline"}
                className="h-8 text-xs"
                onClick={() => setShowComparison(!showComparison)}
              >
                <GitCompare className="h-3.5 w-3.5 ml-1" />
                {showComparison ? "إيقاف المقارنة" : "تفعيل المقارنة"}
              </Button>
            </div>

            {showComparison && (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">نوع المقارنة</label>
                  <div className="flex items-center rounded-lg border border-border/40 overflow-hidden">
                    <Button
                      size="sm"
                      variant={compareMode === "branch" ? "default" : "ghost"}
                      className="h-8 text-xs rounded-none px-3"
                      onClick={() => setCompareMode("branch")}
                    >
                      <Building2 className="h-3 w-3 ml-1" />
                      فرع
                    </Button>
                    <Button
                      size="sm"
                      variant={compareMode === "period" ? "default" : "ghost"}
                      className="h-8 text-xs rounded-none px-3"
                      onClick={() => setCompareMode("period")}
                    >
                      <CalendarIcon className="h-3 w-3 ml-1" />
                      فترة
                    </Button>
                  </div>
                </div>

                {compareMode === "branch" ? (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">
                      فروع المقارنة ({compareBranchIds.length})
                    </label>
                    <div className="flex flex-wrap gap-1 items-center max-w-xl">
                      {(branches || [])
                        .filter((b) => b.id !== branchId)
                        .map((b) => {
                          const selected = compareBranchIds.includes(b.id);
                          return (
                            <Button
                              key={b.id}
                              type="button"
                              size="sm"
                              variant={selected ? "default" : "outline"}
                              className="h-8 text-xs"
                              onClick={() =>
                                setCompareBranchIds((prev) =>
                                  selected ? prev.filter((id) => id !== b.id) : [...prev, b.id]
                                )
                              }
                            >
                              {selected && <span className="ml-1">✓</span>}
                              {b.name}
                            </Button>
                          );
                        })}
                      {compareBranchIds.length > 0 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-8 text-xs text-muted-foreground"
                          onClick={() => setCompareBranchIds([])}
                        >
                          مسح الكل
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground">فترة المقارنة</label>
                    <div className="flex gap-1 flex-wrap">
                      {(Object.keys(presetLabels) as Preset[]).map((p) => (
                        <Button
                          key={p}
                          size="sm"
                          variant={comparePreset === p ? "default" : "outline"}
                          className="text-xs h-8"
                          onClick={() => setComparePreset(p)}
                        >
                          {presetLabels[p]}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {compareMode === "period" && comparePreset === "custom" && (
                  <>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">من (مقارنة)</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" size="sm" className="w-36 justify-start text-xs">
                            <CalendarIcon className="h-3.5 w-3.5 ml-1" />
                            {format(compareCustomFrom, "yyyy/MM/dd")}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar mode="single" selected={compareCustomFrom} onSelect={(d) => d && setCompareCustomFrom(d)} />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">إلى (مقارنة)</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" size="sm" className="w-36 justify-start text-xs">
                            <CalendarIcon className="h-3.5 w-3.5 ml-1" />
                            {format(compareCustomTo, "yyyy/MM/dd")}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar mode="single" selected={compareCustomTo} onSelect={(d) => d && setCompareCustomTo(d)} />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 print:grid-cols-4">
        {kpiCards.map((kpi, i) => (
          <Card
            key={i}
            className={`bg-gradient-to-br ${kpi.color} border`}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-muted-foreground">{kpi.title}</span>
                <kpi.icon className={`h-5 w-5 ${kpi.textColor}`} />
              </div>
              <div className={`text-xl font-bold ${kpi.textColor}`}>{kpi.value}</div>
              <div className="text-xs text-muted-foreground mt-1">{kpi.suffix}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Hidden child loaders: one per compare branch (branch mode only) */}
      {showComparison && compareMode === "branch" && compareBranchIds.map((id) => (
        <CompareBranchLoader
          key={id}
          branchId={id}
          dateFrom={dateFromStr}
          dateTo={dateToStr}
          companyId={companyId}
          costingMethod={costingMethod}
          onData={handleBranchCompareData}

        />
      ))}
      {showComparison && compareMode === "branch" && compareBranchIds.map((id) => (
        <CompareVariancesLoader
          key={`var-${id}`}
          branchId={id}
          dateFrom={dateFromStr}
          dateTo={dateToStr}
          onData={handleBranchCompareVariances}
        />
      ))}


      {/* Comparison summary banner */}
      {comparisonActive && compareColumns.length > 0 && (
        <Card className="bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 border-primary/20 print:hidden">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <GitCompare className="h-5 w-5 text-primary" />
              <div className="text-sm font-bold text-foreground">
                {compareMode === "period"
                  ? "مقارنة فترات"
                  : `مقارنة ${compareColumns.length} ${compareColumns.length === 1 ? "فرع" : "فروع"} مع الأساس`}
              </div>
              <Badge variant="outline" className="text-xs">الأساس: {mainLabel}</Badge>
            </div>
            <div className="space-y-2">
              {compareColumns.map((col) => (
                <div key={col.key} className="flex items-center justify-between flex-wrap gap-3 border-t border-border/40 pt-2">
                  <div className="text-xs font-medium text-foreground min-w-32">
                    مقابل: <span className="text-primary">{col.label}</span>
                  </div>
                  <div className="flex items-center gap-4 flex-wrap">
                    {(() => {
                      const colDeficit = costingMethod === "periodic"
                        ? 0
                        : compareMode === "period"
                          ? pnlComparePeriodVariances.totalDeficit
                          : (branchCompareVariances[col.key]?.totalDeficit || 0);
                      const colAdjNet = col.data.grossProfit - colDeficit - col.data.totalIndirectExpenses - col.data.wasteCost;
                      return [
                       { label: "صافي المبيعات", a: pnl.netSales, b: col.data.netSales },
                       { label: "إجمالي الربح", a: pnl.grossProfit, b: col.data.grossProfit },
                       { label: "صافي الربح", a: adjustedNetProfit, b: colAdjNet },
                      ];
                    })().map((m, i) => {

                      const diff = m.a - m.b;
                      const pctDiff = m.b !== 0 ? (diff / Math.abs(m.b)) * 100 : 0;
                      const positive = diff >= 0;
                      return (
                        <div key={i} className="text-center">
                          <div className="text-[10px] text-muted-foreground">{m.label}</div>
                          <div className={`text-sm font-bold flex items-center gap-1 ${positive ? "text-emerald-600" : "text-red-600"}`}>
                            {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                            {positive ? "+" : ""}{fmt(diff)}
                            <span className="text-xs font-normal">({positive ? "+" : ""}{pctDiff.toFixed(1)}%)</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* P&L Statement Table */}
      <Card>
        <CardContent className="p-0">
          <div className="p-4 border-b flex items-center justify-between">
            <h2 className="font-bold text-foreground">قائمة الدخل التفصيلية</h2>
            <Badge variant="outline" className="text-xs">
              {pnl.salesCount} فاتورة
            </Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 border-b">
                  <th className="text-right p-3 font-semibold text-foreground min-w-[220px]">البند</th>
                  <th className="text-left p-3 font-semibold text-foreground">
                    المبلغ (ج.م)
                    {comparisonActive && (
                      <span className="block text-xs font-normal text-muted-foreground">{mainLabel}</span>
                    )}
                  </th>
                  <th className="text-left p-3 font-semibold text-foreground w-20">النسبة</th>
                  {comparisonActive && compareColumns.map((col) => (
                    <React.Fragment key={col.key}>
                      <th className="text-left p-3 font-semibold text-foreground border-r">
                        المبلغ (ج.م)
                        <span className="block text-xs font-normal text-muted-foreground">{col.label}</span>
                      </th>
                      <th className="text-left p-3 font-semibold text-foreground w-20">النسبة</th>
                      <th className="text-left p-3 font-semibold text-foreground w-24">الفرق</th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => {
                  const totalCols = 3 + (comparisonActive ? compareColumns.length * 3 : 0);
                  if (row.type === "separator") {
                    return <tr key={i}><td colSpan={totalCols} className="h-1 bg-muted/30"></td></tr>;
                  }

                  const isTotal = row.type === "total";
                  const isSubtotal = row.type === "subtotal";
                  const isHeader = row.type === "header";

                  return (
                    <tr
                      key={i}
                      className={`border-b transition-colors ${
                        isTotal
                          ? "bg-primary/5 font-bold text-foreground"
                          : isSubtotal
                            ? "bg-muted/40 font-semibold text-foreground"
                            : isHeader
                              ? "bg-muted/20 font-semibold text-primary"
                              : "hover:bg-muted/20"
                      }`}
                    >
                      <td className={`p-3 text-right ${row.indent ? "pr-8" : ""}`}>
                        <span className="inline-flex items-center gap-1">
                          {row.label}
                          {row.expenseName && (
                            <span className="print:hidden inline-flex gap-0.5">
                              <button
                                onClick={() => setEditingExpense({ name: row.expenseName!, amount: row.amount })}
                                className="text-muted-foreground hover:text-primary p-0.5"
                                title="تعديل المبلغ"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                onClick={() => {
                                  if (row.isAutoExpense) {
                                    setDeletedAutoExpenses(prev => new Set([...prev, row.expenseName!]));
                                  } else {
                                    const idx = manualExpenses.findIndex(e => e.name === row.expenseName);
                                    if (idx >= 0) removeManualExpense(idx);
                                  }
                                }}
                                className="text-muted-foreground hover:text-destructive p-0.5"
                                title="حذف"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </span>
                          )}
                        </span>
                      </td>
                      <td className={`p-3 text-left tabular-nums ${isTotal && row.amount < 0 ? "text-destructive" : ""}`}>
                        {isHeader ? "" : fmt(row.amount)}
                      </td>
                      <td className="p-3 text-left text-muted-foreground text-xs">
                        {row.pctVal}
                      </td>
                      {comparisonActive && compareColumns.map((col) => {
                        const compareRow = col.rows[i];
                        if (!compareRow) {
                          return (
                            <React.Fragment key={col.key}>
                              <td className="p-3 border-r" />
                              <td className="p-3" />
                              <td className="p-3" />
                            </React.Fragment>
                          );
                        }
                        const diff = row.amount - compareRow.amount;
                        return (
                          <React.Fragment key={col.key}>
                            <td className={`p-3 text-left tabular-nums border-r ${isTotal && compareRow.amount < 0 ? "text-destructive" : ""}`}>
                              {compareRow.type === "header" ? "" : fmt(compareRow.amount)}
                            </td>
                            <td className="p-3 text-left text-muted-foreground text-xs">
                              {compareRow.pctVal}
                            </td>
                            <td className={`p-3 text-left tabular-nums text-xs font-medium ${
                              diff > 0 ? "text-emerald-600" : diff < 0 ? "text-red-600" : ""
                            }`}>
                              {compareRow.type === "header" || row.type === "header"
                                ? ""
                                : (diff > 0 ? "+" : "") + fmt(diff)}
                            </td>
                          </React.Fragment>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Manual expense controls */}
          <div className="p-4 border-t print:hidden">
            <div className="flex items-center gap-3 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setAddingForCompare(false);
                  setShowAddExpense(true);
                }}
              >
                <Plus className="h-4 w-4 ml-1" />
                إضافة مصروف يدوي
              </Button>
              {manualExpenses.map((e, i) => (
                <Badge key={i} variant="secondary" className="gap-1 text-xs">
                  {e.name}: {fmt(e.amount)} ج.م
                  <button onClick={() => removeManualExpense(i)} className="hover:text-destructive">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* COGS breakdown card */}
      {pnl.cogsByCategory.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <h3 className="font-bold text-foreground mb-3 flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              تفصيل تكلفة البضاعة المباعة حسب المجموعة
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {pnl.cogsByCategory.map((c, i) => {
                const costPct = c.salesAmount > 0 ? (c.amount / c.salesAmount) * 100 : 0;
                return (
                  <div key={i} className="border rounded-lg p-3 bg-muted/10">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-sm">{c.category}</span>
                      <Badge
                        variant={costPct > 35 ? "destructive" : costPct > 25 ? "secondary" : "default"}
                        className="text-xs"
                      >
                        {costPct.toFixed(1)}% Food Cost
                      </Badge>
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>المبيعات: {fmt(c.salesAmount)} ج.م</span>
                      <span>التكلفة: {fmt(c.amount)} ج.م</span>
                    </div>
                    <div className="mt-2 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${costPct > 35 ? "bg-red-500" : costPct > 25 ? "bg-amber-500" : "bg-emerald-500"}`}
                        style={{ width: `${Math.min(costPct, 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add manual expense dialog */}
      <Dialog open={showAddExpense} onOpenChange={setShowAddExpense}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>إضافة مصروف يدوي</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1">
              <label className="text-sm font-medium">اسم المصروف</label>
              <Input
                value={newExpName}
                onChange={(e) => setNewExpName(e.target.value)}
                placeholder="مثال: كهرباء إضافية"
              />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">المبلغ (ج.م)</label>
              <Input
                type="number"
                value={newExpAmount}
                onChange={(e) => setNewExpAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <Button onClick={addManualExpense} className="w-full">
              إضافة
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit expense dialog */}
      <Dialog open={!!editingExpense} onOpenChange={(open) => !open && setEditingExpense(null)}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>تعديل مبلغ المصروف: {editingExpense?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="space-y-1">
              <label className="text-sm font-medium">المبلغ (ج.م)</label>
              <Input
                type="number"
                defaultValue={editingExpense?.amount || 0}
                id="edit-expense-amount"
                placeholder="0.00"
              />
            </div>
            <Button
              className="w-full"
              onClick={() => {
                const input = document.getElementById("edit-expense-amount") as HTMLInputElement;
                const newVal = Number(input?.value || 0);
                if (editingExpense && newVal >= 0) {
                  // Check if it's a manual expense
                  const manualIdx = manualExpenses.findIndex(e => e.name === editingExpense.name);
                  if (manualIdx >= 0) {
                    setManualExpenses(prev => prev.map((e, i) => i === manualIdx ? { ...e, amount: newVal } : e));
                  } else {
                    setLockedAutoExpenses((prev) => {
                      const current = prev || pnl.indirectExpenses
                        .filter((expense) => !expense.isManual)
                        .map((expense) => ({ name: expense.name, amount: expense.amount }));
                      return current.map((expense) =>
                        expense.name === editingExpense.name ? { ...expense, amount: newVal } : expense
                      );
                    });
                    setAutoExpenseOverrides(prev => ({ ...prev, [editingExpense.name]: newVal }));
                  }
                }
                setEditingExpense(null);
              }}
            >
              حفظ
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Warehouse as WarehouseIcon2, Layers as LayersIcon } from "lucide-react";
import { WarehousePnlTab } from "@/components/pnl/WarehousePnlTab";
import { ConsolidatedPnlTab } from "@/components/pnl/ConsolidatedPnlTab";

export const PnlPage: React.FC = () => {
  return (
    <div dir="rtl">
      <Tabs defaultValue="branch" className="w-full">
        <TabsList className="mx-4 mt-4 md:mx-6 md:mt-6">

          <TabsTrigger value="branch" className="gap-2"><Building2 className="h-4 w-4" /> P&L الفروع</TabsTrigger>
          <TabsTrigger value="warehouse" className="gap-2"><WarehouseIcon2 className="h-4 w-4" /> P&L المخزن</TabsTrigger>
          <TabsTrigger value="consolidated" className="gap-2"><LayersIcon className="h-4 w-4" /> P&L المجمّع</TabsTrigger>
        </TabsList>
        <TabsContent value="branch"><BranchPnlView /></TabsContent>
        <TabsContent value="warehouse"><WarehousePnlTab /></TabsContent>
        <TabsContent value="consolidated"><ConsolidatedPnlTab /></TabsContent>
      </Tabs>
    </div>
  );
};

