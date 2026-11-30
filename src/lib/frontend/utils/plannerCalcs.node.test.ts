import { describe, expect, it } from "vitest";
import { PlotPlannerData } from "@/types/planner";
import { calcProductionInfo } from "./plannerCalcs";

describe("ore mine projection", () => {
  it("reports total ore without claiming an iron amount or DEC value", () => {
    const plot: PlotPlannerData = {
      plotRarity: "common",
      plotStatus: "natural",
      deedType: "mountain",
      magicType: "",
      title: "none",
      totem: "none",
      runi: "none",
      worksiteType: "Ore Mine",
      regionNumber: 1,
      tractNumber: 1,
      cardInput: [],
    };

    const result = calcProductionInfo(
      1000,
      100000,
      plot,
      { GRAIN: 1, IRON: 50 },
      1,
      null,
      null
    );
    expect(result.resource).toBe("ORE");
    expect(result.produce).toEqual([{ resource: "ORE", amount: 50 }]);
    expect(result.netDEC).toBeNull();
    expect(result.consume).toEqual([
      expect.objectContaining({ resource: "GRAIN", amount: 10 }),
    ]);
  });
});
