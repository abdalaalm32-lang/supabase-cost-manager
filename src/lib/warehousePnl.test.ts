import { describe, expect, it } from "vitest";
import { computeWarehousePnl, type WarehousePnlData } from "./warehousePnl";

const data = (rate = 0): WarehousePnlData => ({
  transfers: [{ id: "t", destination_id: "b", overhead_rate_applied: rate }],
  transferItems: [{ id: "i", transfer_id: "t", quantity: 1 }],
  pricing: [{ transfer_item_id: "i", base_cost: 1686.92, final_unit_price: 2500, profit_amount: 307.02 }],
  purchases: [], production: [], wasteRecs: [], openingStk: [], closingStk: [],
});
describe("warehouse applied overhead", () => {
  it("does not treat the 506.06 selling premium as overhead when the rate is zero", () => {
    const result = computeWarehousePnl(data(), [], []);
    expect(result.appliedOverhead).toBe(0);
    expect(result.totalCogs).toBe(1686.92);
    expect(result.totalInternalSales).toBe(2500);
    expect(result.grossProfit).toBeCloseTo(813.08);
  });
  it("loads only the registered percentage on raw + packaging costs", () => {
    const d = data(10);
    d.pricing[0].packaging_cost = 13.08;
    const result = computeWarehousePnl(d, [], []);
    expect(result.appliedOverhead).toBe(170);
    expect(result.totalCogs).toBe(1870);
  });
  it("zero-rate historical transfers stay zero even if current branch profit changes", () => {
    expect(computeWarehousePnl(data(), [], [], [{ branch_id: "b", profit_percentage: 90 }]).appliedOverhead).toBe(0);
  });
  it("deducts manual expenses once in both statements", () => {
    const result = computeWarehousePnl(data(), [{ name: "expense", amount: 200 }], []);
    expect(result.netProfit).toBeCloseTo(613.08);
    expect(result.periodicNetProfit).toBe(2300);
  });
  it("does not deduct waste again after periodic gross profit", () => {
    const d = data();
    d.openingStk = [{ warehouse_id: "w", date: "2026-10-01", total_actual_value: 2000 }];
    d.closingStk = [{ warehouse_id: "w", date: "2026-10-31", total_actual_value: 213.08 }];
    d.wasteRecs = [{ total_cost: 100 }];
    const r = computeWarehousePnl(d, [{ name: "rent", amount: 200 }], []);
    expect(r.periodicCogs).toBeCloseTo(1786.92);
    expect(r.periodicNetProfit).toBeCloseTo(513.08);
    expect(r.unexplainedVariance).toBeCloseTo(0);
    expect(r.netProfit).toBeCloseTo(513.08);
  });
  it("does not classify applied overhead as a stock shortage or surplus", () => {
    const d = data(10);
    d.openingStk = [{ warehouse_id: "w", date: "2026-10-01", total_actual_value: 1686.92 }];
    expect(computeWarehousePnl(d, [], []).unexplainedVariance).toBeCloseTo(0);
  });
  it("separates the November -2115.79 reconciliation from recorded stocktake surplus", () => {
    const d = data();
    d.pricing[0].base_cost = 194296.92789823946;
    d.openingStk = [{ warehouse_id: "w", date: "2026-10-31", total_actual_value: 129542.2253277973 }];
    d.closingStk = [{ warehouse_id: "w", date: "2026-11-30", total_actual_value: 125412.38144346481 }];
    d.purchases = [{ total_amount: 188201.12 }];
    d.wasteRecs = [{ total_cost: 149.82105263157895 }];
    d.stocktakeItems = [
      { counted_qty: 0, book_qty: 1, avg_cost: 41.28779611427246 },
      { counted_qty: 1, book_qty: 0, avg_cost: 553.7551659942013 },
    ];
    const r = computeWarehousePnl(d, [], []);
    expect(r.unexplainedVariance).toBeCloseTo(-2115.79, 2);
    expect(r.recordedStocktakeVariance).toBeCloseTo(512.47, 2);
    expect(r.otherValueDifference).toBeCloseTo(-1603.32, 2);
  });
});
