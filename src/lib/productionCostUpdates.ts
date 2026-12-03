import { supabase } from "@/integrations/supabase/client";
import { calculateReplacedWeightedAverage } from "./branchCostUtils";

export interface ProductionOutput {
  product_id: string | null;
  branch_id?: string | null;
  warehouse_id?: string | null;
  produced_qty: number;
  unit_cost: number;
  status: string;
}

export function productionOutputDelta(previous: ProductionOutput | null, next: ProductionOutput, productId: string, locationId?: string) {
  const matches = (output: ProductionOutput | null) => output?.status === "مكتمل"
    && output.product_id === productId
    && (!locationId || (output.branch_id ?? output.warehouse_id) === locationId);
  return {
    removeQty: matches(previous) ? Number(previous?.produced_qty ?? 0) : 0,
    removeUnitCost: Number(previous?.unit_cost ?? 0),
    addQty: matches(next) ? Number(next.produced_qty) : 0,
    addUnitCost: Number(next.unit_cost),
  };
}

export function calculateProductionCostUpdate(stockBefore: number, currentAverageCost: number, delta: ReturnType<typeof productionOutputDelta>) {
  return {
    avg_cost: calculateReplacedWeightedAverage({ stockBefore, currentAverageCost, ...delta }),
    current_stock: Math.max(0, stockBefore - delta.removeQty + delta.addQty),
  };
}

// Snapshot the actual ledger BEFORE changing the record. Never use cached site quantities.
export async function prepareProductionCostUpdates(params: {
  companyId: string;
  previous: ProductionOutput | null;
  next: ProductionOutput;
  getStock: (productId: string, locationId: string) => number;
}) {
  const { companyId, previous, next, getStock } = params;
  const updates: Array<Record<string, unknown>> = [];
  const outputs = [previous, next].filter((output): output is ProductionOutput => !!output && output.status === "مكتمل" && !!output.product_id);
  const products = Array.from(new Set(outputs.map(output => output.product_id)));
  for (const productId of products) {
    if (!productId) continue;
    const { data: item, error } = await supabase.from("stock_items").select("avg_cost").eq("company_id", companyId).eq("id", productId).single();
    if (error) throw error;
    const { data: stock, error: stockError } = await supabase.rpc("get_actual_global_stock", { p_stock_item_id: productId });
    if (stockError) throw stockError;
    const globalAverage = Number(item.avg_cost ?? 0);
    updates.push({ stock_item_id: productId, branch_id: null, expected_avg_cost: globalAverage,
      ...calculateProductionCostUpdate(Number(stock ?? 0), globalAverage, productionOutputDelta(previous, next, productId)) });
    const locations = Array.from(new Set(outputs.filter(output => output.product_id === productId).map(output => output.branch_id ?? output.warehouse_id)));
    for (const locationId of locations) {
      if (!locationId) continue;
      const { data: cost, error: costError } = await supabase.from("stock_item_branch_costs").select("avg_cost").eq("company_id", companyId).eq("stock_item_id", productId).eq("branch_id", locationId).maybeSingle();
      if (costError) throw costError;
      const average = Number(cost?.avg_cost ?? globalAverage);
      updates.push({ stock_item_id: productId, branch_id: locationId, expected_avg_cost: cost ? average : null,
        ...calculateProductionCostUpdate(getStock(productId, locationId), average, productionOutputDelta(previous, next, productId, locationId)) });
    }
  }
  return updates;
}

export async function saveProductionAtomically(params: {
  recordId: string | null;
  record: Record<string, unknown>;
  ingredients: Array<Record<string, unknown>> | null;
  costUpdates: Array<Record<string, unknown>>;
  changes?: Array<Record<string, unknown>>;
  editorName?: string;
}) {
  const { error } = await (supabase.rpc as any)("save_production_with_costs", {
    p_record_id: params.recordId,
    p_record: params.record,
    p_ingredients: params.ingredients,
    p_cost_updates: params.costUpdates,
    p_changes: params.changes ?? [],
    p_editor_name: params.editorName ?? "",
  });
  if (error) throw error;
}