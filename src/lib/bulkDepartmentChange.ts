/**
 * Plans a bulk change of the department(s) of several stock items at once.
 * Pure planning only: the caller applies the plan (add links, then remove old ones, then set the main department)
 * so an interrupted save can never leave an item without a department.
 */
export type BulkDepartmentMode = "replace" | "append";

export interface DepartmentLink {
  stock_item_id: string;
  department_id: string;
}

export interface BulkDepartmentItem {
  id: string;
  department_id?: string | null;
}

export interface BulkDepartmentPlan {
  /** New item/department links that do not exist yet. */
  linksToAdd: DepartmentLink[];
  /** Items whose links to departments outside the chosen ones must be removed (replace mode only). */
  itemIdsToClean: string[];
  /** Items whose main department must become the first chosen department. */
  itemIdsToSetPrimary: string[];
  primaryDepartmentId: string | null;
}

export function planBulkDepartmentChange(params: {
  items: BulkDepartmentItem[];
  links: DepartmentLink[];
  departmentIds: string[];
  mode: BulkDepartmentMode;
}): BulkDepartmentPlan {
  const departmentIds = Array.from(new Set(params.departmentIds.filter(Boolean)));
  const primaryDepartmentId = departmentIds[0] ?? null;
  if (!primaryDepartmentId || params.items.length === 0) {
    return { linksToAdd: [], itemIdsToClean: [], itemIdsToSetPrimary: [], primaryDepartmentId };
  }

  const chosen = new Set(departmentIds);
  const linksByItem = new Map<string, Set<string>>();
  params.links.forEach((l) => {
    if (!linksByItem.has(l.stock_item_id)) linksByItem.set(l.stock_item_id, new Set());
    linksByItem.get(l.stock_item_id)!.add(l.department_id);
  });

  const linksToAdd: DepartmentLink[] = [];
  const itemIdsToClean: string[] = [];
  const itemIdsToSetPrimary: string[] = [];

  params.items.forEach((item) => {
    const existing = linksByItem.get(item.id) ?? new Set<string>();
    departmentIds.forEach((dId) => {
      if (!existing.has(dId)) linksToAdd.push({ stock_item_id: item.id, department_id: dId });
    });
    if (params.mode === "replace") {
      if (Array.from(existing).some((dId) => !chosen.has(dId))) itemIdsToClean.push(item.id);
      if (item.department_id !== primaryDepartmentId) itemIdsToSetPrimary.push(item.id);
    } else if (!item.department_id) {
      itemIdsToSetPrimary.push(item.id);
    }
  });

  return { linksToAdd, itemIdsToClean, itemIdsToSetPrimary, primaryDepartmentId };
}
