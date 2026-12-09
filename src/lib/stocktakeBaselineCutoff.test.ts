import { describe, expect, it } from "vitest";
import { getStocktakeBaselineCutoff } from "./stocktakeBaselineCutoff";

describe("getStocktakeBaselineCutoff", () => {
  const today = new Date(2026, 11, 9, 8, 34);

  it("uses today for the current balance so a future stocktake is not the baseline", () => {
    const cutoff = getStocktakeBaselineCutoff(null, today);
    expect(cutoff).toBe("2026-12-09T23:59:59.999Z");
    expect("2026-12-31T23:59:59.999Z" > cutoff).toBe(true); // future count is skipped
    expect("2026-11-30T23:59:59.999Z" > cutoff).toBe(false); // past count is kept
    expect("2026-12-09T23:59:59.999Z" > cutoff).toBe(false); // today's count is kept
  });

  it("uses the chosen date when one is selected", () => {
    expect(getStocktakeBaselineCutoff("2026-11-15", today)).toBe("2026-11-15T23:59:59.999Z");
  });
});
