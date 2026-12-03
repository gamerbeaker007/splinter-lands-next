import { buildDecPowerPlan, regionStakedDecFrom } from "@/lib/shared/decPower";
import type { SplProductionOverviewRegion } from "@/types/spl/landManager";
import { describe, expect, it } from "vitest";

describe("worksite DEC power planning", () => {
  it("uses the global worksite pool even when regional stake temporarily reads zero", () => {
    const regions = [
      {
        region_uid: "region",
        region_number: 1,
        plots_owned: 1,
        dark_energy_required: 50_000,
        dark_energy_staked: 0,
      },
    ] as SplProductionOverviewRegion[];
    const staked = regionStakedDecFrom(regions, null, 50_000);

    expect(staked.totalStaked).toBe(50_000);
    expect(buildDecPowerPlan("up", staked).total_dec).toBe(0);
    expect(buildDecPowerPlan("down", staked).total_dec).toBe(0);
    expect(regionStakedDecFrom(regions, [1], 50_000).totalStaked).toBe(0);
  });
});
