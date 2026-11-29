import { describe, expect, it } from "vitest";
import { buildHistoricalContributionItems } from "./historicalContributionCost";
import { calculateContributionAnalysis } from "./contributionAnalysis";

const menu = [{ id: "a", name: "صنف", code: "1", currentRecipeCost: 36 }];
const sale = { branch_id: "branch", pos_item_id: "a", quantity: 1, revenue: 50, cost_snapshot: { status: "complete", direct_unit_cost: 30 } };
describe("immutable historical contribution cost", () => {
  it("keeps sale-day cost 30 after the current recipe cost becomes 36", () => {
    const result = calculateContributionAnalysis(buildHistoricalContributionItems(menu, [sale]), 0, 0, 1);
    expect(result.direct).toBe(30);
    expect(result.contribution).toBe(20);
    const changedMenu = [{ ...menu[0], currentRecipeCost: 90 }];
    expect(calculateContributionAnalysis(buildHistoricalContributionItems(changedMenu, [sale]), 0, 0, 1).direct).toBe(30);
  });
  it("does not substitute current costs for old sales without a snapshot", () => {
    const [row] = buildHistoricalContributionItems(menu, [{ ...sale, cost_snapshot: null }]);
    expect(row.missingCost).toBe(true);
    expect(row.costStatus).toBe("unavailable");
    expect(row.directUnitCost).toBe(0);
  });
  it("does not treat provisional inventory costs as confirmed", () => {
    const [row] = buildHistoricalContributionItems(menu, [{ ...sale, cost_snapshot: { status: "provisional", direct_unit_cost: 30 } }]);
    expect(row.missingCost).toBe(true);
    expect(row.costStatus).toBe("provisional");
  });
  it("deducts returns using original cost, even if net quantity is zero", () => {
    const rows = buildHistoricalContributionItems(menu, [{ ...sale, cost_snapshot: { status: "complete", direct_unit_cost: 36 } }, { ...sale, quantity: -1, revenue: -50 }]);
    const result = calculateContributionAnalysis(rows, 0, 0, 1);
    expect(result.quantity).toBe(0);
    expect(result.direct).toBe(6);
    expect(result.contribution).toBe(-6);
  });
  it("weights different historical unit costs rather than using today's cost", () => {
    const [row] = buildHistoricalContributionItems(menu, [sale, { ...sale, quantity: 2, revenue: 100, cost_snapshot: { status: "complete", direct_unit_cost: 36 } }]);
    expect(row.historicalDirectTotal).toBe(102);
    expect(row.directUnitCost).toBe(34);
  });
  it("keeps branch costs isolated", () => {
    const rows = buildHistoricalContributionItems(menu, [sale, { ...sale, branch_id: "other", cost_snapshot: { status: "complete", direct_unit_cost: 36 } }]);
    expect(rows.map(row => row.directUnitCost)).toEqual([30, 36]);
  });
  it("keeps missing cost warnings even when a sale is fully returned", () => {
    const [row] = buildHistoricalContributionItems(menu, [{ ...sale, cost_snapshot: null }, { ...sale, quantity: -1, revenue: -50, cost_snapshot: null }]);
    expect(row.quantity).toBe(0);
    expect(row.missingCost).toBe(true);
  });
});