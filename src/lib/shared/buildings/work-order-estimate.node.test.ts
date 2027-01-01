import {
  estimateWorkOrderTime,
  maxEndDateFor,
  maxSpendableTimeCrystals,
  maxUsefulTimeCrystals,
  maxWorkOrderQty,
  queueWaitHours,
  remainingOrderPp,
  ceilQty,
  workOrderFitIssue,
  workOrderFood,
  workOrderFoodDiscount,
  workOrderInput,
  workOrderOutput,
  workOrderPp,
  workOrderQtyForNet,
  WORK_ORDER_TIME_CRYSTAL_PP,
} from "@/lib/shared/buildings/work-order-estimate";
import { mapBuildingStatic } from "@/lib/shared/buildings/building-static";
import { recipesAtLevel } from "@/lib/shared/buildings/work-order-catalog";
import {
  buildClaimWorkOrdersOp,
  buildPlaceWorkOrderOp,
  buildSpeedUpWorkOrderOp,
} from "@/lib/shared/operations/opBuilders";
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
  const catalog = mapBuildingStatic([mill]);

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
  const catalog = mapBuildingStatic([mill]);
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
    // Time Crystals can't jump the queue: it still ends with the order ahead.
    expect(covered).toMatchObject({
      instant: true,
      runHours: 0,
      totalHours: 1,
    });
  });

  it("matches the SPL site: 100 BREAD in a level 2 Mill (plot 3012)", () => {
    // SPL: 1.51 h and 500 food without crystals; 1.09 h, 361.111 food and
    // at most 4 crystals with one.
    const pp = workOrderPp({ ...pie, ppRequired: 400 }, 100, 0.1);
    expect(pp).toBe(36000);
    expect(maxUsefulTimeCrystals(pp, WORK_ORDER_TIME_CRYSTAL_PP)).toBe(4);
    const ppPerHour = 36000 / 1.51;
    const est = (timeCrystals: number) =>
      estimateWorkOrderTime({
        ppRequired: pp,
        ppPerHour,
        timeCrystals,
        timeCrystalPp: WORK_ORDER_TIME_CRYSTAL_PP,
        waitHours: 0,
      })!;
    expect(est(0).totalHours).toBeCloseTo(1.51, 2);
    expect(est(1).totalHours).toBeCloseTo(1.09, 2);
    expect(workOrderFood(5, 100, est(1))).toBeCloseTo(361.111, 3);
  });

  it("cuts the food by the share of PP the Time Crystals pay", () => {
    const est = estimateWorkOrderTime({
      ppRequired: 18000,
      ppPerHour: 42000,
      timeCrystals: 1,
      timeCrystalPp: 10000,
      waitHours: 0,
    })!;
    // 50 PIE at 5 GRAIN each, 8,000 of 18,000 PP left to produce.
    expect(workOrderFood(5, 50, est)).toBeCloseTo((250 * 8000) / 18000);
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

  it("waits for the last order in the queue; finished ones don't delay", () => {
    const now = Date.parse("2026-12-03T14:00:00Z");
    const order = (end_date: string) => ({ start_date: end_date, end_date });
    expect(
      queueWaitHours(
        [order("2026-12-03T15:30:00Z"), order("2026-12-03T13:00:00Z")],
        now
      )
    ).toBe(1.5);
    expect(queueWaitHours([order("2026-12-03T13:00:00Z")], now)).toBe(0);
  });

  it("reads an order's PP left from SPL's PP fields", () => {
    const now = Date.parse("2026-12-04T06:30:00Z");
    // SPL order 327: 36,000 PP at 31,434.636 PP/h, 06:02:42 → 07:11:24,
    // nothing spent yet at its last PP update (its start).
    const order = {
      pp_required: 36_000,
      total_pp_spent: 0,
      last_pp_update: "2026-12-04T06:02:42.000Z",
      start_date: "2026-12-04T06:02:42.000Z",
      end_date: "2026-12-04T07:11:24.000Z",
    };
    expect(remainingOrderPp(order, 31434.636, now)).toBeCloseTo(
      36_000 - (27.3 / 60) * 31434.636,
      0
    );
    // A queued order still has all of it left.
    expect(
      remainingOrderPp(order, 31434.636, Date.parse("2026-12-04T06:00:00Z"))
    ).toBe(36_000);
    expect(
      remainingOrderPp(order, 31434.636, Date.parse("2026-12-04T08:00:00Z"))
    ).toBe(0);
  });

  it("doesn't scale a queued order's PP with the current rate", () => {
    // Queued at 2,000 PP/h; the owner restaked to 4,000 PP/h since.
    const queued = {
      pp_required: 20_000,
      total_pp_spent: 5_000,
      last_pp_update: "2026-12-04T00:00:00.000Z",
      start_date: "2026-12-05T00:00:00.000Z",
      end_date: "2026-12-05T10:00:00.000Z",
    };
    expect(
      remainingOrderPp(queued, 4_000, Date.parse("2026-12-04T12:00:00Z"))
    ).toBe(15_000);
  });

  it("matches SPL's split of real QA orders", () => {
    // kyl3's 100 STEW on cryptomancer's mill (rent 5%, moved region).
    expect(
      workOrderOutput({
        qty: 100,
        taxRate: 0.1,
        rentRate: 0.05,
        differentRegion: true,
      })
    ).toEqual({ tax: 10, transport: 5, rent: 5, net: 80 });
    // envy2823's 2 TOWER.L2 (PB, own building).
    expect(
      workOrderOutput({
        qty: 2,
        taxRate: 0.1,
        rentRate: 0,
        differentRegion: false,
      }).net
    ).toBe(1.8);
  });

  it("rounds every fee part up to 0.001, like SPL", () => {
    expect(ceilQty(0.1112)).toBe(0.112);
    expect(ceilQty(36000.0000001)).toBe(36000);
    expect(
      workOrderOutput({
        qty: 1.123,
        taxRate: 0.1,
        rentRate: 0.045,
        differentRegion: false,
      })
    ).toEqual({ tax: 0.113, transport: 0, rent: 0.051, net: 0.959 });
  });

  it("sizes the order so the player keeps at least what they want", () => {
    const own = { taxRate: 0.1, rentRate: 0, differentRegion: false };
    expect(workOrderQtyForNet({ ...own, net: 1 })).toBe(1.112);
    expect(workOrderOutput({ ...own, qty: 1.112 }).net).toBe(1);
    expect(workOrderQtyForNet({ ...own, net: 0 })).toBe(0);
    const rented = { taxRate: 0.1, rentRate: 0.05, differentRegion: true };
    for (const net of [1, 7.5, 80, 123.456]) {
      const qty = workOrderQtyForNet({ ...rented, net });
      expect(workOrderOutput({ ...rented, qty }).net).toBeGreaterThanOrEqual(
        net
      );
      // …and no more than one step above what is needed.
      expect(workOrderOutput({ ...rented, qty: qty - 0.001 }).net).toBeLessThan(
        net
      );
    }
    expect(workOrderQtyForNet({ ...rented, net: 80 })).toBe(100);
  });

  it("finds the largest order the resources cover, to 0.001", () => {
    // 4 per item from 10,000.001 in the region.
    expect(maxWorkOrderQty((q) => workOrderInput(4, q) <= 10_000.001)).toBe(
      2500
    );
    expect(maxWorkOrderQty((q) => workOrderInput(3, q) <= 100)).toBe(33.333);
    expect(maxWorkOrderQty(() => true)).toBe(100_000);
    expect(maxWorkOrderQty(() => true, 250)).toBe(250);
    expect(maxWorkOrderQty(() => false)).toBe(0);
  });

  it("never sizes the max's net back to more than the max order", () => {
    const fees = { taxRate: 0.1, rentRate: 0.045, differentRegion: true };
    for (const max of [1, 33.333, 2500, 99_999.999]) {
      const { net } = workOrderOutput({ ...fees, qty: max });
      expect(workOrderQtyForNet({ ...fees, net })).toBeLessThanOrEqual(max);
    }
  });

  it("scales inputs, PP and food by fractional quantities, rounded up", () => {
    expect(workOrderInput(4, 1.123)).toBe(4.492);
    expect(workOrderInput(0.1, 1.1111)).toBe(0.112);
    expect(workOrderPp({ ...pie, ppRequired: 400 }, 1.123, 0.1)).toBe(404.28);
  });

  it("applies the workers' food discount like SPL (Rationing Lite ≤ 20k base PP)", () => {
    expect(
      workOrderFoodDiscount({
        grain_food_discount: 0,
        lite_food_discount: -0.05,
        total_base_pp_after_cap: 11885.322,
      })
    ).toBe(-0.05);
    expect(
      workOrderFoodDiscount({
        grain_food_discount: -0.1,
        lite_food_discount: -0.2,
        total_base_pp_after_cap: 40000,
      })
    ).toBe(-0.1);
    const est = { ppRequired: 36000, ppToProduce: 36000 };
    const foodWithoutDiscount = workOrderFood(5, 100, est);
    const foodWithDiscount = workOrderFood(5, 100, est, -0.05);
    expect(foodWithoutDiscount).toBe(500);
    expect(foodWithDiscount).toBe(475);
    expect(foodWithoutDiscount - foodWithDiscount).toBe(25);
  });

  it("checks SPL's 1 – 100,000 items and the run after crystals", () => {
    expect(workOrderFitIssue(0.999, 1, null)).toMatch(/At least 1/);
    expect(workOrderFitIssue(100_000.001, 1, null)).toMatch(/100,000/);
    expect(workOrderFitIssue(1.123, 1, null)).toBeNull();
    const limits = { minItems: 1, maxItems: 500, maxHours: 2 };
    expect(workOrderFitIssue(10, 2.5, limits)).toMatch(/max of 2 h/);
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

describe("buildPlaceWorkOrderOp fractional release", () => {
  const input = {
    plotId: 202,
    symbol: "TOWER.L2",
    qty: 1.1120000001,
    timeCrystals: 0,
    sourceRegionUid: "PR-PNW-1",
    maxEndDate: new Date("2026-12-04T14:29:52.421Z"),
  };
  const json = (op: [string, object]) =>
    JSON.parse((op[1] as { json: string }).json);

  it("sends qty with 3 decimals and no destination for items", () => {
    const sent = json(buildPlaceWorkOrderOp("beaker007", input));
    expect(sent.qty).toBe(1.112);
    expect(sent).not.toHaveProperty("dest_region_uid");
    expect(sent).not.toHaveProperty("max_rent_int");
  });

  it("locks the rent in per-mille on someone else's building", () => {
    const sent = json(
      buildPlaceWorkOrderOp("beaker007", {
        ...input,
        symbol: "BREAD",
        destRegionUid: "PR-PNW-4",
        maxRentInt: Math.round(0.045 * 1000),
      })
    );
    expect(sent).toMatchObject({
      dest_region_uid: "PR-PNW-4",
      max_rent_int: 45,
    });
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

describe("work order ops", () => {
  const parse = (op: [string, object]) =>
    op[1] as {
      required_auths: string[];
      required_posting_auths: string[];
      id: string;
      json: string;
    };

  it("speeds up with the active key", () => {
    const payload = parse(
      buildSpeedUpWorkOrderOp("beaker007", { workOrderId: 95, timeCrystals: 3 })
    );
    expect(payload.required_auths).toEqual(["beaker007"]);
    expect(payload.id).toBe("sm_speed_up_work_order");
    expect(JSON.parse(payload.json)).toMatchObject({
      work_order_id: 95,
      time_crystals: 3,
    });
  });

  it("claims with the posting key, building mode only when asked", () => {
    const own = parse(buildClaimWorkOrdersOp("beaker007"));
    expect(own.required_posting_auths).toEqual(["beaker007"]);
    expect(own.id).toBe("sm_claim_work_orders");
    expect(JSON.parse(own.json).bldg_mode).toBeUndefined();
    const mine = parse(
      buildClaimWorkOrdersOp("beaker007", { buildingMode: true })
    );
    expect(JSON.parse(mine.json).bldg_mode).toBe(1);
  });
});

describe("maxSpendableTimeCrystals", () => {
  it("caps the useful crystals at the whole crystals owned", () => {
    expect(maxSpendableTimeCrystals(36000, 10000, 100)).toBe(4);
    expect(maxSpendableTimeCrystals(36000, 10000, 2.9)).toBe(2);
    expect(maxSpendableTimeCrystals(36000, 10000, 0)).toBe(0);
  });

  it("allows none while the balance is unknown", () => {
    expect(maxSpendableTimeCrystals(36000, 10000, undefined)).toBe(0);
  });
});
