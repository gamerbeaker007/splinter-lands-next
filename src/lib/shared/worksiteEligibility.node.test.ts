import type { DeedComplete } from "@/types/deed";
import { describe, expect, it } from "vitest";
import { worksiteConstructionOpName } from "@/types/planner";
import { staticallyAllowedWorksites } from "./worksiteEligibility";

const deed = (overrides: Partial<DeedComplete>) =>
  ({ plot_status: "natural", deed_type: null, ...overrides }) as DeedComplete;

describe("selectable worksites", () => {
  it("no longer offers Research Hut or Aura Lab", () => {
    for (const plot_status of ["natural", "magical", "occupied"]) {
      const options = staticallyAllowedWorksites(deed({ plot_status }));
      expect(options).not.toContain("Research Hut");
      expect(options).not.toContain("Aura Lab");
    }
  });

  it("keeps the terrain rule for the base worksites", () => {
    expect(staticallyAllowedWorksites(deed({ deed_type: "Forest" }))).toEqual([
      "Logging Camp",
      "Shard Mine",
    ]);
  });

  it("offers nothing on a mythic plot", () => {
    expect(
      staticallyAllowedWorksites(deed({ plot_status: "kingdom" }))
    ).toEqual([]);
  });

  it("offers the magical worksite of the plot's element only", () => {
    const options = staticallyAllowedWorksites(
      deed({ plot_status: "magical", magic_type: "Fire", deed_type: "Forest" })
    );
    expect(options).toEqual(["Logging Camp", "Shard Mine", "Ember Forge"]);
    expect(
      staticallyAllowedWorksites(
        deed({ plot_status: "magical", magic_type: "water" })
      )
    ).toContain("Storm Voltaic");
  });

  it("offers the Outpost on occupied plots only", () => {
    expect(
      staticallyAllowedWorksites(deed({ plot_status: "occupied" }))
    ).toContain("Outpost");
    expect(
      staticallyAllowedWorksites(deed({ plot_status: "natural" }))
    ).not.toContain("Outpost");
  });

  it("builds magical worksites with SPL's construction op names", () => {
    expect(worksiteConstructionOpName["Sky Nimbus"]).toBe(
      "worksite_virtulium_construction"
    );
    expect(worksiteConstructionOpName["Outpost"]).toBe(
      "worksite_essence_construction"
    );
  });
});
