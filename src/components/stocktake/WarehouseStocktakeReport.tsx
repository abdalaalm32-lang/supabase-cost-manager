import { completedWarehouseStocktakes, summarizeWarehouseStocktakeRecord, type StocktakeReportItem } from "@/lib/warehouseStocktakeReport";
import { Warehouse, TrendingDown, TrendingUp, Scale } from "lucide-react";

type RecordRow = { id: string; warehouse_id?: string | null; branch_id?: string | null; record_number?: string | null; date: string; status: string };
type Item = StocktakeReportItem & { stocktake_id: string };
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function WarehouseStocktakeReport({ record, items, warehouseName, loading }: {
  record: RecordRow; items: Item[]; warehouseName: string; loading: boolean;
}) {
  if (completedWarehouseStocktakes([record]).length === 0) return null;
  const summary = summarizeWarehouseStocktakeRecord(record.id, items);
  const metrics = [
    { label: "أصناف بها عجز", value: summary.shortageCount, icon: TrendingDown },
    { label: "أصناف بها زيادة", value: summary.surplusCount, icon: TrendingUp },
    { label: "إجمالي العجز (ج.م)", value: money(summary.shortageValue), icon: TrendingDown },
    { label: "إجمالي الزيادة (ج.م)", value: money(summary.surplusValue), icon: TrendingUp },
    { label: "صافي الفرق المالي (ج.م)", value: money(summary.netValue), icon: Scale },
  ];
  return <section className="space-y-4 border-y py-5" aria-label="تقرير جرد المخزن">
    <h2 className="text-lg font-semibold flex items-center gap-2"><Warehouse className="h-5 w-5 text-primary" /> تقرير جرد المخزن</h2>
    <p className="text-sm text-muted-foreground">{warehouseName} · {record.record_number} · {record.date}</p>
    {loading ? <p className="text-muted-foreground">جاري تحميل تقرير الجرد...</p> :
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {metrics.map(({ label, value, icon: Icon }) => <div key={label} className="border rounded-md bg-card p-3 min-w-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="h-4 w-4 shrink-0" />{label}</div>
          <p className="mt-2 text-xl font-semibold tabular-nums break-words">{value}</p>
        </div>)}
      </div>}
  </section>;
}