import { describe, expect, it } from "vitest";
import {
  buildPurchaseItemRows,
  buildPurchaseOrderDiscountFields,
  computeInvoiceTotals,
  computeItemDiscount,
  readDiscountKind,
} from "./purchaseDiscounts";

describe("computeItemDiscount", () => {
  it("keeps the line untouched when no discount is chosen", () => {
    const d = computeItemDiscount({ gross: 199.5, kind: "none", value: 0 });
    expect(d).toEqual({ gross: 199.5, discount: 0, net: 199.5, percent: 0, capped: false });
  });

  it("calculates the amount from a percent", () => {
    const d = computeItemDiscount({ gross: 1000, kind: "percent", value: 10 });
    expect(d.discount).toBe(100);
    expect(d.net).toBe(900);
    expect(d.percent).toBe(10);
    expect(d.capped).toBe(false);
  });

  it("derives the percent from a fixed amount", () => {
    const d = computeItemDiscount({ gross: 1000, kind: "fixed", value: 250 });
    expect(d.discount).toBe(250);
    expect(d.net).toBe(750);
    expect(d.percent).toBe(25);
  });

  it("caps a fixed discount at the line total", () => {
    const d = computeItemDiscount({ gross: 400, kind: "fixed", value: 900 });
    expect(d.discount).toBe(400);
    expect(d.net).toBe(0);
    expect(d.capped).toBe(true);
  });

  it("caps a percent discount above 100%", () => {
    const d = computeItemDiscount({ gross: 500, kind: "percent", value: 140 });
    expect(d.discount).toBe(500);
    expect(d.net).toBe(0);
    expect(d.capped).toBe(true);
  });

  it("ignores negative and zero gross values", () => {
    expect(computeItemDiscount({ gross: 0, kind: "fixed", value: 50 }).discount).toBe(0);
    expect(computeItemDiscount({ gross: 100, kind: "fixed", value: -20 }).discount).toBe(0);
    expect(computeItemDiscount({ gross: 100, kind: "percent", value: -5 }).discount).toBe(0);
  });

  it("rounds money to 2 decimals", () => {
    const d = computeItemDiscount({ gross: 19.87, kind: "percent", value: 7.5 });
    expect(d.discount).toBe(1.49);
    expect(d.net).toBe(18.38);
  });
});

describe("computeInvoiceTotals", () => {
  const twoLines = [
    computeItemDiscount({ gross: 1000, kind: "percent", value: 10 }),
    computeItemDiscount({ gross: 500, kind: "none", value: 0 }),
  ];

  it("reports gross / item discounts / net items", () => {
    const t = computeInvoiceTotals(twoLines, "none", 0);
    expect(t.grossTotal).toBe(1500);
    expect(t.itemsDiscountTotal).toBe(100);
    expect(t.netItemsTotal).toBe(1400);
    expect(t.invoiceDiscount).toBe(0);
    expect(t.netInvoiceTotal).toBe(1400);
    expect(t.totalDiscount).toBe(100);
  });

  it("applies the invoice percent on the net items total", () => {
    const t = computeInvoiceTotals(twoLines, "percent", 10);
    expect(t.invoiceDiscount).toBe(140);
    expect(t.netInvoiceTotal).toBe(1260);
    expect(t.totalDiscount).toBe(240);
  });

  it("applies a fixed invoice discount and caps it at net items", () => {
    const t = computeInvoiceTotals(twoLines, "fixed", 500);
    expect(t.invoiceDiscount).toBe(500);
    expect(t.netInvoiceTotal).toBe(900);

    const over = computeInvoiceTotals(twoLines, "fixed", 9999);
    expect(over.invoiceDiscount).toBe(1400);
    expect(over.netInvoiceTotal).toBe(0);
    expect(over.invoiceDiscountCapped).toBe(true);
  });

  it("leaves an invoice without discounts unchanged", () => {
    const plain = [
      computeItemDiscount({ gross: 3880, kind: "none", value: 0 }),
      computeItemDiscount({ gross: 225, kind: "none", value: 0 }),
    ];
    const t = computeInvoiceTotals(plain, "none", 0);
    expect(t.grossTotal).toBe(4105);
    expect(t.netInvoiceTotal).toBe(4105);
    expect(t.totalDiscount).toBe(0);
  });
});

