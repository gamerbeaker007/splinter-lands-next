import { describe, expect, it } from "vitest";
import { oreShareRange, oreSplitMinCase } from "./oreSplit";

const sum = (shares: Record<string, number>) =>
  Object.values(shares).reduce((a, b) => a + b, 0);

describe("oreSplitMinCase", () => {
  it("puts the rarer ores at their baseline minimum at 0 base PP", () => {
    const split = oreSplitMinCase(0);
    expect(split.IRON).toBeCloseTo(0.9);
    expect(split.TIN).toBeCloseTo(0.1);
    expect(split.COPPER).toBe(0);
    expect(split.RHODIUM).toBe(0);
    expect(split.VANADIUM).toBe(0);
    expect(sum(split)).toBeCloseTo(1);
  });

  it("caps Iron at its maximum at 100k base PP and gives the excess to Tin", () => {
    const split = oreSplitMinCase(100_000);
    // Rarer minimums 20 + 5 + 3 + 1 = 29%, Iron would be 71% but max is 70%.
    expect(split.IRON).toBeCloseTo(0.7);
    expect(split.TIN).toBeCloseTo(0.21);
    expect(split.COPPER).toBeCloseTo(0.05);
    expect(split.RHODIUM).toBeCloseTo(0.03);
    expect(split.VANADIUM).toBeCloseTo(0.01);
    expect(sum(split)).toBeCloseTo(1);
  });

  it("interpolates the ranges linearly and stops at 100k base PP", () => {
    const [tinMin, tinMax] = oreShareRange("TIN", 50_000);
    expect(tinMin).toBeCloseTo(0.15);
    expect(tinMax).toBeCloseTo(0.3);
    expect(oreShareRange("VANADIUM", 250_000)).toEqual([0.01, 0.03]);
    const split = oreSplitMinCase(50_000);
    expect(split.TIN).toBeCloseTo(0.15);
    expect(split.COPPER).toBeCloseTo(0.025);
    expect(split.IRON).toBeCloseTo(1 - 0.15 - 0.025 - 0.015 - 0.005);
    expect(sum(split)).toBeCloseTo(1);
  });

  it("keeps every share inside its range", () => {
    for (const pp of [0, 10_000, 40_000, 77_777, 100_000]) {
      for (const [ore, share] of Object.entries(oreSplitMinCase(pp))) {
        const [min, max] = oreShareRange(ore, pp);
        expect(share).toBeGreaterThanOrEqual(min - 1e-9);
        expect(share).toBeLessThanOrEqual(max + 1e-9);
      }
    }
  });

  it("matches the example table (5K / 20K / 50K / 120K base PP)", () => {
    const table: Record<string, [number, number][]> = {
      IRON: [
        [69, 89],
        [66, 86],
        [60, 80],
        [50, 70],
      ],
      TIN: [
        [10.5, 25.5],
        [12, 27],
        [15, 30],
        [20, 35],
      ],
      COPPER: [
        [0.25, 10.25],
        [1, 11],
        [2.5, 12.5],
        [5, 15],
      ],
      RHODIUM: [
        [0.15, 0.5],
        [0.6, 2],
        [1.5, 5],
        [3, 10],
      ],
      VANADIUM: [
        [0.05, 0.15],
        [0.2, 0.6],
        [0.5, 1.5],
        [1, 3],
      ],
    };
    const basePPs = [5_000, 20_000, 50_000, 120_000];
    for (const [ore, ranges] of Object.entries(table)) {
      ranges.forEach(([min, max], i) => {
        const [lo, hi] = oreShareRange(ore, basePPs[i]);
        expect(lo * 100).toBeCloseTo(min);
        expect(hi * 100).toBeCloseTo(max);
      });
    }
  });
});
