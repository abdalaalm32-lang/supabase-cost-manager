import { describe, expect, it } from "vitest";
import { calculateProductionCostUpdate, productionOutputDelta, type ProductionOutput } from "./productionCostUpdates";

const previous: ProductionOutput = { product_id: "mushroom", warehouse_id: "store", produced_qty: 13, unit_cost: 165 / 13, status: "مكتمل" };
const next = { ...previous, produced_qty: 19, unit_cost: 165 / 19 };

describe("production cost replacement", () => {
  it("PRD_2026_0405 replaces 12.69 with 8.68 without double-counting the 165 EGP batch", () => {
    const result = calculateProductionCostUpdate(13, 165 / 13, productionOutputDelta(previous, next, "mushroom", "store"));
    expect(result.avg_cost).toBeCloseTo(8.68421052631579, 10);
    expect(Number(result.avg_cost.toFixed(2))).toBe(8.68);
    expect(result.current_stock).toBe(19);
    expect(result.avg_cost * result.current_stock).toBeCloseTo(165, 10);
  });
  it("preserves other stock contributions instead of overwriting the site's WAC", () => {
    const result = calculateProductionCostUpdate(15, (165 + 20) / 15, productionOutputDelta(previous, next, "mushroom", "store"));
    expect(result.current_stock).toBe(21);
    expect(result.avg_cost * 21).toBeCloseTo(185, 10);
  });
  it("restoring edited archived production adds the new cost only once", () => {
    const result = calculateProductionCostUpdate(0, 165 / 13, productionOutputDelta({ ...previous, status: "مؤرشف" }, next, "mushroom", "store"));
    expect(result.current_stock).toBe(19);
    expect(result.avg_cost).toBeCloseTo(165 / 19, 10);
  });
  it("archiving removes only this batch and preserves remaining stock value", () => {
    const result = calculateProductionCostUpdate(15, 185 / 15, productionOutputDelta(previous, { ...previous, status: "مؤرشف" }, "mushroom", "store"));
    expect(result.current_stock).toBe(2);
    expect(result.avg_cost).toBeCloseTo(10, 10);
  });
  it("does not apply warehouse output to another branch", () => {
    const result = calculateProductionCostUpdate(3, 40, productionOutputDelta(previous, next, "mushroom", "other-branch"));
    expect(result).toEqual({ avg_cost: 40, current_stock: 3 });
  });
  it("re-saving an unchanged batch does not add quantity or change its average", () => {
    expect(calculateProductionCostUpdate(19, next.unit_cost, productionOutputDelta(next, next, "mushroom", "store"))).toEqual({ avg_cost: next.unit_cost, current_stock: 19 });
  });
});