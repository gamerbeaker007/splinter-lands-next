import { workOrderFitIssue } from "@/lib/shared/buildings/work-order-estimate";
import type {
  SplBuildingCandidate,
  SplBuildingPlotOrder,
  SplBuildingWorkOrder,
  SplCurrentBuilding,
} from "@/types/spl/buildingWorkOrders";
import { describe, expect, it } from "vitest";
import {
  type BuildingRow,
  claimLines,
  rowFromCandidate,
  rowFromDeed,
  sortBuildingRows,
  targetFromRow,
} from "./buildingRows";

// cryptomancer's level 2 mill on QA (candidate for 100 BREAD).
const candidate: SplBuildingCandidate = {
  plot_id: 202,
  building_type: "mill",
  building_owner: "cryptomancer",
  region_uid: "PR-PNW-1",
  region_number: 1,
  tract_number: 3,
  plot_number: 2,
  territory: "Pristine Northwest",
  biome: "River",
  building_level: 2,
  is_rentable: true,
  rent_percent: 0.05,
  building_work_order_pp: 31434.636,
  min_items_in_work_order: 1,
  max_items_in_work_order: 100000,
  max_work_order_hours: 720,
  queued_orders: 0,
  max_queue_size: 4,
  work_order_pp_discount: -0.1,
  duration_hours: 1.145,
  expected_start_date: "2026-12-04T07:24:36.503Z",
  expected_end_date: "2026-12-04T08:33:18.503Z",
};

const live = {
  level: 2,
  max_queue_size: 4,
  work_order_pp: 31434.636,
  is_rentable: true,
  rent_percent: 0.05,
  min_items_in_work_order: 10,
  max_items_in_work_order: 500,
  max_work_order_hours: 24,
  work_order_pp_discount: -0.1,
  specializations: ["STEW", "BREAD"],
  work_orders: [
    {
      id: 327,
      player: "kyl3",
      start_date: "2026-12-04T06:02:42.000Z",
      end_date: "2026-12-04T07:11:24.000Z",
    },
  ],
} as unknown as SplCurrentBuilding;

const NOW = Date.parse("2026-12-04T06:30:00Z");
const ctx = (player: string, timeCrystalPp = 10000) => ({
  player,
  nowMs: NOW,
  timeCrystalPp,
});

describe("rows from the item search", () => {
  it("rents another player's building with the live settings and queue", () => {
    const row = rowFromCandidate(candidate, live, ctx("kyl3"));
    expect(row).toMatchObject({
      plotId: 202,
      name: "Mill",
      owner: "cryptomancer",
      isOwn: false,
      deed: null,
      basePp: null,
      orderReadyMs: Date.parse("2026-12-04T08:33:18.503Z"),
    });
    // kyl3's order is running on it.
    expect(row.ownOpenOrders.map((o) => o.id)).toEqual([327]);
    // 31,434.636 PP/h at a 10% discount works orders like 34,927 PP/h.
    expect(row.speed).toBeCloseTo(31434.636 / 0.9, 3);
    expect(targetFromRow(row)).toMatchObject({
      biome: "River",
      regionUid: "PR-PNW-1",
      isOwn: false,
      rentRate: 0.05,
      taxRate: 0.1,
      timeCrystalPp: 10000,
      specializations: ["STEW", "BREAD"],
      maxQueueSize: 4,
      limits: { minItems: 10, maxItems: 500, maxHours: 24 },
    });
  });

  it("charges no rent on your own building but keeps its limits", () => {
    const row = rowFromCandidate(candidate, live, ctx("cryptomancer", 0));
    expect(targetFromRow(row)).toMatchObject({
      isOwn: true,
      rentRate: 0,
      limits: { minItems: 10, maxItems: 500, maxHours: 24 },
      timeCrystalPp: 10000,
    });
  });

  it("takes the workers' food discount from the candidate (Rationing Lite)", () => {
    const row = rowFromCandidate(
      {
        ...candidate,
        grain_food_discount: 0,
        lite_food_discount: -0.05,
        total_base_pp_after_cap: 11885.322,
      },
      live,
      ctx("kyl3", 0)
    );
    expect(targetFromRow(row).foodDiscount).toBe(-0.05);
  });
});

describe("rows from a deed (running orders)", () => {
  it("takes the building type and level from the plot read", () => {
    const row = rowFromDeed(
      {
        plot_id: 202,
        deed_uid: "I-110",
        player: "cryptomancer",
        region_uid: "PR-PNW-1",
        region_number: 1,
        tract_number: 3,
        plot_number: 2,
        deed_type: "River",
        tax_rate: "0.10",
        building_type: null,
      },
      { ...live, building_type: "mill" } as SplCurrentBuilding,
      ctx("kyl3")
    );
    expect(row).toMatchObject({ shorthand: "mill", level: 2, isOwn: false });
    expect(row.ppPerHour).toBe(31434.636);
    expect(row.foodDiscount).toBeNull();
    expect(targetFromRow(row).foodDiscount).toBeNull();
  });
});

