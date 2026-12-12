import { describe, expect, it } from "vitest";
import { CASH_DENOMINATIONS, sumCashCounts } from "./cashDenominations";

describe("cash denominations", () => {
  it("runs from 1 EGP up to 200 EGP", () => {
    expect([...CASH_DENOMINATIONS]).toEqual([1, 5, 10, 20, 50, 100, 200]);
  });
  it("multiplies each denomination by its count", () => {
    expect(sumCashCounts({ 1: 3, 5: 2, 10: 1, 20: 4, 50: 1, 100: 2, 200: 1 })).toBe(553);
  });
  it("ignores blank, negative and invalid counts", () => {
    expect(sumCashCounts({ 1: "", 5: -2, 10: "abc", 200: "2" })).toBe(400);
  });
});