describe("persistence helpers", () => {
  it("keeps cost columns and adds discount columns per line", () => {
    const items = [
      {
        stock_item_id: "a", name: "صدور فراخ", quantity: 19.87, unit_cost: 195.27,
        total: 3880, unit: "كجم", discount_kind: "percent" as const, discount_value: 5,
      },
    ];
    const rows = buildPurchaseItemRows(items, [computeItemDiscount({ gross: 3880, kind: "percent", value: 5 })]);
    expect(rows[0]).toMatchObject({
      quantity: 19.87, unit_cost: 195.27, total: 3880,
      discount_type: "percent", discount_value: 5, discount_amount: 194, net_total: 3686,
    });
  });

  it("writes the invoice-level discount columns", () => {
    const t = computeInvoiceTotals(
      [computeItemDiscount({ gross: 1000, kind: "fixed", value: 100 })],
      "percent", 10,
    );
    expect(buildPurchaseOrderDiscountFields(t, "percent", 10)).toEqual({
      items_discount_total: 100,
      invoice_discount_type: "percent",
      invoice_discount_value: 10,
      invoice_discount_amount: 90,
      net_total: 810,
    });
  });

  it("reads stored rows back into the same editable discount", () => {
    const stored = buildPurchaseItemRows(
      [{
        stock_item_id: "a", name: "كفتة", quantity: 2, unit_cost: 200,
        total: 400, unit: "كجم", discount_kind: "fixed" as const, discount_value: 60,
      }],
      [computeItemDiscount({ gross: 400, kind: "fixed", value: 60 })],
    )[0];

    const kind = readDiscountKind(stored.discount_type);
    const value = Number(stored.discount_value) || 0;
    expect(kind).toBe("fixed");
    expect(value).toBe(60);
    expect(computeItemDiscount({ gross: stored.total, kind, value })).toMatchObject({
      discount: 60, net: 340,
    });
  });

  it("treats an unknown or missing stored kind as no discount", () => {
    expect(readDiscountKind(undefined)).toBe("none");
    expect(readDiscountKind("percent")).toBe("percent");
    expect(readDiscountKind("fixed")).toBe("fixed");
    expect(readDiscountKind("weird")).toBe("none");
  });
});

import { netUnitCosts as _netUnits, buildPurchaseItemRows as _rows } from "./purchaseDiscounts";
describe("net cost for WAC", () => {
  it("allocates item and invoice discounts into net unit costs", () => {
    const items = [
      { stock_item_id: "a", name: "A", quantity: 10, unit_cost: 100, total: 1000, unit: "kg", discount_kind: "percent" as const, discount_value: 10 },
      { stock_item_id: "b", name: "B", quantity: 1, unit_cost: 100, total: 100, unit: "kg", discount_kind: "none" as const, discount_value: 0 },
    ];
    const d = items.map((i) => computeItemDiscount({ gross: i.total, kind: i.discount_kind, value: i.discount_value }));
    const s = computeInvoiceTotals(d, "fixed", 100); // 900 + 100 = 1000 → 900
    const u = _netUnits(items, d, s);
    expect(u[0]).toBeCloseTo(81, 6); // 900 - 90
    expect(u[1]).toBeCloseTo(90, 6); // 100 - 10
    expect(u[0] * 10 + u[1] * 1).toBeCloseTo(s.netInvoiceTotal, 6);
    const rows = _rows(items, d, s);
    expect(rows[0].unit_cost).toBeCloseTo(81, 6);
    expect(rows[0].total).toBe(1000);
  });
});
