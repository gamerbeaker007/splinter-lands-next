import { describe, expect, it, vi } from "vitest";
import { DeedComplete } from "@/types/deed";

vi.mock("../api/internal/deed-data", () => ({
  getCachedRegionDataSSR: vi.fn(),
}));
vi.mock("../api/spl/spl-land-api", () => ({ fetchTaxes: vi.fn() }));

import { getCachedRegionDataSSR } from "../api/internal/deed-data";
import { getAvailableFilterValues } from "./regionService";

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
