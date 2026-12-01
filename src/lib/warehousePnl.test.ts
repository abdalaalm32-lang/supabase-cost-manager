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
});
