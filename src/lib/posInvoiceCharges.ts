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

export const POS_DINE_IN_ORDER_TYPE = "صالة";

/** Service charge applies to dine-in (صالة) invoices only; takeaway and delivery never carry it. */
export const resolvePosServiceRate = ({
  orderType,
  branchRate,
  editing = false,
  storedRate = 0,
  storedOrderType,
}: {
  orderType: string;
  branchRate: number;
  editing?: boolean;
  storedRate?: number;
  storedOrderType?: string;
}): number => {
  if (orderType !== POS_DINE_IN_ORDER_TYPE) return 0;
  if (!editing) return branchRate;
  // An invoice saved as takeaway/delivery had no service; switching it to dine-in uses the branch rate.
  if (storedOrderType !== undefined && storedOrderType !== POS_DINE_IN_ORDER_TYPE) return branchRate;
  return storedRate;
};
