import { format } from "date-fns";

/**
 * End-of-day cutoff that decides which completed stocktakes may act as the
 * balance baseline. With no "as of" date the current balance uses today, so a
 * stocktake dated in the future (e.g. an end-of-month count entered early)
 * cannot freeze the balance and hide later sales, waste or transfers.
 */
export function getStocktakeBaselineCutoff(asOfDate?: string | null, now: Date = new Date()): string {
  return `${asOfDate || format(now, "yyyy-MM-dd")}T23:59:59.999Z`;
}
