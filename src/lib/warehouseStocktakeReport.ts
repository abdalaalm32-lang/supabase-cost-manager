export interface StocktakeReportItem {
  stock_item_id?: string | null;
  book_qty: number | string;
  counted_qty: number | string;
  avg_cost: number | string;
}

export function completedWarehouseStocktakes<T extends { warehouse_id?: string | null; branch_id?: string | null; status: string }>(records: T[], warehouseId = "all") {
  return records.filter(r => r.warehouse_id && !r.branch_id && r.status === "مكتمل" &&
    (warehouseId === "all" || r.warehouse_id === warehouseId));
}

export function summarizeWarehouseStocktake(items: StocktakeReportItem[]) {
  let shortageCount = 0, surplusCount = 0, shortageValue = 0, surplusValue = 0;
  for (const item of items) {
    const diff = Math.round((Number(item.counted_qty) - Number(item.book_qty)) * 1000) / 1000;
    const value = diff * Number(item.avg_cost);
    if (diff < 0) { shortageCount++; shortageValue -= value; }
    if (diff > 0) { surplusCount++; surplusValue += value; }
  }
  return { shortageCount, surplusCount, shortageValue, surplusValue, netValue: surplusValue - shortageValue };
}

export function summarizeWarehouseStocktakeRecord(
  recordId: string,
  items: (StocktakeReportItem & { stocktake_id: string })[],
) {
  return summarizeWarehouseStocktake(items.filter(item => item.stocktake_id === recordId));
}
