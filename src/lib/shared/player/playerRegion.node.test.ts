import { processPlayerRegionInformation } from "@/lib/shared/player/playerRegion";
import type { DeedComplete } from "@/types/deed";
import { describe, expect, it } from "vitest";

describe("player region mixed ore", () => {
  it("reports mixed ore separately and leaves its DEC value unavailable", () => {
    const deed = {
      region_uid: "R1",
      structure_type: "Ore Mine",
      worksiteDetail: {
        token_symbol: "IRON",
        rewards_per_hour: 50,
        site_efficiency: 1,
      },
      stakingDetail: { total_base_pp_after_cap: 0 },
    } as DeedComplete;
    const result = processPlayerRegionInformation([deed], {}, false, false);
    expect(result.regionSummary[0].production).toMatchObject({
      ORE: 50,
      IRON: 0,
    });
    expect(result.totals.resourceCounts).toMatchObject({ ORE: 1 });
    expect(result.totals.dec.ORE).toBeNull();
    expect(result.totals.totalDEC).toBeNull();
  });

  it("reports an unavailable total when a produced resource has no price", () => {
    const deed = {
      region_uid: "R1",
      structure_type: "Botanical Garden",
      worksiteDetail: {
        token_symbol: "SEED",
        rewards_per_hour: 10,
        site_efficiency: 1,
      },
      stakingDetail: { total_base_pp_after_cap: 0 },
    } as DeedComplete;
    const result = processPlayerRegionInformation([deed], {}, false, false);
    expect(result.totals.dec.SEED).toBeNull();
    expect(result.totals.totalDEC).toBeNull();
    const priced = processPlayerRegionInformation(
      [deed],
      { SEED: 0.5 },
      false,
      false
    );
    expect(priced.totals.dec.SEED).toBe(5);
    expect(priced.totals.totalDEC).toBe(5);
  });
});
