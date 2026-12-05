import { describe, it, expect } from "vitest";
import { canAccess, getEntryPage, JOB_ROLE_PRESETS } from "./userAccess";

const user = (permissions: string[], status = "نشط") => ({ isAdmin: false, isOwner: false, profile: { permissions, status } });
describe("explicit user page access", () => {
  it("cashier with only POS cannot open dashboard", () => {
    expect(canAccess(user(["pos"]), "dashboard")).toBe(false);
    expect(canAccess(user(["pos"]), "pos")).toBe(true);
    expect(getEntryPage(user(["pos"]))).toBe("/pos/screen");
  });
  it("dashboard is accessible only when explicitly assigned", () => {
    expect(canAccess(user(["dashboard"]), "dashboard")).toBe(true);
    expect(canAccess(user([]), "dashboard")).toBe(false);
  });
  it("an account with no pages receives a non-looping denied destination", () => {
    expect(getEntryPage(user([]))).toBe("/access-denied");
  });
  it("suspended users cannot access assigned pages or dashboard", () => {
    expect(canAccess(user(["pos", "dashboard"], "موقف"), "dashboard")).toBe(false);
    expect(canAccess(user(["pos"], "موقف"), "pos")).toBe(false);
  });
  it("cashier preset grants exactly POS and does not depend on title matching", () => {
    expect(JOB_ROLE_PRESETS.find((p) => p.name === "كاشير")?.permissions).toEqual(["pos"]);
  });
  it("templates never grant system admin or owner privileges", () => {
    for (const preset of JOB_ROLE_PRESETS) {
      expect(preset.permissions).not.toContain("admin");
      expect(preset.permissions).not.toContain("owner");
    }
  });
});