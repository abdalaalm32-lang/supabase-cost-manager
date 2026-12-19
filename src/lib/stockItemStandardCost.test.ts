import { describe, expect, it } from "vitest";
import { matchesStandardCost } from "./stockItemStandardCost";

describe("stock item standard cost filter", () => {
  it("keeps every cost when all is selected", () => {
    for (const cost of [null, undefined, 0, 12.5]) expect(matchesStandardCost(cost, "all")).toBe(true);
  });
  it("includes only positive costs in with-cost items", () => {
    expect(matchesStandardCost(0.001, "with")).toBe(true);
    expect(matchesStandardCost("12.5", "with")).toBe(true);
    expect(matchesStandardCost(0, "with")).toBe(false);
    expect(matchesStandardCost(null, "with")).toBe(false);
  });
  it("includes zero and empty costs in without-cost items", () => {
    for (const cost of [0, null, undefined, ""]) expect(matchesStandardCost(cost, "without")).toBe(true);
    expect(matchesStandardCost(12.5, "without")).toBe(false);
  });
});