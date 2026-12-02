/** Completed counts retain their historical cost; editable counts use the site's full-precision WAC. */
export function stocktakeUnitCost(saved: number | string, location: number | undefined, global: number | string | null | undefined, editable: boolean) {
  return editable ? location ?? Number(global ?? 0) : Number(saved);
}
export function stocktakeValue(quantity: number | string, cost: number | string) {
  return Number(quantity) * Number(cost);
}
