import { describe, expect, it } from "vitest";
import {
  buildingSettingsIssues,
  buildingSettingsWarning,
} from "./building-settings";

const ok = {
  isRentable: false,
  rentPercent: 5,
  minItems: 1,
  maxItems: 10_000,
  maxHours: 2000,
};

describe("building settings (SPL's checks)", () => {
  it("accepts what the SPL site sent for plot 3403", () => {
    expect(buildingSettingsIssues(ok)).toEqual([]);
  });

  // The failed set_building_props on plot 3016 (QA, 2026-12-04).
  it("refuses 20,000 max hours (max is one year)", () => {
    expect(buildingSettingsIssues({ ...ok, maxHours: 20_000 })).toEqual([
      "Max work order hours must be between 24 and 8,760 (one year).",
    ]);
    expect(buildingSettingsIssues({ ...ok, maxHours: 23 })).toHaveLength(1);
    expect(buildingSettingsIssues({ ...ok, maxHours: 8760 })).toEqual([]);
  });

  it("checks rent, item ranges and min ≤ max", () => {
    expect(buildingSettingsIssues({ ...ok, rentPercent: 50.04 })).toEqual([]);
    expect(buildingSettingsIssues({ ...ok, rentPercent: 51 })).toHaveLength(1);
    expect(
      buildingSettingsIssues({ ...ok, minItems: 0, maxItems: 100_001 })
    ).toHaveLength(2);
    expect(
      buildingSettingsIssues({ ...ok, minItems: 500, maxItems: 100 })
    ).toEqual(["Min items can't be greater than max items."]);
  });

  it("warns about renting out for free", () => {
    expect(
      buildingSettingsWarning({ ...ok, isRentable: true, rentPercent: 0 })
    ).toMatch(/free/);
    expect(buildingSettingsWarning({ ...ok, rentPercent: 0 })).toBeNull();
  });
});
