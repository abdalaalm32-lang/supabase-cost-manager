import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useScopedLocalStorage } from "./useScopedLocalStorage";

describe("scoped P&L expense persistence", () => {
  beforeEach(() => localStorage.clear());
  it("restores an expense after leaving and returning without wiping the saved value", () => {
    const first = renderHook(() => useScopedLocalStorage("warehouse-company-a", [] as { name: string; amount: number }[]));
    act(() => first.result.current[1]([{ name: "rent", amount: 200 }]));
    first.unmount();
    const second = renderHook(() => useScopedLocalStorage("warehouse-company-a", [] as { name: string; amount: number }[]));
    expect(second.result.current[0]).toEqual([{ name: "rent", amount: 200 }]);
    expect(JSON.parse(localStorage.getItem("warehouse-company-a") ?? "[]")).toEqual([{ name: "rent", amount: 200 }]);
  });
  it("does not overwrite another warehouse when changing scope", async () => {
    localStorage.setItem("a", JSON.stringify([{ name: "rent", amount: 200 }]));
    localStorage.setItem("b", JSON.stringify([{ name: "power", amount: 400 }]));
    const hook = renderHook(({ scope }) => useScopedLocalStorage(scope, []), { initialProps: { scope: "a" } });
    hook.rerender({ scope: "b" });
    await waitFor(() => expect(hook.result.current[0]).toEqual([{ name: "power", amount: 400 }]));
    expect(JSON.parse(localStorage.getItem("a") ?? "[]")).toEqual([{ name: "rent", amount: 200 }]);
    expect(JSON.parse(localStorage.getItem("b") ?? "[]")).toEqual([{ name: "power", amount: 400 }]);
  });
  it("waits for the company to load before saving", () => {
    localStorage.setItem("company", JSON.stringify([{ amount: 200 }]));
    const hook = renderHook(({ scope }) => useScopedLocalStorage(scope, []), { initialProps: { scope: null as string | null } });
    hook.rerender({ scope: "company" });
    expect(hook.result.current[0]).toEqual([{ amount: 200 }]);
    expect(localStorage.getItem("company")).toBe('[{"amount":200}]');
  });
});
