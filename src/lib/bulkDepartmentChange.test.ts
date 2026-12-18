import { describe, it, expect } from "vitest";
import { planBulkDepartmentChange } from "./bulkDepartmentChange";

const items = [
  { id: "i1", department_id: "kitchen" },
  { id: "i2", department_id: "bar" },
  { id: "i3", department_id: null },
];
const links = [
  { stock_item_id: "i1", department_id: "kitchen" },
  { stock_item_id: "i2", department_id: "bar" },
  { stock_item_id: "i2", department_id: "kitchen" },
];

describe("planBulkDepartmentChange", () => {
  it("replace moves every selected item to the chosen department only", () => {
    const plan = planBulkDepartmentChange({ items, links, departmentIds: ["bar"], mode: "replace" });
    expect(plan.linksToAdd).toEqual([
      { stock_item_id: "i1", department_id: "bar" },
      { stock_item_id: "i3", department_id: "bar" },
    ]);
    expect(plan.itemIdsToClean).toEqual(["i1", "i2"]);
    expect(plan.itemIdsToSetPrimary).toEqual(["i1", "i3"]);
    expect(plan.primaryDepartmentId).toBe("bar");
  });

  it("append keeps current departments and only fills a missing main department", () => {
    const plan = planBulkDepartmentChange({ items, links, departmentIds: ["bar"], mode: "append" });
    expect(plan.linksToAdd).toEqual([
      { stock_item_id: "i1", department_id: "bar" },
      { stock_item_id: "i3", department_id: "bar" },
    ]);
    expect(plan.itemIdsToClean).toEqual([]);
    expect(plan.itemIdsToSetPrimary).toEqual(["i3"]);
  });

  it("does nothing without a chosen department", () => {
    const plan = planBulkDepartmentChange({ items, links, departmentIds: [], mode: "replace" });
    expect(plan.linksToAdd).toEqual([]);
    expect(plan.itemIdsToClean).toEqual([]);
    expect(plan.itemIdsToSetPrimary).toEqual([]);
  });
});
