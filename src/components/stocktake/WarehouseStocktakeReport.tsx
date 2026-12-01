import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { completedWarehouseStocktakes, summarizeWarehouseStocktake, type StocktakeReportItem } from "@/lib/warehouseStocktakeReport";
import { Warehouse, TrendingDown, TrendingUp, Scale } from "lucide-react";

type RecordRow = { id: string; warehouse_id?: string | null; branch_id?: string | null; record_number?: string | null; date: string; status: string };
type Item = StocktakeReportItem & { stocktake_id: string };
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function WarehouseStocktakeReport({ records, items, warehouses, loading }: {
  records: RecordRow[]; items: Item[]; warehouses: { id: string; name: string }[]; loading: boolean;
}) {
  const [warehouseId, setWarehouseId] = useState("all");
  const [selectedId, setSelectedId] = useState("");
  const available = completedWarehouseStocktakes(records, warehouseId)
    .sort((a, b) => b.date.localeCompare(a.date));
  const selected = available.find(r => r.id === selectedId) ?? available[0];
  const rows = available.map(r => ({ ...r, ...summarizeWarehouseStocktake(items.filter(i => i.stocktake_id === r.id)) }));
  const summary = selected ? rows.find(r => r.id === selected.id) : undefined;
  const metrics = [
    { label: "أصناف بها عجز", value: summary?.shortageCount ?? 0, icon: TrendingDown },
    { label: "أصناف بها زيادة", value: summary?.surplusCount ?? 0, icon: TrendingUp },
    { label: "إجمالي العجز (ج.م)", value: money(summary?.shortageValue ?? 0), icon: TrendingDown },
    { label: "إجمالي الزيادة (ج.م)", value: money(summary?.surplusValue ?? 0), icon: TrendingUp },
    { label: "صافي الفرق المالي (ج.م)", value: money(summary?.netValue ?? 0), icon: Scale },
  ];
  return <section className="space-y-4 border-y py-5" aria-label="تقرير جرد المخازن">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold flex items-center gap-2"><Warehouse className="h-5 w-5 text-primary" /> تقرير جرد المخازن</h2>
      <div className="flex w-full min-w-0 flex-wrap gap-2 sm:w-auto">
        <Select value={warehouseId} onValueChange={v => { setWarehouseId(v); setSelectedId(""); }}><SelectTrigger className="w-full sm:w-52" aria-label="مخزن التقرير"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">كل المخازن</SelectItem>{warehouses.map(w => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}</SelectContent></Select>
        <Select value={selected?.id ?? ""} onValueChange={setSelectedId}><SelectTrigger className="w-full sm:w-64" aria-label="الجرد المعروض"><SelectValue placeholder="اختر الجرد" /></SelectTrigger><SelectContent>{available.map(r => <SelectItem key={r.id} value={r.id}>{r.record_number} · {r.date}</SelectItem>)}</SelectContent></Select>
      </div>
    </div>
    {loading ? <p className="text-muted-foreground">جاري تحميل تقرير الجرد...</p> : !summary ? <p className="text-muted-foreground">لا يوجد جرد مكتمل للمخازن.</p> : <>
      <p className="text-sm text-muted-foreground">{warehouses.find(w => w.id === selected?.warehouse_id)?.name} · {selected?.record_number} · {selected?.date}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">{metrics.map(({ label, value, icon: Icon }) => <div key={label} className="border rounded-md bg-card p-3 min-w-0"><div className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="h-4 w-4 shrink-0" />{label}</div><p className="mt-2 text-xl font-semibold tabular-nums break-words">{value}</p></div>)}</div>
      <div className="overflow-x-auto"><Table><TableHeader><TableRow>{["المخزن", "الجرد / التاريخ", "أصناف العجز", "أصناف الزيادة", "قيمة العجز", "قيمة الزيادة", "صافي الفرق (ج.م)"].map(h => <TableHead key={h} className="text-right whitespace-nowrap">{h}</TableHead>)}</TableRow></TableHeader><TableBody>{rows.map(r => <TableRow key={r.id} className={r.id === selected?.id ? "bg-muted/50" : ""}><TableCell>{warehouses.find(w => w.id === r.warehouse_id)?.name ?? "—"}</TableCell><TableCell className="whitespace-nowrap">{r.record_number}<span className="block text-xs text-muted-foreground">{r.date}</span></TableCell><TableCell>{r.shortageCount}</TableCell><TableCell>{r.surplusCount}</TableCell><TableCell className="text-destructive tabular-nums">{money(r.shortageValue)}</TableCell><TableCell className="tabular-nums">{money(r.surplusValue)}</TableCell><TableCell className="font-semibold tabular-nums">{money(r.netValue)}</TableCell></TableRow>)}</TableBody></Table></div>
    </>}
  </section>;
}
