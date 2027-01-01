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
  type MyQueueOrderRow,
  claimLines,
  countAffinities,
  filterAffinityRows,
  filterBuildingRegions,
  myQueueOrders,
  rowFromCandidate,
  rowFromDeed,
  sortMyQueueOrders,
  sortBuildingRows,
  targetFromRow,
  toBuildingRow,
} from "./buildingRows";
import type { DeedComplete } from "@/types/deed";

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

const deed = (patch: Partial<DeedComplete>) =>
  ({
    plot_id: 1,
    player: "envy2823",
    region_uid: "PR-PNW-1",
    region_number: 1,
    tract_number: 1,
    plot_number: 1,
    deed_type: "River",
    buildingDetail: {
      building_type: "mill",
      building_level: 1,
      is_construction: false,
    },
    worksiteDetail: null,
    stakingDetail: null,
    ...patch,
  }) as unknown as DeedComplete;

describe("building region options", () => {
  const regions = [
    { uid: "PR-PNW-1", number: 1, name: "One" },
    { uid: "PR-PNW-2", number: 2, name: "Two" },
    { uid: "PR-PNW-3", number: 3, name: "Three" },
  ];

  it("keeps all regions with buildings, without duplicates", () => {
    expect(
      filterBuildingRegions(regions, [
        deed({ region_uid: "PR-PNW-3" }),
        deed({ region_uid: "PR-PNW-1" }),
        deed({ region_uid: "PR-PNW-1" }),
      ])
    ).toEqual([regions[0], regions[2]]);
  });

  it("has no options when the player has no buildings", () => {
    expect(filterBuildingRegions(regions, [])).toEqual([]);
  });
});

describe("rows from the item search", () => {
  it("flattens the player's queue to one row per order", () => {
    const row = rowFromCandidate(
      candidate,
      {
        ...live,
        work_orders: [
          { ...live.work_orders[0], id: 1, player: "kyl3" },
          { ...live.work_orders[0], id: 2, player: "KYL3" },
          { ...live.work_orders[0], id: 3, player: "another" },
        ],
      } as unknown as SplCurrentBuilding,
      ctx("kyl3")
    );

    expect(myQueueOrders([row], "kyl3").map(({ order }) => order.id)).toEqual([
      1, 2,
    ]);
    expect(
      myQueueOrders([row], "kyl3").every(({ building }) => building === row)
    ).toBe(true);
  });

  it("is free when the last chained order ends, not after the first", () => {
    // SPL chains the queue: each order starts when the previous one ends
    // (live plot read, 2026-12-20), so the last end already includes the wait.
    const row = rowFromCandidate(
      candidate,
      {
        ...live,
        work_orders: [
          {
            id: 1,
            player: "a",
            start_date: "2026-12-04T06:25:00.000Z",
            end_date: "2026-12-04T06:35:00.000Z",
          },
          {
            id: 2,
            player: "b",
            start_date: "2026-12-04T06:35:00.000Z",
            end_date: "2026-12-04T06:40:00.000Z",
          },
        ],
      } as unknown as SplCurrentBuilding,
      ctx("kyl3")
    );
    expect(row.queueEndsAtMs).toBe(Date.parse("2026-12-04T06:40:00.000Z"));
    expect((row.queueEndsAtMs! - NOW) / 60_000).toBe(10);
  });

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
        player: "cryptomancer",
        region_uid: "PR-PNW-1",
        region_number: 1,
        tract_number: 3,
        plot_number: 2,
        territory: "Pristine Northwest",
        deed_type: "River",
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

  describe("rows from own buildings", () => {
    it("uses the building construction projection when there is no worksite", () => {
      const building = deed({
        buildingDetail: {
          ...deed({}).buildingDetail!,
          is_construction: true,
        },
      });
      const construction = {
        building_type: "mill",
        project_type: "building_mill_construction_1",
        pp_required: 2500000,
        pp_spent: 0,
        pp_staked: 7200,
        projected_end: "2026-12-21T19:36:04.200Z",
        last_updated_date: "2026-12-07T08:22:45.000Z",
        specialization: "LATHEMEAL",
      };
      const row = toBuildingRow(building, null, ctx("envy2823"), construction);
      expect(row.constructionState).toBe("building");
      expect(row.constructionEndsAtMs).toBe(
        Date.parse(construction.projected_end)
      );

      const changed = toBuildingRow(building, null, ctx("envy2823"), {
        ...construction,
        projected_end: "2026-12-18T19:36:04.200Z",
      });
      expect(changed.constructionEndsAtMs).toBe(
        Date.parse("2026-12-18T19:36:04.200Z")
      );
    });

    it("does not mistake missing construction progress for a completed project", () => {
      const row = toBuildingRow(
        deed({
          buildingDetail: {
            ...deed({}).buildingDetail!,
            is_construction: true,
          },
        }),
        null,
        ctx("envy2823")
      );
      expect(row.constructionState).toBe("building");
      expect(row.constructionEndsAtMs).toBeNull();
    });

    it("keeps an active construction with finish time", () => {
      const row = toBuildingRow(
        deed({
          worksiteDetail: {
            is_construction: true,
            projected_end: "2026-12-04T07:30:00Z",
            hours_to_completion: null,
          } as unknown as DeedComplete["worksiteDetail"],
        }),
        null,
        ctx("envy2823")
      );
      expect(row.constructionState).toBe("building");
      expect(row.constructionEndsAtMs).toBe(Date.parse("2026-12-04T07:30:00Z"));
    });

    it("marks finished construction as ready to feed", () => {
      const row = toBuildingRow(
        deed({
          worksiteDetail: {
            is_construction: true,
            projected_end: "2026-12-04T06:00:00Z",
            hours_to_completion: null,
          } as unknown as DeedComplete["worksiteDetail"],
        }),
        null,
        ctx("envy2823")
      );
      expect(row.constructionState).toBe("readyToFeed");
      expect(row.constructionEndsAtMs).toBeNull();
    });
  });
});

