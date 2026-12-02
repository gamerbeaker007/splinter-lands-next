import { describe, expect, it, vi } from "vitest";
import { DeedComplete } from "@/types/deed";

vi.mock("../api/internal/deed-data", () => ({
  getCachedRegionDataSSR: vi.fn(),
}));
vi.mock("../api/spl/spl-land-api", () => ({ fetchTaxes: vi.fn() }));

import { getCachedRegionDataSSR } from "../api/internal/deed-data";
import { getAvailableFilterValues } from "./regionService";

describe("available worksite filters", () => {
  it("uses worksite details, keeps legacy names, and separates buildings", async () => {
    const deeds = [
      {
        player: "alice",
        worksite_type: null,
        worksiteDetail: { worksite_type: "KEEP" },
      },
      {
        player: "alice",
        worksite_type: null,
        worksiteDetail: { worksite_type: "Ore Mine" },
      },
      { player: "alice", worksite_type: "Quarry", worksiteDetail: null },
      {
        player: "alice",
        building_type: "mill",
        worksite_type: null,
        worksiteDetail: null,
      },
      { player: "alice", worksite_type: null, worksiteDetail: null },
      {
        player: "bob",
        worksite_type: null,
        worksiteDetail: { worksite_type: "CASTLE" },
      },
    ] as DeedComplete[];
    vi.mocked(getCachedRegionDataSSR).mockResolvedValue(deeds);

    const options = await getAvailableFilterValues("alice");
    expect(options.filter_worksites).toEqual(["KEEP", "Ore Mine", "Quarry"]);
    expect(options.filter_buildings).toEqual(["mill"]);
  });
});
