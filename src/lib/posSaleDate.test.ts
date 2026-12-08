import { describe, expect, it } from "vitest";
import { getPosSaleDateKey, parsePosSaleDate } from "./posSaleDate";

describe("POS selected sale day", () => {
  it("keeps December 10, 2026 after saving a calendar selection as a UTC timestamp", () => {
    const selected = new Date(2026, 11, 10, 0, 0, 0);
    const saved = selected.toISOString();
    expect(getPosSaleDateKey({ date: saved })).toBe("2026-12-10");
  });

  it("uses the chosen sale day instead of the device's creation day", () => {
    expect(getPosSaleDateKey({
      date: new Date(2026, 11, 10).toISOString(),
      created_at: new Date(2026, 11, 8, 9, 45).toISOString(),
    })).toBe("2026-12-10");
  });

  it("restores the selected day when reopening a held or archived invoice", () => {
    const saved = new Date(2026, 11, 10).toISOString();
    const restored = parsePosSaleDate(saved);
    expect(restored.getFullYear()).toBe(2026);
    expect(restored.getMonth()).toBe(11);
    expect(restored.getDate()).toBe(10);
    expect(restored.toISOString()).toBe(saved);
  });

  it("preserves date-only values without converting them from UTC midnight", () => {
    expect(getPosSaleDateKey({ date: "2026-12-10" })).toBe("2026-12-10");
  });

  it("falls back to creation time only when the sale date is missing", () => {
    expect(getPosSaleDateKey({ created_at: new Date(2026, 11, 10).toISOString() })).toBe("2026-12-10");
    expect(getPosSaleDateKey({ date: "invalid" })).toBe("");
  });
});