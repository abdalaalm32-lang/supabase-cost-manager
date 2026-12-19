export type StandardCostFilter = "all" | "with" | "without";

export function matchesStandardCost(cost: number | string | null | undefined, filter: StandardCostFilter): boolean {
  const value = Number(cost ?? 0);
  const hasCost = Number.isFinite(value) && value > 0;
  return filter === "all" || (filter === "with" ? hasCost : !hasCost);
}