import { describe, expect, it } from "vitest";
import { sortByCode, summarizeShiftReport } from "./shiftReport";

describe("summarizeShiftReport", () => {
  const base = {
    sales: [
      { shift_id: "a", payment_method: "كاش", order_type: "صالة", total_amount: 500, service_amount: 60, tax_amount: 70, discount_amount: 10 },
      { shift_id: "a", payment_method: "فيزا", order_type: "تيك أواي", total_amount: 300 },
      { shift_id: "a", payment_method: "فودافون كاش", order_type: "صالة", total_amount: 200 },
    ],
    returns: [{ shift_id: "a", payment_method: "كاش", total_amount: 50 }],
    expenses: [{ shift_id: "a", amount: 120 }, { shift_id: "a", amount: 30 }],
  };

  it("deducts expenses from net sales and from the cash drawer", () => {
    const r = summarizeShiftReport({ ...base, shifts: [{ id: "a", opening_cash: 100 }] });
    expect(r.totalSales).toBe(1000);
    expect(r.netSales).toBe(950);
    expect(r.expensesTotal).toBe(150);
    expect(r.netAfterExpenses).toBe(800);
    // 100 opening + 500 cash - 50 cash return - 150 expenses; visa and Vodafone Cash never reach the drawer
    expect(r.expectedCash).toBe(400);
    expect(r.actualCash).toBeNull();
    expect(r.variance).toBeNull();
  });

  it("reports the variance only when every shift is closed and counted", () => {
    const r = summarizeShiftReport({ ...base, shifts: [{ id: "a", opening_cash: 100, closed_at: "2026-12-13T20:00:00Z", actual_cash: 380 }] });
    expect(r.actualCash).toBe(380);
    expect(r.variance).toBe(-20);
  });

  it("keeps payment methods and order types adding up to the total", () => {
    const r = summarizeShiftReport({ ...base, sales: [...base.sales, { payment_method: "آجل", total_amount: 40 }], shifts: [] });
    expect(r.cashSales + r.visaSales + r.instapaySales + r.vodafoneSales + r.otherSales).toBe(r.totalSales);
    expect(r.otherSales).toBe(40);
    expect(r.orderTypes.reduce((s, o) => s + o.total, 0)).toBe(r.totalSales);
    expect(r.orderTypes[0]).toEqual({ type: "صالة", count: 2, total: 700 });
  });
});

describe("sortByCode", () => {
  it("orders by code numerically and puts uncoded rows last", () => {
    const rows = [{ code: "CAT_010", name: "ي" }, { code: null, name: "أ" }, { code: "CAT_002", name: "ب" }, { code: "CAT_001", name: "ت" }];
    expect(sortByCode(rows).map((r) => r.code)).toEqual(["CAT_001", "CAT_002", "CAT_010", null]);
  });
});
