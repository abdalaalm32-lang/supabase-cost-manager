/** Egyptian cash denominations offered in the POS cash counter, smallest first. */
export const CASH_DENOMINATIONS = [1, 5, 10, 20, 50, 100, 200] as const;

export type CashCounts = Partial<Record<number, number | string>>;

const toCount = (v: number | string | undefined) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Sum of denomination × number of notes; blank, negative or invalid counts are zero. */
export function sumCashCounts(counts: CashCounts): number {
  return CASH_DENOMINATIONS.reduce((sum, d) => sum + d * toCount(counts[d]), 0);
}
