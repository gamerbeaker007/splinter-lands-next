import { describe, expect, it, vi } from "vitest";
import { createDerivedCache, createPeriodCache } from "./derived-cache";

describe("derived cache", () => {
  it("recomputes only when a dependency is a new object", async () => {
    let raw = [1, 2];
    const derive = vi.fn(([rows]: readonly [number[]]) => rows.length);
    const get = createDerivedCache(
      "test-derived",
      async () => [raw] as const,
      derive
    );
    expect(await get()).toBe(2);
    expect(await get()).toBe(2);
    expect(derive).toHaveBeenCalledTimes(1);

    raw = [1, 2, 3]; // the raw cache reloaded
    expect(await get()).toBe(3);
    expect(derive).toHaveBeenCalledTimes(2);
  });

  it("derives each period once per reload", async () => {
    let raw = ["a"];
    const derive = vi.fn(
      ([rows]: readonly [string[]], period: string) => `${period}:${rows}`
    );
    const get = createPeriodCache(
      "test-period",
      async () => [raw] as const,
      derive
    );
    await get("daily");
    await get("monthly");
    await get("daily");
    expect(derive).toHaveBeenCalledTimes(2);

    raw = ["b"];
    expect(await get("daily")).toBe("daily:b");
    expect(derive).toHaveBeenCalledTimes(3);
  });
});
