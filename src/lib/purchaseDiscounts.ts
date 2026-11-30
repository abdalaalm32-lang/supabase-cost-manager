/**
 * Purchase-invoice discounts.
 *
 * The invoice `total_amount` (supplier debt) is the NET total after discounts,
 * and stored `unit_cost` is the net unit cost (WAC). `purchase_items.total`
 * stays the gross line total so the form can be reopened and edited.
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
 * Net cost value of each line after its own discount AND its proportional share
 * of the invoice-level discount. Sums to `summary.netInvoiceTotal`.
 */
export function allocateNetLineValues(discounts: ItemDiscountResult[], summary: InvoiceDiscountSummary): number[] {
  const base = summary.netItemsTotal;
  if (base <= EPS || summary.invoiceDiscount <= 0) return discounts.map((d) => d.net);
  return discounts.map((d) => d.net - (summary.invoiceDiscount * d.net) / base);
}

/** Net unit cost per line (used for WAC and stored in `purchase_items.unit_cost`). */
export function netUnitCosts(
  items: { quantity: number; unit_cost: number }[],
  discounts: ItemDiscountResult[],
  summary: InvoiceDiscountSummary,
): number[] {
  const values = allocateNetLineValues(discounts, summary);
  return items.map((i, idx) => {
    const q = Number(i.quantity) || 0;
    return q > 0 ? Math.max(values[idx] ?? 0, 0) / q : Number(i.unit_cost) || 0;
  });
}

/**
 * Builds the per-line rows for `purchase_items`.
 * `total` keeps the gross line total (before discount); `unit_cost` is the NET
 * unit cost after item + allocated invoice discounts, so WAC uses the net cost.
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
}>(items: T[], discounts: ItemDiscountResult[], summary?: InvoiceDiscountSummary) {
  const units = summary ? netUnitCosts(items, discounts, summary) : items.map((i) => i.unit_cost);
  return items.map((i, idx) => {
    const d = discounts[idx] ?? computeItemDiscount({ gross: i.total, kind: i.discount_kind, value: i.discount_value });
    return {
      stock_item_id: i.stock_item_id,
      name: i.name,
      quantity: i.quantity,
      unit_cost: units[idx],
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
