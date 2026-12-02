import { describe, expect, it } from "vitest";
import {
  isPlannerWorksite,
  isPlannerWorksiteAllowed,
  plannerWorksiteTypeOptions,
  resourceWorksiteMap,
} from "@/types/planner";

describe("planner worksites", () => {
  it("offers the magical worksites and the Outpost, not Research Hut / Aura Lab", () => {
    for (const name of ["Sky Nimbus", "Ember Forge", "Outpost"])
      expect(plannerWorksiteTypeOptions).toContain(name);
    expect(isPlannerWorksite("Research Hut")).toBe(false);
    expect(resourceWorksiteMap["Sky Nimbus"]).toBe("VIRTULIUM");
    expect(resourceWorksiteMap["Outpost"]).toBe("ESSENCE");
  });

  it("allows a magical worksite only on a magical plot of its element", () => {
    expect(
      isPlannerWorksiteAllowed("Sky Nimbus", "plains", "magical", "life")
    ).toBe(true);
    expect(
      isPlannerWorksiteAllowed("Sky Nimbus", "plains", "magical", "fire")
    ).toBe(false);
    expect(
      isPlannerWorksiteAllowed("Sky Nimbus", "plains", "natural", "life")
    ).toBe(false);
  });

  it("allows the Outpost only on an occupied plot", () => {
    expect(isPlannerWorksiteAllowed("Outpost", "plains", "occupied")).toBe(
      true
    );
    expect(isPlannerWorksiteAllowed("Outpost", "plains", "natural")).toBe(
      false
    );
  });

  it("keeps the fort and terrain rules", () => {
    expect(isPlannerWorksiteAllowed("KEEP", "plains", "kingdom")).toBe(true);
    expect(isPlannerWorksiteAllowed("Grain Farm", "plains", "kingdom")).toBe(
      false
    );
    expect(isPlannerWorksiteAllowed("Grain Farm", "plains", "natural")).toBe(
      true
    );
    expect(isPlannerWorksiteAllowed("Grain Farm", "desert", "natural")).toBe(
      false
    );
  });
});
