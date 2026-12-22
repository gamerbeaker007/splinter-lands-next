import { describe, expect, it } from "vitest";
import { mapBuildingStatic } from "@/lib/shared/buildings/building-static";
import { playerBalanceItems } from "@/lib/shared/buildings/player-balance-items";
import buildingsStatic from "@/lib/shared/fixtures/buildingsStatic.json";
import type { SplBuildingsStaticResponse } from "@/types/spl/buildingsStatic";

const catalog = mapBuildingStatic(
  (buildingsStatic as SplBuildingsStaticResponse).data
);

describe("playerBalanceItems", () => {
  const items = playerBalanceItems(catalog);

  it("lists blueprints with the building that makes them and what they build", () => {
    const blueprint = items.find((item) => item.symbol === "MILL.L2");
    expect(blueprint?.name).toBe("Mill Blueprint (Level 2)");
    expect(blueprint?.usedFor).toEqual(["Constructs Mill level 2"]);
    expect(blueprint?.madeIn.length).toBeGreaterThan(0);
  });

  it("leaves out region resources and the wallet tokens shown elsewhere", () => {
    const symbols = items.map((item) => item.symbol);
    expect(symbols).not.toContain("PLANK");
    expect(symbols).not.toContain("DEC");
    expect(symbols).not.toContain("CINDER");
  });
});
