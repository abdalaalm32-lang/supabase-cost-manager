/** Manual instant stock check: book = opening + incoming − recipe consumption of the typed product sales. */
export interface ManualSale { pos_item_id: string; qty: number }
export interface ManualRecipe { menu_item_id: string; recipe_ingredients?: { stock_item_id: string; qty: number | string }[] | null }
export interface ManualStocktakeData {
  method: "manual";
  sales: ManualSale[];
  items: Record<string, { opening: number; incoming: number }>;
}

/** Same unit rule as POS sales: recipe qty ÷ conversion factor × sold count, in stock units. */
export function manualSalesConsumption(
  sales: ManualSale[],
  recipes: ManualRecipe[],
  conversionFactors: Map<string, number>,
) {
  const byProduct = new Map<string, { stock_item_id: string; qty: number | string }[]>();
  for (const recipe of recipes) byProduct.set(recipe.menu_item_id, recipe.recipe_ingredients ?? []);
  const consumption = new Map<string, number>();
  for (const sale of sales) {
    const sold = Number(sale.qty);
    if (!Number.isFinite(sold) || sold <= 0) continue;
    for (const ing of byProduct.get(sale.pos_item_id) ?? []) {
      const factor = conversionFactors.get(ing.stock_item_id) || 1;
      consumption.set(ing.stock_item_id, (consumption.get(ing.stock_item_id) ?? 0) + (Number(ing.qty) / factor) * sold);
    }
  }
  return consumption;
}

export function manualBookQty(opening: number | string, incoming: number | string, consumption: number) {
  return (Number(opening) || 0) + (Number(incoming) || 0) - (Number(consumption) || 0);
}
