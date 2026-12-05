import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { selectionPermissions } from "./jobRoleSelection";

describe("job role permission selection", () => {
  it("a new cashier template selects POS only", () => {
    expect(selectionPermissions("preset:كاشير", [])).toEqual(["pos"]);
  });
  it("uses saved permissions by role ID even with a different title", () => {
    expect(selectionPermissions("role-id", [{ id: "role-id", name: "Cashier custom", default_permissions: ["pos"] }])).toEqual(["pos"]);
  });
  it("preserves an administrator's configured role defaults", () => {
    expect(selectionPermissions("manager-id", [{ id: "manager-id", name: "مدير الشركة", default_permissions: ["dashboard", "reports"] }])).toEqual(["dashboard", "reports"]);
  });
  it("custom names never infer access from title text", () => {
    expect(selectionPermissions("custom:مدير الشركة", [])).toEqual([]);
  });
});