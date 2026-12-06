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

  it("calculates tax on discounted items only when service is excluded", () => {
    const result = calculatePosInvoiceCharges({
      subtotal: 100,
      discountAmount: 10,
      serviceRate: 12,
      taxRate: 14,
      taxIncludesService: false,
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
