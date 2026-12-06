export interface PosInvoiceChargeInput {
  subtotal: number;
  discountAmount?: number;
  taxRate?: number;
  serviceRate?: number;
  taxIncludesService?: boolean;
}

export interface PosInvoiceCharges {
  afterDiscount: number;
  serviceAmount: number;
  taxAmount: number;
  total: number;
}

export const calculatePosInvoiceCharges = ({
  subtotal,
  discountAmount = 0,
  taxRate = 0,
  serviceRate = 0,
  taxIncludesService = false,
}: PosInvoiceChargeInput): PosInvoiceCharges => {
  const afterDiscount = subtotal - discountAmount;
  const serviceAmount = (afterDiscount * serviceRate) / 100;
  const taxBase = afterDiscount + (taxIncludesService ? serviceAmount : 0);
  const taxAmount = (taxBase * taxRate) / 100;

  return {
    afterDiscount,
    serviceAmount,
    taxAmount,
    total: afterDiscount + serviceAmount + taxAmount,
  };
};
