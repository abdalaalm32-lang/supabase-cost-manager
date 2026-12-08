import { format, parseISO } from "date-fns";

/** Interpret persisted timestamps locally, just like the POS date picker. */
export function parsePosSaleDate(raw: string): Date {
  return parseISO(raw);
}

export function getPosSaleDateKey(sale: { date?: string | null; created_at?: string | null }): string {
  const raw = sale.date ?? sale.created_at;
  if (!raw) return "";
  const date = parsePosSaleDate(raw);
  return Number.isNaN(date.getTime()) ? "" : format(date, "yyyy-MM-dd");
}