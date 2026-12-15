import { describe, expect, it } from "vitest";
import { estimateConstructionSpeedUp } from "./construction-estimate";

describe("construction Time Crystal estimate", () => {
  it("subtracts 10,000 PP per crystal from the current projected duration", () => {
    const nowMs = Date.parse("2026-12-10T00:00:00Z");
    const estimate = estimateConstructionSpeedUp({
      remainingPp: 2_500_000,
      ppPerHour: 7_200,
      projectedEndMs: nowMs + (2_500_000 / 7_200) * 3_600_000,
      nowMs,
      timeCrystals: 2,
      timeCrystalPp: 10_000,
    });

    expect(estimate.hoursLeft).toBeCloseTo(2_500_000 / 7_200);
    expect(estimate.hoursAfterCrystals).toBeCloseTo(2_480_000 / 7_200);
  });

  it("does not estimate less than zero time when crystals cover the remaining PP", () => {
    const estimate = estimateConstructionSpeedUp({
      remainingPp: 15_000,
      ppPerHour: 7_200,
      projectedEndMs: null,
      nowMs: 0,
      timeCrystals: 2,
      timeCrystalPp: 10_000,
    });

    expect(estimate.hoursAfterCrystals).toBe(0);
  });
});
