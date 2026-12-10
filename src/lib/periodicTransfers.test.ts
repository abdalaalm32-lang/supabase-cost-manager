import { describe, expect, it } from "vitest";
import { sumPeriodicTransfers } from "./periodicTransfers";

const B = "branch-1";
const W = "warehouse-1";

describe("sumPeriodicTransfers", () => {
  it("adds warehouse transfers received by the branch at cost", () => {
    const r = sumPeriodicTransfers(
      [
        { source_id: W, destination_id: B, total_cost: 1552.5 },
        { source_id: W, destination_id: B, total_cost: 1207.5 },
      ],
      B,
    );
    expect(r).toEqual({ transfersIn: 2760, transfersOut: 0 });
  });

  it("includes transport and loading in received value and deducts outgoing stock cost", () => {
    const r = sumPeriodicTransfers(
      [
        { source_id: W, destination_id: B, total_cost: 199.5, transportation_cost: 200, loading_cost: 10 },
        { source_id: B, destination_id: "branch-2", total_cost: 50, transportation_cost: 20 },
        { source_id: W, destination_id: "branch-2", total_cost: 999 },
        { source_id: B, destination_id: B, total_cost: 70 },
      ],
      B,
    );
    expect(r).toEqual({ transfersIn: 409.5, transfersOut: 50 });
  });

  it("counts nothing for all branches", () => {
    expect(sumPeriodicTransfers([{ source_id: W, destination_id: B, total_cost: 100 }], "all")).toEqual({ transfersIn: 0, transfersOut: 0 });
  });
});
