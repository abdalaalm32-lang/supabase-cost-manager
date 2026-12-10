import { transferGrandTotal } from "./transferTotals";

export interface PeriodicTransferRow {
  source_id: string | null;
  destination_id: string | null;
  total_cost?: number | null;
  transportation_cost?: number | null;
  loading_cost?: number | null;
}

/**
 * Transfer value received by / sent from one branch during a period, for periodic COGS:
 * COGS = opening + purchases + transfers in − transfers out − closing.
 * Without a single branch (all branches) transfers are internal movements and count as zero,
 * because the supplier purchase was already counted where it was bought.
 */
export function sumPeriodicTransfers(rows: PeriodicTransferRow[], branchId: string | null | undefined) {
  let transfersIn = 0;
  let transfersOut = 0;
  if (!branchId || branchId === "all") return { transfersIn, transfersOut };
  for (const t of rows) {
    if (t.source_id === t.destination_id) continue; // inside the same site (between departments)
    if (t.destination_id === branchId) transfersIn += transferGrandTotal(t);
    else if (t.source_id === branchId) transfersOut += Number(t.total_cost) || 0;
  }
  return { transfersIn, transfersOut };
}
