import type { ContributionSourceItem } from "./contributionAnalysis";

interface HistoricalLine {
  branch_id: string;
  pos_item_id: string | null;
  item_name?: string;
  quantity: number;
  revenue: number;
  cost_snapshot?: { status?: string; direct_unit_cost?: number | string; pos_item_id?: string } | null;
}
interface MenuItem { id: string; name: string; code?: string }

// Menu metadata may change; no recipe or current inventory cost enters this calculation.
export function buildHistoricalContributionItems(menu: MenuItem[], activity: HistoricalLine[]): ContributionSourceItem[] {
  const items = new Map(menu.map(item => [item.id, item]));
  const totals = new Map<string, ContributionSourceItem>();
  for (const line of activity) {
    const snapshot = line.cost_snapshot;
    const item = items.get(snapshot?.pos_item_id ?? line.pos_item_id ?? "");
    const id = `${line.branch_id}:${snapshot?.pos_item_id ?? line.pos_item_id ?? line.item_name ?? "missing"}`;
    const total = totals.get(id) ?? { id, name: item?.name ?? line.item_name ?? "صنف غير مرتبط بالمنيو", code: item?.code ?? "", quantity: 0, revenue: 0, directUnitCost: 0, historicalDirectTotal: 0, costStatus: "complete" as const, missingCost: false };
    const unitCost = snapshot?.direct_unit_cost == null ? NaN : Number(snapshot.direct_unit_cost);
    const valid = snapshot?.status === "complete" && Number.isFinite(unitCost) && unitCost >= 0;
    total.quantity += Number(line.quantity);
    total.revenue += Number(line.revenue);
    if (valid) total.historicalDirectTotal = (total.historicalDirectTotal ?? 0) + Number(line.quantity) * unitCost;
    else {
      total.missingCost = true;
      if (snapshot?.status === "provisional" && total.costStatus !== "unavailable") total.costStatus = "provisional";
      else total.costStatus = "unavailable";
    }
    total.directUnitCost = total.quantity !== 0 ? (total.historicalDirectTotal ?? 0) / total.quantity : 0;
    totals.set(id, total);
  }
  return Array.from(totals.values()).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
}