describe("sortBuildingRows", () => {
  const row = (plotId: number, speed: number, rent: number | null) =>
    ({
      plotId,
      speed,
      isOwn: rent === null,
      settings: rent === null ? null : { rent_percent: rent },
    }) as unknown as BuildingRow;
  const rows = [row(1, 100, 0.05), row(2, 300, 0.1), row(3, 200, 0.02)];

  it("sorts by speed and by rent; null keeps SPL's order", () => {
    const ids = (r: BuildingRow[]) => r.map((x) => x.plotId);
    expect(ids(sortBuildingRows(rows, { key: "speed", dir: "desc" }))).toEqual([
      2, 3, 1,
    ]);
    expect(ids(sortBuildingRows(rows, { key: "rent", dir: "asc" }))).toEqual([
      3, 1, 2,
    ]);
    expect(ids(sortBuildingRows(rows, null))).toEqual([1, 2, 3]);
  });
});

describe("workOrderFitIssue", () => {
  const limits = { minItems: 10, maxItems: 500, maxHours: 24 };
  it("checks the owner's limits", () => {
    expect(workOrderFitIssue(5, 1, limits)).toMatch(/At least 10/);
    expect(workOrderFitIssue(600, 1, limits)).toMatch(/At most 500/);
    expect(workOrderFitIssue(100, 30, limits)).toMatch(/max of 24 h/);
    expect(workOrderFitIssue(100, 2, limits)).toBeNull();
    expect(workOrderFitIssue(1, 999, null)).toBeNull();
  });
});

describe("claimLines", () => {
  const now = Date.parse("2026-12-04T12:00:00Z");
  const done = { end_date: "2026-12-04T10:00:00Z" };
  const running = { end_date: "2026-12-04T14:00:00Z" };
  // envy2823's wo/live on QA: a PB item and an LR resource, both finished.
  const order = (o: Partial<SplBuildingWorkOrder>) =>
    ({
      start_date: "2026-12-04T08:00:00Z",
      building_owner: "envy2823",
      ...o,
    }) as SplBuildingWorkOrder;
  const ownOrders = [
    order({
      work_order_id: 1,
      plot_id: 404,
      item_type: "PB",
      item_symbol: "TOWER.L2",
      destination_region_uid: null as unknown as string,
      player_quantity: 1.8,
      ...done,
    }),
    order({
      work_order_id: 2,
      plot_id: 406,
      item_type: "LR",
      item_symbol: "AURA",
      destination_region_uid: "PR-PNW-1",
      player_quantity: 923.4,
      ...done,
    }),
    order({
      work_order_id: 3,
      plot_id: 500,
      item_type: "LR",
      item_symbol: "BREAD",
      destination_region_uid: "PR-PNW-2",
      building_owner: "cryptomancer",
      player_quantity: 80,
      ...running,
    }),
  ];
  const renterOrder = {
    id: 9,
    player: "kyl3",
    item_type: "LR",
    item_symbol: "STEW",
    destination_region_uid: "PR-PNW-4",
    player_quantity: 80,
    rental_fee_quantity: 5,
    ...done,
  } as SplBuildingPlotOrder;
  const row = (r: Partial<BuildingRow>) =>
    ({ isOwn: true, finishedOrders: [], ...r }) as BuildingRow;
  const rows = [
    row({ plotId: 406, name: "Aura Lab", regionUid: "PR-PNW-1" }),
    row({
      plotId: 202,
      name: "Mill",
      regionUid: "PR-PNW-3",
      finishedOrders: [
        renterOrder,
        // The player's own finished order there is already in wo/live.
        { ...renterOrder, id: 10, player: "envy2823" },
      ],
    }),
  ];

  it("lists own finished orders by destination and renters' rent", () => {
    expect(claimLines(ownOrders, rows, "envy2823", now)).toEqual([
      expect.objectContaining({
        orderId: 1,
        building: null,
        quantity: 1.8,
        regionUid: null,
        kind: "own",
      }),
      expect.objectContaining({
        orderId: 2,
        building: "Aura Lab",
        quantity: 923.4,
        regionUid: "PR-PNW-1",
        kind: "own",
      }),
      expect.objectContaining({
        orderId: 9,
        plotId: 202,
        symbol: "STEW",
        quantity: 5,
        regionUid: "PR-PNW-3",
        kind: "rent",
        counterparty: "kyl3",
      }),
    ]);
  });

  it("skips renters' orders on others' buildings", () => {
    const others = rows.map((r) => ({ ...r, isOwn: false }));
    expect(
      claimLines([], others, "envy2823", now).filter((l) => l.kind === "rent")
    ).toEqual([]);
  });
});
