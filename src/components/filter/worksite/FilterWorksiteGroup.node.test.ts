import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/frontend/context/FilterContext", () => ({
  useFilters: vi.fn(),
}));

import { worksiteFilterRank } from "./FilterWorksiteGroup";

describe("worksite filter order", () => {
  it("lists keep, castle and construction last, the rest unchanged", () => {
    const options = [
      "Botanical Garden",
      "CASTLE",
      "Construction",
      "Ember Forge",
      "Grain Farm",
      "KEEP",
      "Logging Camp",
      "Ore Mine",
      "Outpost",
      "Quarry",
      "Shard Mine",
    ];
    const sorted = [...options].sort(
      (a, b) => worksiteFilterRank(a) - worksiteFilterRank(b)
    );
    expect(sorted).toEqual([
      "Grain Farm",
      "Logging Camp",
      "Ore Mine",
      "Quarry",
      "Shard Mine",
      "Botanical Garden",
      "Ember Forge",
      "Outpost",
      "KEEP",
      "CASTLE",
      "Construction",
    ]);
  });
});
