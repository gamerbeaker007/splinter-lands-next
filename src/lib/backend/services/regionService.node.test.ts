import { describe, expect, it, vi } from "vitest";
import { DeedComplete } from "@/types/deed";

vi.mock("../api/internal/deed-data", () => ({
  getCachedRegionDataSSR: vi.fn(),
}));
vi.mock("../api/spl/spl-land-api", () => ({ fetchTaxes: vi.fn() }));

import { getCachedRegionDataSSR } from "../api/internal/deed-data";
import { oreSplitMinCase } from "@/lib/shared/oreSplit";
import { calculateRegionTax, getAvailableFilterValues } from "./regionService";

describe("available worksite filters", () => {
  it("uses worksite details and separates buildings", async () => {
    const deeds = [
      {
        player: "alice",
        worksiteDetail: { worksite_type: "KEEP" },
      },
      {
        player: "alice",
        worksiteDetail: { worksite_type: "Ore Mine" },
      },
      { player: "alice", worksiteDetail: { worksite_type: "Quarry" } },
      {
        player: "alice",
        building_type: "mill",
        worksiteDetail: null,
      },
      { player: "alice", worksiteDetail: null },
      {
        player: "bob",
        worksiteDetail: { worksite_type: "CASTLE" },
      },
    ] as DeedComplete[];
    vi.mocked(getCachedRegionDataSSR).mockResolvedValue(deeds);

    const options = await getAvailableFilterValues("alice");
    expect(options.filter_worksites).toEqual(["KEEP", "Ore Mine", "Quarry"]);
    expect(options.filter_buildings).toEqual(["mill"]);
  });
});

describe("region tax", () => {
  it("taxes an ore mine as the individual ores, priced per ore", () => {
    const base = { region_uid: "R1", region_number: 1, tract_number: 1 };
    const deeds = [
      {
        ...base,
        plot_number: 1,
        player: "castle",
        worksiteDetail: {
          token_symbol: "TAX",
          worksite_type: "CASTLE",
          captured_tax_rate: 1,
          rewards_per_hour: 5,
        },
      },
      {
        ...base,
        plot_number: 2,
        player: "miner",
        worksiteDetail: {
          token_symbol: "IRON",
          worksite_type: "Ore Mine",
          rewards_per_hour: 100,
        },
        stakingDetail: { total_base_pp_after_cap: 50_000 },
      },
    ] as unknown as DeedComplete[];
    const [region] = calculateRegionTax(deeds, { IRON: 1, TIN: 2 });
    const split = oreSplitMinCase(50_000);

    expect(region.capturedTaxInResource.IRON).toBeCloseTo(10 * split.IRON);
    expect(region.capturedTaxInResource.TIN).toBeCloseTo(10 * split.TIN);
    expect(region.capturedTaxInDEC.TIN).toBeCloseTo(20 * split.TIN);
    expect(region.capturedTaxInResource).not.toHaveProperty("TRIFOIL");
  });
});
