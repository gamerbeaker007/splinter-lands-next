import {
  buildDecPowerPlan,
  regionDecFromOverview,
  regionStakedDecFrom,
} from "@/lib/shared/decPower";
import type {
  SplProductionOverviewRegion,
  SplRegionOverviewData,
} from "@/types/spl/landManager";
import { describe, expect, it } from "vitest";

const region = (
  n: number,
  required: number,
  staked: number
): SplProductionOverviewRegion =>
  ({
    region_uid: `R-${n}`,
    region_number: n,
    plots_owned: 1,
    dark_energy_required: required,
    dark_energy_staked: staked,
  }) as SplProductionOverviewRegion;

describe("worksite DEC power planning", () => {
  it("plans every region on its own gap, without netting across regions", () => {
    // R62 is under construction (0 in use) and still needs its 100,000 DEC;
    // R2's 15,000 over-stake does not power R62.
    const staked = regionStakedDecFrom([
      region(62, 100_000, 0),
      region(2, 100, 15_100),
    ]);

    expect(staked.totalRequired).toBe(100_100);
    expect(buildDecPowerPlan("up", staked)).toEqual({
      items: [expect.objectContaining({ region_number: 62, amount: 100_000 })],
      total_dec: 100_000,
    });
    expect(buildDecPowerPlan("down", staked)).toEqual({
      items: [expect.objectContaining({ region_number: 2, amount: 15_000 })],
      total_dec: 15_000,
    });
  });

  it("rounds stake up and unstake down", () => {
    const staked = regionStakedDecFrom([
      region(1, 100, 89.5),
      region(2, 100, 110.5),
    ]);
    expect(buildDecPowerPlan("up", staked).total_dec).toBe(11);
    expect(buildDecPowerPlan("down", staked).total_dec).toBe(10);
  });

  it("limits rows to the selected regions", () => {
    const staked = regionStakedDecFrom(
      [region(1, 100, 0), region(2, 50, 50)],
      [2]
    );
    expect(staked.regions.map((r) => r.region_number)).toEqual([2]);
    expect(buildDecPowerPlan("up", staked).total_dec).toBe(0);
  });
});

describe("regionDecFromOverview", () => {
  it("maps a region overview to the production overview's DEC row", () => {
    // Live values (vugtis R12): staked 100,000, of which 60,000 required.
    const overview = {
      uid: "R-12",
      region_number: 12,
      plots: [{}, {}],
      darkEnergy: {
        total_dark_energy: 100_000,
        total_dark_energy_in_use: 60_000,
        dark_energy_required: 60_000,
      },
    } as unknown as SplRegionOverviewData;
    expect(regionDecFromOverview(overview)).toEqual({
      region_number: 12,
      region_uid: "R-12",
      total_plot_count: 2,
      dec_stake_needed: 60_000,
      dec_stake_in_use: 100_000,
    });
  });
});
