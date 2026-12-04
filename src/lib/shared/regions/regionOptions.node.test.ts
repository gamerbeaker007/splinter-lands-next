import {
  findRegionOption,
  matchRegionOptions,
  regionOptionsFromDeeds,
  type RegionOption,
} from "@/lib/shared/regions/regionOptions";
import { describe, expect, it } from "vitest";

const regions: RegionOption[] = [
  { uid: "PR-PNW-4", number: 4, name: "Viritas" },
  { uid: "PR-PNW-7", number: 7, name: "Viritas" },
  { uid: "PR-BRL-70", number: 70, name: "Barrens" },
  { uid: "PR-BRL-17", number: 17, name: "Barrens" },
];

describe("region options", () => {
  it("matches a bare number to that region only", () => {
    expect(matchRegionOptions(regions, "70").map((r) => r.number)).toEqual([
      70,
    ]);
    expect(matchRegionOptions(regions, " 7 ").map((r) => r.number)).toEqual([
      7,
    ]);
  });

  it("matches uid or name text otherwise", () => {
    expect(
      matchRegionOptions(regions, "pr-pnw-4").map((r) => r.number)
    ).toEqual([4]);
    expect(matchRegionOptions(regions, "barr").map((r) => r.number)).toEqual([
      70, 17,
    ]);
    expect(matchRegionOptions(regions, "")).toHaveLength(4);
  });

  it("resolves a URL value by number or exact uid", () => {
    expect(findRegionOption(regions, "70")?.uid).toBe("PR-BRL-70");
    expect(findRegionOption(regions, "pr-pnw-4")?.number).toBe(4);
    expect(findRegionOption(regions, "PR-PNW")).toBeNull();
    expect(findRegionOption(regions, null)).toBeNull();
  });

  it("builds a sorted distinct list from deeds", () => {
    expect(
      regionOptionsFromDeeds([
        { region_uid: "PR-BRL-70", region_number: 70, region_name: "Barrens" },
        { region_uid: "PR-PNW-4", region_number: 4, region_name: "Viritas" },
        { region_uid: "PR-PNW-4", region_number: 4, region_name: "Viritas" },
        { region_uid: null, region_number: 9, region_name: null },
      ]).map((r) => r.number)
    ).toEqual([4, 70]);
  });
});
