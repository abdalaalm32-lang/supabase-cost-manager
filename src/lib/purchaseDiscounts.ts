/**
 * Purchase-invoice discounts.
 *
 * Discounts are additive: `quantity`, `unit_cost` and `total` on a purchase
 * item keep their current meaning (gross line total before any discount), so
 * inventory cost / WAC maths and supplier-payment maths read exactly the same
 * numbers they read before this feature existed.
 */

export type DiscountKind = "none" | "percent" | "fixed";

export const DISCOUNT_KIND_LABELS: Record<DiscountKind, string> = {
  none: "بدون",
  percent: "نسبة %",
  fixed: "مبلغ ثابت",
};

const EPS = 0.005;

/** Reads a stored `discount_type` back into an editable kind (anything else → none). */
export const readDiscountKind = (v: unknown): DiscountKind =>
  v === "percent" || v === "fixed" ? v : "none";

/** Money helper: EGP values are stored/displayed with 2 decimals. */
export const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export interface ItemDiscountInput {
  /** Line total before discount (quantity × unit price). */
  gross: number;
  kind: DiscountKind;
  /** Percent (0-100) when kind is "percent", otherwise an EGP amount. */
  value: number;
}

export interface ItemDiscountResult {
  gross: number;
  /** Discount in EGP, never negative and never above the gross. */
  discount: number;
  net: number;
  /** Discount expressed as a percent of the gross (derived for fixed amounts). */
  percent: number;
  /** True when the entered value exceeded the gross and had to be capped. */
  capped: boolean;
}

export function computeItemDiscount({ gross, kind, value }: ItemDiscountInput): ItemDiscountResult {
  const g = Number(gross) || 0;
  if (g <= EPS || kind === "none") {
    return { gross: g, discount: 0, net: round2(g), percent: 0, capped: false };
  }

  const v = Math.max(Number(value) || 0, 0);
  let raw = 0;
  let capped = false;

  if (kind === "percent") {
    if (v > 100) {
      raw = g;
      capped = true;
    } else {
      raw = (g * v) / 100;
    }
  } else {
    if (v > g) {
      raw = g;
      capped = true;
    } else {
      raw = v;
    }
  }

  const discount = round2(Math.min(Math.max(raw, 0), g));
  return {
    gross: g,
    discount,
    net: round2(g - discount),
    percent: g > EPS ? round2((discount / g) * 100) : 0,
    capped,
  };
}

export interface InvoiceDiscountSummary {
  /** Sum of line totals before any discount — same value `total_amount` holds today. */
  grossTotal: number;
  itemsDiscountTotal: number;
  netItemsTotal: number;
  /** Extra invoice-level discount, applied AFTER item discounts. */
  invoiceDiscount: number;
  invoiceDiscountPercent: number;
  invoiceDiscountCapped: boolean;
  netInvoiceTotal: number;
  /** Item discounts + invoice discount together. */
  totalDiscount: number;
}

export function computeInvoiceTotals(
  itemDiscounts: ItemDiscountResult[],
  invoiceKind: DiscountKind,
  invoiceValue: number,
): InvoiceDiscountSummary {
  const grossTotal = round2(itemDiscounts.reduce((s, i) => s + (Number(i.gross) || 0), 0));
  const itemsDiscountTotal = round2(itemDiscounts.reduce((s, i) => s + (Number(i.discount) || 0), 0));
  const netItemsTotal = round2(grossTotal - itemsDiscountTotal);

  const extra = computeItemDiscount({ gross: netItemsTotal, kind: invoiceKind, value: invoiceValue });
  const invoiceDiscount = extra.discount;
  const netInvoiceTotal = round2(netItemsTotal - invoiceDiscount);

  return {
    grossTotal,
    itemsDiscountTotal,
    netItemsTotal,
    invoiceDiscount,
    invoiceDiscountPercent: extra.percent,
    invoiceDiscountCapped: extra.capped,
    netInvoiceTotal,
    totalDiscount: round2(itemsDiscountTotal + invoiceDiscount),
  };
}

/**
 * Builds the per-line discount rows for `purchase_items`.
 * `total`/`unit_cost` are passed through untouched so cost maths is unchanged.
 */
export function buildPurchaseItemRows<T extends {
  stock_item_id: string;
  name: string;
  quantity: number;
  unit_cost: number;
  total: number;
  unit: string;
  discount_kind: DiscountKind;
  discount_value: number;
}>(items: T[], discounts: ItemDiscountResult[]) {
  return items.map((i, idx) => {
    const d = discounts[idx] ?? computeItemDiscount({ gross: i.total, kind: i.discount_kind, value: i.discount_value });
    return {
      stock_item_id: i.stock_item_id,
      name: i.name,
      quantity: i.quantity,
      unit_cost: i.unit_cost,
      total: i.total,
      unit: i.unit,
      discount_type: i.discount_kind,
      discount_value: i.discount_value,
      discount_amount: d.discount,
      net_total: d.net,
    };
  });
}

/** Columns written to `purchase_orders` for the invoice-level discount. */
export function buildPurchaseOrderDiscountFields(summary: InvoiceDiscountSummary, invoiceKind: DiscountKind, invoiceValue: number) {
  return {
    items_discount_total: summary.itemsDiscountTotal,
    invoice_discount_type: invoiceKind,
    invoice_discount_value: invoiceValue,
    invoice_discount_amount: summary.invoiceDiscount,
    net_total: summary.netInvoiceTotal,
  };
}
