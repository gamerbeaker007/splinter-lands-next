import { describe, expect, it } from "vitest";
import { plannerWorksiteTypeOptions } from "@/types/planner";
import { PlaygroundDeed } from "@/types/playground";
import { calculateSummary } from "./calculatedSummary";

const deed: PlaygroundDeed = {
  deed_uid: "deed",
  region_number: 1,
  tract_number: 1,
  plot_number: 1,
  plot_id: 1,
  rarity: "common",
  plotStatus: "magical",
  magicType: "fire",
  resource: "AURA",
  deedType: "caldera",
  worksiteType: "Aura Lab",
  basePP: 0,
  boostedPP: 0,
  isConstruction: false,
  runi: null,
  titleTier: null,
  totemTier: null,
  worker1Uid: null,
  worker2Uid: null,
  worker3Uid: null,
  worker4Uid: null,
  worker5Uid: null,
};

describe("legacy planner worksites", () => {
  it("keeps saved plots but excludes their production and marks them unavailable", () => {
    const summary = calculateSummary([deed], {}, 1);
    expect(summary.unsupportedWorksites).toBe(1);
    expect(summary.totalNetDEC).toBe(0);
    expect(deed.worksiteType).toBe("Aura Lab");
    expect(plannerWorksiteTypeOptions).not.toContain("Aura Lab");
    expect(plannerWorksiteTypeOptions).not.toContain("Research Hut");
  });

  it("counts mixed ore as ORE and leaves its total DEC unavailable", () => {
    const oreDeed: PlaygroundDeed = {
      ...deed,
      resource: "IRON",
      worksiteType: "Ore Mine",
      plotStatus: "natural",
      magicType: null,
      runi: "regular",
    };
    const summary = calculateSummary([oreDeed], {}, 1);
    expect(summary.perResource.ORE.produced).toBeGreaterThan(0);
    expect(summary.perResource.IRON.produced).toBe(0);
    expect(summary.totalNetDEC).toBeNull();
    expect(summary.unsupportedWorksites).toBe(0);
  });
});
