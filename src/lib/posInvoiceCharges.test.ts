import { describe, expect, it } from "vitest";
import { calculatePosInvoiceCharges } from "./posInvoiceCharges";

describe("calculatePosInvoiceCharges", () => {
  it("calculates service after discount and tax after service", () => {
    const result = calculatePosInvoiceCharges({
      subtotal: 100,
      discountAmount: 10,
      serviceRate: 12,
      taxRate: 14,
      taxIncludesService: true,
    });

    expect(result.afterDiscount).toBe(90);
    expect(result.serviceAmount).toBeCloseTo(10.8);
    expect(result.taxAmount).toBeCloseTo(14.112);
    expect(result.total).toBeCloseTo(114.912);
  });

  it("calculates tax and service independently on discounted items by default", () => {
    const result = calculatePosInvoiceCharges({
      subtotal: 100,
      discountAmount: 10,
      serviceRate: 12,
      taxRate: 14,
    });

    expect(result.serviceAmount).toBeCloseTo(10.8);
    expect(result.taxAmount).toBeCloseTo(12.6);
    expect(result.total).toBeCloseTo(113.4);
  });

  it("keeps zero service and zero tax at zero", () => {
    const result = calculatePosInvoiceCharges({ subtotal: 250, serviceRate: 0, taxRate: 0 });

    expect(result.serviceAmount).toBe(0);
    expect(result.taxAmount).toBe(0);
    expect(result.total).toBe(250);
  });

  it("keeps service independent from the tax rate", () => {
    const result = calculatePosInvoiceCharges({ subtotal: 200, serviceRate: 10, taxRate: 0 });

    expect(result.serviceAmount).toBe(20);
    expect(result.taxAmount).toBe(0);
    expect(result.total).toBe(220);
  });
});

import { resolvePosServiceRate } from "./posInvoiceCharges";

describe("resolvePosServiceRate", () => {
  it("applies the branch service rate to dine-in only", () => {
    expect(resolvePosServiceRate({ orderType: "صالة", branchRate: 12 })).toBe(12);
    expect(resolvePosServiceRate({ orderType: "تيك أواي", branchRate: 12 })).toBe(0);
    expect(resolvePosServiceRate({ orderType: "دليفري", branchRate: 12 })).toBe(0);
  });

  it("keeps the stored rate when editing a dine-in invoice and drops it when switched away", () => {
    expect(resolvePosServiceRate({ orderType: "صالة", branchRate: 12, editing: true, storedRate: 10, storedOrderType: "صالة" })).toBe(10);
    expect(resolvePosServiceRate({ orderType: "دليفري", branchRate: 12, editing: true, storedRate: 10, storedOrderType: "صالة" })).toBe(0);
    expect(resolvePosServiceRate({ orderType: "صالة", branchRate: 12, editing: true, storedRate: 0, storedOrderType: "دليفري" })).toBe(12);
  });
});
