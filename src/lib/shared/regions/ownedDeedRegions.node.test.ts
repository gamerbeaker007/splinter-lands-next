import { ownedLandManagerRegionsFrom } from "@/lib/shared/regions/ownedDeedRegions";
import type { RegionOption } from "@/lib/shared/regions/regionOptions";
import type { SplOwnedDeedRegion } from "@/types/spl/landManager";
import { describe, expect, it } from "vitest";

describe("owned deed region options", () => {
  it("combines owned plot counts with region labels", () => {
    const owned: SplOwnedDeedRegion[] = [{ uid: "PR-PNW-4", count: 12 }];
    const metadata: RegionOption[] = [
      { uid: "PR-PNW-4", number: 4, name: "Viritas" },
    ];

    expect(ownedLandManagerRegionsFrom(owned, metadata)).toEqual([
      {
        region_uid: "PR-PNW-4",
        region_number: 4,
        name: "Viritas",
        plots_owned: 12,
      },
    ]);
  });

  it("fails explicitly if owned region metadata is unavailable", () => {
    expect(() =>
      ownedLandManagerRegionsFrom([{ uid: "PR-PNW-4", count: 12 }], [])
    ).toThrow("Missing metadata for owned region PR-PNW-4");
  });
});
