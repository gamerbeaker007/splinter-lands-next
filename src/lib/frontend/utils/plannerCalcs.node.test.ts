import { describe, expect, it } from "vitest";
import { PlotPlannerData } from "@/types/planner";
import { RegionTax } from "@/types/regionTax";
import { TRADE_HUB_FEE } from "@/lib/shared/statics";
import {
  calcCaptureRate,
  calcPlannerProductionInfo,
  calcProductionInfo,
} from "./plannerCalcs";

const plot = (patch: Partial<PlotPlannerData>): PlotPlannerData => ({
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
  ...patch,
});

const sell = (amount: number, price: number) => amount * price * TRADE_HUB_FEE;

describe("calcCaptureRate", () => {
  it("calculates a castle's share of the 10% tax from its production power", () => {
    // 50,000 PP captures 5/6 of the castle's 2.5% of gross production.
    expect(calcCaptureRate("CASTLE", 50_000)).toBeCloseTo(0.25 * (5 / 6));
    expect(calcCaptureRate("CASTLE", 0)).toBe(0);
  });

  it("keeps the existing keep share", () => {
    expect(calcCaptureRate("KEEP", 50_000)).toBeCloseTo(0.5 * (10 / 11));
  });
});

describe("ore mine projection", () => {
  it("reports total ore without claiming an iron amount or DEC value", () => {
    const result = calcProductionInfo(
      1000,
      100000,
      plot({}),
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

describe("calcPlannerProductionInfo", () => {
  it("splits ore into the individual ores (min case) after tax and prices them", () => {
    const prices = { GRAIN: 1, IRON: 2, TIN: 4 };
    // 0 base PP: 90% iron, 10% tin. 100k boosted PP mints 50 ore, 45 after tax.
    const result = calcPlannerProductionInfo(
      0,
      100_000,
      plot({}),
      prices,
      1,
      null,
      null
    );
    expect(result.produce.map((r) => r.resource)).toEqual(["IRON", "TIN"]);
    expect(result.produce[0].amount).toBeCloseTo(40.5);
    expect(result.produce[1].amount).toBeCloseTo(4.5);
    expect(result.netDEC).toBeCloseTo(sell(40.5, 2) + sell(4.5, 4));
  });

  it("takes the 10% tax off worksite production and Net DEC", () => {
    const result = calcPlannerProductionInfo(
      1000,
      1000,
      plot({ deedType: "plains", worksiteType: "Grain Farm" }),
      { GRAIN: 1 },
      1,
      null,
      null
    );
    // 1000 PP × 0.02 = 20 GRAIN, 18 after tax; grain cost 1000 × 0.01 = 10.
    expect(result.produce).toEqual([
      expect.objectContaining({ resource: "GRAIN", amount: 18 }),
    ]);
    expect(result.netDEC).toBeCloseTo(sell(18, 1) - sell(10, 1));
  });

  it("simulates a magical worksite at its mint rate, consuming grain only", () => {
    const result = calcPlannerProductionInfo(
      1000,
      2000,
      plot({
        plotStatus: "magical",
        magicType: "life",
        worksiteType: "Sky Nimbus",
      }),
      { GRAIN: 1, VIRTULIUM: 3 },
      1,
      null,
      null
    );
    // 2000 PP × 0.001 = 2 VIRTULIUM, 1.8 after tax.
    expect(result.produce).toEqual([
      expect.objectContaining({ resource: "VIRTULIUM", amount: 1.8 }),
    ]);
    expect(result.consume.map((r) => r.resource)).toEqual(["GRAIN"]);
  });

  it("adds the TRIFOIL a keep or castle mints to its tax income", () => {
    const regionTax = [
      {
        castleOwner: { regionNumber: 1 },
        resourceRewardsPerHour: { GRAIN: 100 },
        perTract: { "1": { resourceRewardsPerHour: { GRAIN: 50 } } },
      },
    ] as unknown as RegionTax[];
    const prices = { GRAIN: 1, TRIFOIL: 10 };
    const keep = calcPlannerProductionInfo(
      1000,
      10_000,
      plot({ plotStatus: "kingdom", worksiteType: "KEEP" }),
      prices,
      1,
      regionTax,
      0.5
    );
    // KEEP: 10k PP × 0.0001 = 1 TRIFOIL; tax 50 × 10% × 0.5 = 2.5 GRAIN.
    expect(keep.produce[0]).toEqual(
      expect.objectContaining({ resource: "TRIFOIL", amount: 1 })
    );
    expect(keep.produce[1]).toEqual(
      expect.objectContaining({ resource: "GRAIN", amount: 2.5 })
    );
    expect(keep.netDEC).toBeCloseTo(sell(1, 10) + sell(2.5, 1));

    const castle = calcPlannerProductionInfo(
      1000,
      10_000,
      plot({ plotStatus: "kingdom", worksiteType: "CASTLE" }),
      prices,
      1,
      regionTax,
      0.5
    );
    expect(castle.produce[0]).toEqual(
      expect.objectContaining({ resource: "TRIFOIL", amount: 2 })
    );
  });
});
