import { describe, expect, it } from "vitest";
import { manualBookQty, manualSalesConsumption } from "./instantStocktakeManual";

describe("manual instant stock check", () => {
  const recipes = [{ menu_item_id: "kofta", recipe_ingredients: [{ stock_item_id: "meat", qty: 100 }, { stock_item_id: "bread", qty: 1 }] }];
  const factors = new Map([["meat", 1000]]);

  it("turns 4 sold products into recipe consumption in stock units", () => {
    const used = manualSalesConsumption([{ pos_item_id: "kofta", qty: 4 }], recipes, factors);
    expect(used.get("meat")).toBeCloseTo(0.4, 6);
    expect(used.get("bread")).toBe(4);
  });

  it("ignores products without a recipe and non-positive counts", () => {
    const used = manualSalesConsumption([{ pos_item_id: "x", qty: 3 }, { pos_item_id: "kofta", qty: 0 }], recipes, factors);
    expect(used.size).toBe(0);
  });

  it("book balance = opening + incoming − consumption", () => {
    expect(manualBookQty(5, 2, 0.4)).toBeCloseTo(6.6, 6);
    expect(manualBookQty("", "", 0)).toBe(0);
  });
});