describe("sortMyQueueOrders", () => {
  const queueRow = (
    id: number,
    item: string,
    start: string,
    end: string,
    ordered: number,
    received: number,
    tax: number,
    transport: number,
    rent: number,
    buildingName: string,
    plotLabel: string
  ): MyQueueOrderRow => ({
    building: { name: buildingName, plotLabel } as BuildingRow,
    order: {
      id,
      item_symbol: item,
      start_date: start,
      end_date: end,
      total_quantity: ordered,
      player_quantity: received,
      kingdom_tax_quantity: tax,
      transport_fee_quantity: transport,
      rental_fee_quantity: rent,
    } as unknown as SplBuildingPlotOrder,
  });
  const rows = [
    queueRow(
      1,
      "BREAD",
      "2026-12-04T06:00:00Z",
      "2026-12-04T08:00:00Z",
      20,
      14,
      2,
      1,
      3,
      "Zinc Mill",
      "P-2"
    ),
    queueRow(
      2,
      "ORE",
      "2026-12-04T06:00:00Z",
      "2026-12-04T07:00:00Z",
      5,
      4,
      1,
      0,
      0,
      "Mill",
      "P-1"
    ),
  ];
  const ids = (
    key: Parameters<typeof sortMyQueueOrders>[1]["key"],
    dir: "asc" | "desc"
  ) => sortMyQueueOrders(rows, { key, dir }).map(({ order }) => order.id);

  it("sorts every displayed column", () => {
    expect(ids("item", "asc")).toEqual([1, 2]);
    expect(ids("duration", "asc")).toEqual([2, 1]);
    expect(ids("left", "asc")).toEqual([2, 1]);
    expect(ids("ordered", "desc")).toEqual([1, 2]);
    expect(ids("received", "asc")).toEqual([2, 1]);
    expect(ids("payable", "desc")).toEqual([1, 2]);
    expect(ids("building", "asc")).toEqual([2, 1]);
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

describe("affinity filter", () => {
  const rows = ["River", "Lake", "Plains", "Unknown"].map((biome, i) =>
    rowFromCandidate({ ...candidate, plot_id: i, biome }, null, {
      player: "me",
      nowMs: 0,
      timeCrystalPp: 0,
    })
  );

  it("counts only the affinities in the rows", () => {
    expect(countAffinities(rows)).toEqual({ water: 2, life: 1 });
  });

  it("keeps the rows of the selected affinities, all when none", () => {
    const plots = (selected: Parameters<typeof filterAffinityRows>[1]) =>
      filterAffinityRows(rows, selected).map((row) => row.plotId);
    expect(plots([])).toEqual([0, 1, 2, 3]);
    expect(plots(["water"])).toEqual([0, 1]);
    expect(plots(["water", "life"])).toEqual([0, 1, 2]);
    expect(plots(["fire"])).toEqual([]);
  });
});
