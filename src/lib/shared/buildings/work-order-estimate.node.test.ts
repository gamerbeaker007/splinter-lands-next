import {
  estimateWorkOrderTime,
  maxEndDateFor,
  maxUsefulTimeCrystals,
  queueWaitHours,
  workOrderOutput,
  workOrderPp,
} from "@/lib/shared/buildings/work-order-estimate";
import {
  mapWorkOrderCatalog,
  recipesAtLevel,
} from "@/lib/shared/buildings/work-order-catalog";
import { buildPlaceWorkOrderOp } from "@/lib/shared/operations/opBuilders";
import type { SplBuildingWorkOrder } from "@/types/spl/buildingWorkOrders";
import type { SplBuildingStatic } from "@/types/spl/buildingsStatic";
import { describe, expect, it } from "vitest";

const recipe = (symbol: string, pp: number) => ({
  output_symbol: symbol,
  type: "LR" as const,
  pp_required: pp,
  food_required: 5,
  food_symbol: "GRAIN",
  inputs: [{ qty: 10, type: "LR" as const, symbol: "GRAIN" }],
});

const mill: SplBuildingStatic = {
  name: "Mill",
  shorthand: "mill",
  can_specialize: true,
  levels: [
    {
      level: 1,
      construction_pp_required: 0,
      max_queue_size: 3,
      total_base_pp_cap: 20000,
      work_order_pp_boost: 0,
      work_order_pp_discount: 0,
      worker_slots: 10,
      cost_per_biome: [],
      recipes_per_biome: [
        { biome: "Default", recipes: [recipe("BREAD", 400)] },
        { biome: "Tundra", recipes: [recipe("BREAD", 400)] },
      ],
    },
    {
      level: 2,
      construction_pp_required: 0,
      max_queue_size: 4,
      total_base_pp_cap: 40000,
      work_order_pp_boost: 0,
      work_order_pp_discount: -0.1,
      worker_slots: 20,
      cost_per_biome: [],
      recipes_per_biome: [
        { biome: "Default", recipes: [recipe("PIE", 600)] },
        { biome: "Tundra", recipes: [recipe("PIE", 600)] },
      ],
    },
  ],
};

describe("work order catalog", () => {
  const catalog = mapWorkOrderCatalog([mill]);

  it("accumulates recipes by level and reads the discount as a positive fraction", () => {
    expect(
      recipesAtLevel(catalog.mill, "Tundra", 1).map((r) => r.symbol)
    ).toEqual(["BREAD"]);
    expect(
      recipesAtLevel(catalog.mill, "Tundra", 2).map((r) => r.symbol)
    ).toEqual(["BREAD", "PIE"]);
    expect(catalog.mill.levels[1]).toMatchObject({
      maxQueueSize: 4,
      ppDiscount: 0.1,
    });
  });

  it("falls back to the Default biome", () => {
    expect(recipesAtLevel(catalog.mill, "Unknown", 1)).toHaveLength(1);
  });
});

describe("work order estimate", () => {
  // Order 220 on SPL: 50 PIE (400 PP each) in a level 2 Mill (-10%) on a
  // 42,000 PP plot needed 18,000 PP and ran 25.7 minutes.
  const catalog = mapWorkOrderCatalog([mill]);
  const pie = {
    ...recipesAtLevel(catalog.mill, "Tundra", 2)[0],
    ppRequired: 400,
  };

  it("matches a real work order", () => {
    const pp = workOrderPp(pie, 50, 0.1);
    expect(pp).toBe(18000);
    const est = estimateWorkOrderTime({
      ppRequired: pp,
      ppPerHour: 42000,
      timeCrystals: 0,
      timeCrystalPp: 10000,
      waitHours: 0,
    });
    expect(est!.runHours * 60).toBeCloseTo(25.71, 1);
  });

  it("subtracts Time Crystals and completes at once when they cover everything", () => {
    const partial = estimateWorkOrderTime({
      ppRequired: 18000,
      ppPerHour: 42000,
      timeCrystals: 1,
      timeCrystalPp: 10000,
      waitHours: 1,
    });
    expect(partial!.ppToProduce).toBe(8000);
    expect(partial!.totalHours).toBeCloseTo(1 + 8000 / 42000);

    const covered = estimateWorkOrderTime({
      ppRequired: 18000,
      ppPerHour: 42000,
      timeCrystals: maxUsefulTimeCrystals(18000, 10000),
      timeCrystalPp: 10000,
      waitHours: 1,
    });
    expect(covered).toMatchObject({ instant: true, totalHours: 0 });
  });

  it("has no estimate for a plot without PP", () => {
    expect(
      estimateWorkOrderTime({
        ppRequired: 100,
        ppPerHour: 0,
        timeCrystals: 0,
        timeCrystalPp: 10000,
        waitHours: 0,
      })
    ).toBeNull();
  });

  it("allows 1.5x the estimate plus two minutes", () => {
    const now = new Date("2026-12-03T14:18:09Z");
    const end = maxEndDateFor(now, 25.7 / 60);
    expect((end.getTime() - now.getTime()) / 60000).toBeCloseTo(40.55, 1);
  });

  it("waits for the last open order and ignores finished ones", () => {
    const now = Date.parse("2026-12-03T14:00:00Z");
    const order = (plot_id: number, end_date: string) =>
      ({ plot_id, end_date }) as SplBuildingWorkOrder;
    expect(
      queueWaitHours(
        [
          order(1, "2026-12-03T15:30:00Z"),
          order(1, "2026-12-03T13:00:00Z"),
          order(2, "2026-12-03T20:00:00Z"),
        ],
        1,
        now
      )
    ).toBe(1.5);
  });

  it("splits the output into tax, transport and rent", () => {
    expect(
      workOrderOutput({
        qty: 125,
        taxRate: 0.1,
        rentRate: 0.03,
        differentRegion: true,
      })
    ).toEqual({ tax: 12.5, transport: 6.25, rent: 3.75, net: 102.5 });
  });
});

describe("buildPlaceWorkOrderOp", () => {
  it("signs with the active key", () => {
    const [name, payload] = buildPlaceWorkOrderOp("beaker007", {
      plotId: 3012,
      symbol: "BREAD",
      qty: 10,
      timeCrystals: 1,
      sourceRegionUid: "PR-PNW-4",
      destRegionUid: "PR-PNW-4",
      maxEndDate: new Date("2026-12-03T14:29:52.421Z"),
    }) as [string, { required_auths: string[]; id: string; json: string }];
    expect(name).toBe("custom_json");
    expect(payload.required_auths).toEqual(["beaker007"]);
    expect(payload.id).toBe("sm_place_work_order");
    expect(JSON.parse(payload.json)).toMatchObject({
      plot_id: 3012,
      time_crystals: 1,
      symbol: "BREAD",
      qty: 10,
      max_end_date: "2026-12-03T14:29:52.421Z",
    });
  });
});
