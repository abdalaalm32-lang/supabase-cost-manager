// UI access is based on authenticated profile permissions, never job-title text.
export interface AccessState {
  isAdmin: boolean;
  isOwner: boolean;
  profile: { status: string; permissions: string[] } | null;
}

export function canAccess(state: AccessState, key: string): boolean {
  if (state.profile && state.profile.status !== "نشط") return false;
  if (state.isAdmin) return true;
  if (!state.profile) return false;
  if (state.isOwner && (key === "settings" || key === "view_pos_stats")) return true;
  return (state.profile.permissions ?? []).includes(key);
}

const ENTRY_PAGES = [
  ["dashboard", "/dashboard"], ["pos", "/pos/screen"],
  ["sales_management", "/pos/invoices"], ["call_center", "/call-center"],
  ["inventory", "/inventory/materials"], ["transfers", "/transfers"],
  ["stocktake", "/stocktake/periodic"], ["recipes", "/recipes/products"],
  ["production", "/production"], ["waste", "/waste"],
  ["purchases", "/purchases/invoices"], ["costing", "/costing"],
  ["variance-analysis", "/variance-analysis"], ["menu-costing", "/menu-costing/analysis"],
  ["menu-engineering", "/menu-engineering"], ["cost-adjustment", "/cost-adjustment"],
  ["pnl", "/pnl"], ["reports", "/reports/inventory-movement"],
  ["settings", "/company-settings/users"],
] as const;

export function getEntryPage(state: AccessState): string {
  return ENTRY_PAGES.find(([key]) => canAccess(state, key))?.[1] ?? "/access-denied";
}

export const JOB_ROLE_PRESETS = [
  { name: "مدير الشركة", permissions: [] as string[] },
  { name: "محاسب تكاليف", permissions: [] as string[] },
  { name: "محاسب مالي", permissions: [] as string[] },
  { name: "مدير فرع", permissions: [] as string[] },
  { name: "كاشير", permissions: ["pos"] },
];