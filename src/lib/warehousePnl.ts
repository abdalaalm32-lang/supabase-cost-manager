export interface ManualExp { name: string; amount: number; }

export interface WarehousePnlData {
  transfers: any[];
  transferItems: any[];
  pricing: any[];
  purchases: any[];
  production: any[];
  wasteRecs: any[];
  openingStk: any[];
  closingStk: any[];
  stocktakeItems?: { counted_qty: number | string; book_qty: number | string; avg_cost: number | string }[];
}

export function computeWarehousePnl(
  d: WarehousePnlData,
  extraExpenses: ManualExp[],
  actualOverheadExpenses: ManualExp[],
  branchPolicies: any[] = [],
) {
  const priceByItem = new Map<string, { final: number; profit: number; base: number; manufacturing: number; packaging: number; transport: number; loading: number }>();
  (d.pricing || []).forEach((p: any) => priceByItem.set(p.transfer_item_id, {
    final: Number(p.final_unit_price) || 0,
    profit: Number(p.profit_amount) || 0,
    base: Number(p.base_cost) || 0,
    manufacturing: Number(p.manufacturing_cost) || 0,
    packaging: Number(p.packaging_cost) || 0,
    transport: Number(p.transport_cost) || 0,
    loading: Number(p.loading_cost) || 0,
  }));

  const policyByBranch = new Map<string, number>();
  (branchPolicies || []).forEach((p: any) => {
    if (p.branch_id) {
      policyByBranch.set(p.branch_id, Number(p.profit_percentage) || 0);
    }
  });

  const salesByBranch = new Map<string, { name: string; supply: number; raw: number; overhead: number; profit: number }>();
  const salesByItem = new Map<string, { name: string; total: number; qty: number }>();
  const salesByMonth = new Map<string, number>();

  let baseLoadedCost = 0;     // Raw material cost (base + production capitalized in WAC) — EXCLUDES packing
  let packagingLoaded = 0;    // Packing cost loaded into transfer
  let appliedOverhead = 0;    // Estimated overhead loaded into transfer cost
  let profitLoaded = 0;       // Markup added on top of loaded cost
  let totalInternalSales = 0; // Final supply value charged to branches
  let loadedTransferCost = 0; // COGS = loaded cost at transfer time, before profit
  let totalTransferQty = 0;
  let maxOverheadRate = 0;   // highest overhead_rate_applied found on transfers
  let snapshotItems = 0;     // items priced from transfer_pricing_breakdown snapshot
  let inferredItems = 0;     // items without snapshot (cost-based, forward-built)


  const itemsByTransfer = new Map<string, any[]>();
  (d.transferItems || []).forEach((ti: any) => {
    if (!itemsByTransfer.has(ti.transfer_id)) itemsByTransfer.set(ti.transfer_id, []);
    itemsByTransfer.get(ti.transfer_id)?.push(ti);
  });

  (d.transfers || []).forEach((tr: any) => {
    const items = itemsByTransfer.get(tr.id) || [];
    const profitPct = policyByBranch.get(tr.destination_id) || 0;
    const overheadRate = Math.max(Number(tr.overhead_rate_applied ?? 0), 0);
    maxOverheadRate = Math.max(maxOverheadRate, overheadRate);
    let trSales = 0;
    let trLoadedCost = 0;
    let trBaseCost = 0;
    let trPacking = 0;
    let trOverhead = 0;
    let trProfit = 0;

    items.forEach((it: any) => {
      const p = priceByItem.get(it.id);
      const qty = Number(it.quantity) || 0;
      const hasSnapshot = !!p && p.final > 0;
      let itemSales: number;
      let itemLoadedCost: number;
      let itemRawCost: number;
      let itemPackCost: number;

      if (hasSnapshot && p) {
        // The selling price may include a manual premium: it is not overhead.
        // Only the historical applied rate loads raw + packaging costs.
        itemSales = p.final * qty;
        itemRawCost = (p.base + p.manufacturing) * qty;
        itemPackCost = p.packaging * qty;
        const costBase = itemRawCost + itemPackCost;
        itemLoadedCost = costBase + costBase * (overheadRate / 100);
        snapshotItems += 1;
      } else {
        // No snapshot → transfer_items.total_cost is the ACTUAL COST (avg_cost × qty),
        // NOT a supply price. Build the price forward instead of reverse-dividing.
        itemRawCost = Number(it.total_cost) || (Number(it.avg_cost) || 0) * qty;
        itemPackCost = 0;
        const itemOverheadFwd = itemRawCost * (overheadRate / 100);
        itemLoadedCost = itemRawCost + itemOverheadFwd;
        itemSales = itemLoadedCost * (1 + profitPct / 100);
        inferredItems += 1;
      }

      const itemOverhead = (itemRawCost + itemPackCost) * (overheadRate / 100);
      const itemProfitPart = Math.max(itemSales - itemLoadedCost, 0);

      trSales += itemSales;
      trLoadedCost += itemLoadedCost;
      trBaseCost += itemRawCost;
      trPacking += itemPackCost;
      trOverhead += itemOverhead;
      trProfit += itemProfitPart;
      totalTransferQty += qty;

      const iname = it.name || it.item_name || "—";
      const ex = salesByItem.get(iname);
      if (ex) { ex.total += itemSales; ex.qty += qty; }
      else salesByItem.set(iname, { name: iname, total: itemSales, qty });
    });

    if (items.length === 0) {
      // Header-only transfer: total_cost is a cost figure → build forward as well
      trBaseCost = Number(tr.total_cost) || 0;
      trPacking = 0;
      trOverhead = trBaseCost * (overheadRate / 100);
      trLoadedCost = trBaseCost + trOverhead;
      trSales = trLoadedCost * (1 + profitPct / 100);
      trProfit = Math.max(trSales - trLoadedCost, 0);
    }


    baseLoadedCost += trBaseCost;
    packagingLoaded += trPacking;
    appliedOverhead += trOverhead;
    profitLoaded += trProfit;
    loadedTransferCost += trLoadedCost;
    totalInternalSales += trSales;

    const bkey = tr.destination_id || "__none__";
    const bname = tr.destination_name || "بدون فرع";
    const bex = salesByBranch.get(bkey);
    if (bex) { bex.supply += trSales; bex.raw += trBaseCost; bex.overhead += trOverhead; bex.profit += trProfit; }
    else salesByBranch.set(bkey, { name: bname, supply: trSales, raw: trBaseCost, overhead: trOverhead, profit: trProfit });

    const m = String(tr.date || "").slice(0, 7);
    if (m) salesByMonth.set(m, (salesByMonth.get(m) || 0) + trSales);
  });

  const pickLatestByWh = (rows: any[]) => {
    const map = new Map<string, any>();
    rows.forEach((r) => {
      const key = r.warehouse_id || "__none__";
      const prev = map.get(key);
      if (!prev || String(r.date) > String(prev.date)) map.set(key, r);
    });
    let sum = 0;
    map.forEach((r) => (sum += Number(r.total_actual_value) || 0));
    return sum;
  };
  const openingStock = pickLatestByWh(d.openingStk || []);
  const closingStock = pickLatestByWh(d.closingStk || []);
  const purchasesTotal = (d.purchases || []).reduce((s: number, r: any) => s + Number(r.total_amount || 0), 0);
  const productionCost = (d.production || []).reduce((s: number, r: any) => s + Number(r.total_production_cost || 0), 0);
  const productionQty = (d.production || []).reduce((s: number, r: any) => s + Number(r.produced_qty || 0), 0);
  const costPerKg = totalTransferQty > 0 ? loadedTransferCost / totalTransferQty : 0;
  const wasteCost = (d.wasteRecs || []).reduce((s: number, r: any) => s + Number(r.total_cost || 0), 0);

  const wasteByWh = new Map<string, number>();
  (d.wasteRecs || []).forEach((w: any) => {
    const k = w.warehouse_id || "__none__";
    wasteByWh.set(k, (wasteByWh.get(k) || 0) + Number(w.total_cost || 0));
  });

  // ── Correct COGS (Perpetual) ───────────────────────────────────────────────
  // COGS is the Loaded Cost stored/inferred at transfer time: item cost already
  // includes production, then applied overhead is loaded before profit markup.
  const totalCogs = loadedTransferCost;
  const grossProfit = totalInternalSales - totalCogs;
  const grossProfitPct = totalInternalSales > 0 ? (grossProfit / totalInternalSales) * 100 : 0;

  // Reference (periodic) valuation — audit only.
  // Production cost is NOT added: production consumes ingredients that already came
  // from opening stock / purchases, and the finished goods are counted in the closing
  // stocktake. Adding it again would double-count the same cost.
  const goodsAvailable = openingStock + purchasesTotal;
  const periodicCogs = goodsAvailable - closingStock;

  // Reconciliation: periodic vs perpetual
  // Inventory reconciliation excludes applied overhead (not physical stock value).
  const unexplainedVariance = periodicCogs - baseLoadedCost - packagingLoaded - wasteCost;
  const recordedStocktakeVariance = (d.stocktakeItems ?? []).reduce((sum, item) =>
    sum + (Number(item.counted_qty) - Number(item.book_qty)) * Number(item.avg_cost), 0);
  // Surplus reduces periodic COGS; reverse it to isolate other valuation/movement differences.
  const otherValueDifference = unexplainedVariance + recordedStocktakeVariance;


  // Below-the-line: only truly unallocated expenses + waste
  const unallocatedExpenses = [...extraExpenses];
  const totalUnallocated = unallocatedExpenses.reduce((s, e) => s + e.amount, 0);
  const netProfit = grossProfit - totalUnallocated - wasteCost;
  const netProfitPct = totalInternalSales > 0 ? (netProfit / totalInternalSales) * 100 : 0;

  // Physical closing stock already reflects waste: periodic COGS includes it.
  const periodicGrossProfit = totalInternalSales - periodicCogs;
  const periodicNetProfit = periodicGrossProfit - totalUnallocated;

  // Overhead variance (Over/Under Applied) — separate report
  const actualOverhead = actualOverheadExpenses.reduce((s, e) => s + e.amount, 0);
  const overheadVariance = actualOverhead - appliedOverhead; // + => under-applied, - => over-applied

  return {
    salesByBranch: Array.from(salesByBranch.values()).sort((a, b) => b.supply - a.supply),
    salesByItem: Array.from(salesByItem.values()).sort((a, b) => b.total - a.total),
    salesByMonth: Array.from(salesByMonth.entries()).sort(([a], [b]) => a.localeCompare(b)),
    transfersCount: (d.transfers || []).length,
    totalInternalSales,
    rawMaterialsCost: baseLoadedCost, packagingLoaded, appliedOverhead, profitLoaded,
    baseLoadedCost, loadedTransferCost,
    costOfTransfers: loadedTransferCost,
    openingStock, closingStock,
    purchasesTotal, productionCost, productionQty, costPerKg,
    goodsAvailable, periodicCogs, unexplainedVariance,
    recordedStocktakeVariance, otherValueDifference,
    periodicGrossProfit, periodicNetProfit, maxOverheadRate,
    snapshotItems, inferredItems, totalItems: snapshotItems + inferredItems,

    totalCogs, grossProfit, grossProfitPct,
    unallocatedExpenses, totalUnallocated,
    actualOverheadExpenses, actualOverhead, overheadVariance,
    // Legacy fields kept for KPI cards below
    allExpenses: unallocatedExpenses,
    totalExpenses: totalUnallocated,
    wasteCost, wasteByWh,
    netProfit, netProfitPct,
  };
}
