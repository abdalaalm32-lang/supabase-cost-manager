/** Read-only shift report totals: sales, returns, expenses and cash-drawer reconciliation. */
type Num = number | string | null | undefined;

export interface ShiftReportSale {
  shift_id?: string | null;
  payment_method?: string | null;
  order_type?: string | null;
  total_amount?: Num;
  discount_amount?: Num;
  tax_amount?: Num;
  service_amount?: Num;
  delivery_fee?: Num;
}
export interface ShiftReportReturn { shift_id?: string | null; payment_method?: string | null; total_amount?: Num }
export interface ShiftReportExpense { shift_id?: string | null; amount?: Num }
export interface ShiftReportShift {
  id: string;
  status?: string | null;
  closed_at?: string | null;
  opening_cash?: Num;
  expected_cash?: Num;
  actual_cash?: Num;
  variance?: Num;
  total_sales?: Num;
  total_expenses?: Num;
}

const n = (v: Num) => Number(v) || 0;
const sum = <T,>(rows: T[], pick: (r: T) => Num) => rows.reduce((s, r) => s + n(pick(r)), 0);
const isMethod = (value: string | null | undefined, ...names: string[]) => names.includes(value ?? "كاش");

function byMethod<T extends { payment_method?: string | null; total_amount?: Num }>(rows: T[]) {
  const total = sum(rows, (r) => r.total_amount);
  const cash = sum(rows.filter((r) => isMethod(r.payment_method, "كاش")), (r) => r.total_amount);
  const visa = sum(rows.filter((r) => isMethod(r.payment_method, "فيزا", "visa")), (r) => r.total_amount);
  const instapay = sum(rows.filter((r) => isMethod(r.payment_method, "انستا باي")), (r) => r.total_amount);
  const vodafone = sum(rows.filter((r) => isMethod(r.payment_method, "فودافون كاش")), (r) => r.total_amount);
  // Anything paid another way is kept visible so the methods always add up to the total.
  return { total, cash, visa, instapay, vodafone, other: total - cash - visa - instapay - vodafone };
}

export function summarizeShiftReport(input: {
  sales: ShiftReportSale[];
  returns: ShiftReportReturn[];
  expenses: ShiftReportExpense[];
  shifts: ShiftReportShift[];
}) {
  const { sales, returns, expenses, shifts } = input;
  const s = byMethod(sales);
  const r = byMethod(returns);
  const expensesTotal = sum(expenses, (e) => e.amount);
  const netSales = s.total - r.total;
  const openingCash = sum(shifts, (sh) => sh.opening_cash);
  // Only cash moves the drawer: opening + cash sales - cash returns - expenses.
  const expectedCash = openingCash + s.cash - r.cash - expensesTotal;
  const allClosed = shifts.length > 0 && shifts.every((sh) => !!sh.closed_at && sh.actual_cash != null);
  const actualCash = allClosed ? sum(shifts, (sh) => sh.actual_cash) : null;
  const variance = actualCash == null ? null : actualCash - expectedCash;

  const orderTypeMap = new Map<string, { type: string; count: number; total: number }>();
  for (const sale of sales) {
    const type = sale.order_type || "غير محدد";
    const row = orderTypeMap.get(type) ?? { type, count: 0, total: 0 };
    row.count += 1;
    row.total += n(sale.total_amount);
    orderTypeMap.set(type, row);
  }

  const perShift = shifts.map((sh) => {
    const closed = !!sh.closed_at;
    const liveSales = sum(sales.filter((x) => x.shift_id === sh.id), (x) => x.total_amount);
    const liveExpenses = sum(expenses.filter((x) => x.shift_id === sh.id), (x) => x.amount);
    return {
      id: sh.id,
      closed,
      sales: closed && sh.total_sales != null ? n(sh.total_sales) : liveSales,
      expenses: closed && sh.total_expenses != null ? n(sh.total_expenses) : liveExpenses,
      openingCash: n(sh.opening_cash),
      expectedCash: closed && sh.expected_cash != null ? n(sh.expected_cash) : null,
      actualCash: closed && sh.actual_cash != null ? n(sh.actual_cash) : null,
      variance: closed && sh.variance != null ? n(sh.variance) : null,
    };
  });

  return {
    totalSales: s.total,
    invoiceCount: sales.length,
    avgInvoice: sales.length > 0 ? s.total / sales.length : 0,
    cashSales: s.cash, visaSales: s.visa, instapaySales: s.instapay, vodafoneSales: s.vodafone, otherSales: s.other,
    returnsTotal: r.total,
    returnsCash: r.cash, returnsVisa: r.visa, returnsInstapay: r.instapay, returnsVodafone: r.vodafone, returnsOther: r.other,
    netSales,
    discountTotal: sum(sales, (x) => x.discount_amount),
    taxTotal: sum(sales, (x) => x.tax_amount),
    serviceTotal: sum(sales, (x) => x.service_amount),
    deliveryTotal: sum(sales, (x) => x.delivery_fee),
    expensesTotal,
    netAfterExpenses: netSales - expensesTotal,
    openingCash, expectedCash, actualCash, variance,
    orderTypes: Array.from(orderTypeMap.values()).sort((a, b) => b.total - a.total),
    perShift,
  };
}

/** Sort coded master data (CAT_001, DEP_002 ...) by code; rows without a code go last, by name. */
export function sortByCode<T extends { code?: string | null; name?: string | null }>(rows: T[] | null | undefined): T[] {
  return [...(rows ?? [])].sort((a, b) => {
    if (a.code && b.code) return a.code.localeCompare(b.code, "en", { numeric: true }) || (a.name ?? "").localeCompare(b.name ?? "", "ar");
    if (a.code) return -1;
    if (b.code) return 1;
    return (a.name ?? "").localeCompare(b.name ?? "", "ar");
  });
}
