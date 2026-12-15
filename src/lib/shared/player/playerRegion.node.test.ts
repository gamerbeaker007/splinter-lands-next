import { oreSplitMinCase } from "@/lib/shared/oreSplit";
import {
  processPlayerRegionInformation,
  processPlayerTaxIncome,
} from "@/lib/shared/player/playerRegion";
import type { DeedComplete } from "@/types/deed";
import { describe, expect, it } from "vitest";

describe("player region overview", () => {
  it("splits an ore mine into the estimated ores at the plot's base PP", () => {
    const deed = {
      region_uid: "R1",
      structure_type: "Ore Mine",
      worksiteDetail: {
        token_symbol: "IRON",
        rewards_per_hour: 100,
        site_efficiency: 1,
      },
      stakingDetail: { total_base_pp_after_cap: 100_000 },
    } as DeedComplete;
    const result = processPlayerRegionInformation([deed], {}, false, false);
    const production = result.regionSummary[0].production;
    for (const [ore, share] of Object.entries(oreSplitMinCase(100_000))) {
      expect(production[ore]).toBeCloseTo(100 * share);
    }
    // The mixed total is kept alongside, without a DEC value.
    expect(production.ORE).toBe(100);
    expect(result.totals.resourceCounts).toMatchObject({ ORE: 1 });

    const prices = { IRON: 1, TIN: 2, COPPER: 3, RHODIUM: 4, VANADIUM: 5 };
    const priced = processPlayerRegionInformation([deed], prices, false, false);
    for (const [ore, share] of Object.entries(oreSplitMinCase(100_000))) {
      expect(priced.totals.dec[ore]).toBeCloseTo(
        100 * share * prices[ore as keyof typeof prices]
      );
    }
  });

  it("counts the untaxed TRIFOIL a Keep/Castle mints", () => {
    const keep = {
      region_uid: "R1",
      structure_type: "KEEP",
      worksiteDetail: {
        token_symbol: "TAX",
        worksite_type: "KEEP",
        rewards_per_hour: 14.025,
      },
      stakingDetail: { total_base_pp_after_cap: 85_000 },
    } as DeedComplete;
    const result = processPlayerRegionInformation([keep], {}, true, false);
    expect(result.regionSummary[0].production.TRIFOIL).toBeCloseTo(14.025);
    expect(result.regionSummary[0].consumption.GRAIN ?? 0).toBe(0);
    expect(result.totals.resourceCounts).toMatchObject({ TRIFOIL: 1 });
  });

  it("taxes ore as the estimated ores", () => {
    const mine = {
      region_uid: "R1",
      region_number: 1,
      tract_number: 1,
      structure_type: "Ore Mine",
      worksiteDetail: {
        token_symbol: "IRON",
        worksite_type: "Ore Mine",
        rewards_per_hour: 100,
      },
      stakingDetail: { total_base_pp_after_cap: 0 },
    } as DeedComplete;
    const keep = {
      region_uid: "R1",
      region_number: 1,
      tract_number: 1,
      worksiteDetail: {
        token_symbol: "TAX",
        worksite_type: "KEEP",
        captured_tax_rate: 0.5,
        rewards_per_hour: 3,
      },
    } as DeedComplete;
    const [tax] = processPlayerTaxIncome([keep], [mine, keep], {});
    const tokens = tax.resources.map((r) => r.token);
    expect(tokens).toEqual(expect.arrayContaining(["IRON", "TIN"]));
    expect(tokens).not.toContain("TAX");
    const iron = tax.resources.find((r) => r.token === "IRON")!;
    expect(Number(iron.total_rewards_per_hour)).toBeCloseTo(
      100 * oreSplitMinCase(0).IRON
    );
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
