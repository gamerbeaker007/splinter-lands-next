import { describe, expect, it } from "vitest";
import {
  buildPlayerWorkOrders,
  currentOrderStatus,
  filterOrdersByBuilding,
  filterOrdersByRange,
  ownProduction,
  parsePlotId,
  rentalSeries,
  rentalTotals,
  rentByItem,
  topBuildings,
  topRenters,
  unpricedFees,
} from "@/lib/shared/buildings/player-work-order-history";
import type {
  SplBuildingPlotOrder,
  SplCurrentBuilding,
  SplWorkOrderHistoryEntry,
} from "@/types/spl/buildingWorkOrders";

const NOW = Date.parse("2026-12-27T12:00:00.000Z");

const past = (
  id: number,
  renter: string,
  patch: Partial<SplWorkOrderHistoryEntry> = {}
) =>
  ({
    work_order_id: id,
    work_order_owner: renter,
    item_symbol: "BREAD",
    building_type: "mill",
    building_level: 2,
    building_owner: "owner",
    plot_id: 1,
    total_quantity: 500,
    rental_fee_quantity: renter === "owner" ? 0 : 25,
    work_order_created_date: "2026-12-25T08:00:00.000Z",
    work_order_end_date: "2026-12-26T16:00:00.000Z",
    ...patch,
  }) as SplWorkOrderHistoryEntry;

const queued = (
  id: number,
  player: string,
  start: string,
  end: string,
  fee = 10
) =>
  ({
    id,
    plot_id: 1,
    player,
    item_symbol: "BREAD",
    total_quantity: 200,
    rental_fee_quantity: fee,
    created_date: "2026-12-26T00:00:00.000Z",
    start_date: start,
    end_date: end,
  }) as SplBuildingPlotOrder;

const building = (work_orders: SplBuildingPlotOrder[]) =>
  ({ building_type: "furnace", level: 1, work_orders }) as SplCurrentBuilding;

const build = (
  histories: SplWorkOrderHistoryEntry[][],
  queue: SplBuildingPlotOrder[] = [],
  prices: Record<string, number> | null = { BREAD: 2, RESEARCH: 0 }
) =>
  buildPlayerWorkOrders({
    player: "Owner",
    histories,
    plots: { 1: building(queue), 2: null },
    prices,
    nowMs: NOW,
  });

const QUEUE = [
  queued(10, "bob", "2026-12-26T01:00:00.000Z", "2026-12-27T01:00:00.000Z"),
  queued(11, "bob", "2026-12-27T01:00:00.000Z", "2026-12-27T20:00:00.000Z"),
  queued(12, "amy", "2026-12-27T20:00:00.000Z", "2026-12-28T20:00:00.000Z"),
];

describe("player work order history", () => {
  it("counts an order once across pages, plots and the queue; claimed wins", () => {
    const orders = build(
      [[past(1, "amy"), past(1, "amy")], [past(1, "amy")]],
      [queued(1, "amy", "2026-12-25T08:00:00.000Z", "2026-12-26T16:00:00.000Z")]
    );
    expect(orders).toHaveLength(1);
    expect(orders[0]).toMatchObject({ status: "claimed", feeDec: 50 });
  });

  it("leaves out orders made for an earlier owner of the plot", () => {
    expect(build([[past(1, "amy", { building_owner: "other" })]])).toEqual([]);
  });

  it("splits claimed, unclaimed, pending and queued fees", () => {
    const orders = build([[past(1, "amy")]], QUEUE);
    expect(currentOrderStatus(orders)).toEqual({
      running: 1,
      queued: 1,
      pendingDec: 20,
      unclaimedOrders: 1,
      unclaimedDec: 20,
    });
    expect(rentalTotals(orders)).toEqual({
      allOrders: 4,
      orders: 4,
      renters: 2,
      claimedDec: 50,
    });
    expect(topRenters(orders)).toMatchObject([
      { renter: "amy", orders: 2, earnedDec: 50, claimedDec: 50 },
      {
        renter: "bob",
        orders: 2,
        earnedDec: 20,
        unclaimedDec: 20,
        pendingDec: 20,
      },
    ]);
  });

  it("keeps the owner's orders out of the rental figures", () => {
    const orders = build([[past(1, "owner"), past(2, "amy")]]);
    expect(rentalTotals(orders)).toMatchObject({
      allOrders: 2,
      orders: 1,
      renters: 1,
    });
    expect(topRenters(orders).map((r) => r.renter)).toEqual(["amy"]);
    expect(ownProduction(orders)).toEqual([
      { symbol: "BREAD", quantity: 500, orders: 1 },
    ]);
  });

  it("ranks buildings by earned fees, a rebuilt plot as two", () => {
    const orders = build([
      [
        past(1, "amy"),
        past(2, "bob", { building_type: "furnace" }),
        past(3, "bob", { building_type: "furnace" }),
        past(4, "amy", { plot_id: 3, rental_fee_quantity: 90 }),
        past(5, "owner", { plot_id: 4 }),
      ],
    ]);
    expect(
      topBuildings(orders).map((b) => [b.plotId, b.buildingType, b.earnedDec])
    ).toEqual([
      [3, "mill", 180],
      [1, "furnace", 100],
      [1, "mill", 50],
    ]);
    expect(topBuildings(orders, 1)).toHaveLength(1);
  });

  it("breaks earned rent down by item, largest quantity first", () => {
    const orders = build(
      [
        [
          past(1, "amy"),
          past(2, "amy", { item_symbol: "TC", rental_fee_quantity: 60 }),
          past(3, "amy", { item_symbol: "PLANK", rental_fee_quantity: 0 }),
          past(4, "owner"),
        ],
      ],
      QUEUE
    );
    // BREAD: 25 claimed + 10 unclaimed; the running and queued ones are left out.
    expect(rentByItem(orders)).toEqual([
      {
        symbol: "TC",
        orders: 1,
        quantity: 60,
        earnedDec: null,
        claimedDec: null,
      },
      {
        symbol: "BREAD",
        orders: 2,
        quantity: 35,
        earnedDec: 70,
        claimedDec: 50,
      },
    ]);
  });

  it("does not count open own orders as produced", () => {
    const orders = build(
      [],
      [
        queued(
          5,
          "owner",
          "2026-12-27T01:00:00.000Z",
          "2026-12-28T01:00:00.000Z",
          0
        ),
      ]
    );
    expect(ownProduction(orders)).toEqual([]);
    expect(currentOrderStatus(orders).running).toBe(1);
  });

  it("reports fees without a price instead of valuing them at 0", () => {
    const orders = build([
      [
        past(1, "amy", { item_symbol: "TC", rental_fee_quantity: 3 }),
        past(2, "amy", { item_symbol: "RESEARCH", rental_fee_quantity: 4 }),
        past(3, "amy"),
      ],
    ]);
    expect(orders.map((o) => o.feeDec)).toEqual([null, null, 50]);
    expect(unpricedFees(orders)).toEqual([
      { symbol: "TC", quantity: 3 },
      { symbol: "RESEARCH", quantity: 4 },
    ]);
    expect(topRenters(orders)[0].hasUnpriced).toBe(true);
    expect(build([[past(1, "amy")]], [], null)[0].feeDec).toBeNull();
  });

  it("attributes orders to the building that made them", () => {
    const orders = build(
      [[past(1, "amy"), past(2, "amy", { building_type: "" })]],
      QUEUE
    );
    expect(filterOrdersByBuilding(orders, null, ["mill"])).toHaveLength(1);
    expect(filterOrdersByBuilding(orders, null, ["furnace"])).toHaveLength(3);
    expect(filterOrdersByBuilding(orders, 1, [])).toHaveLength(5);
    expect(filterOrdersByBuilding(orders, 9, [])).toHaveLength(0);
    expect(orders.find((o) => o.id === 2)!.buildingType).toBeNull();
  });

  it("filters finished orders by UTC day and keeps open ones", () => {
    const orders = build(
      [
        [
          past(1, "amy", { work_order_end_date: "2026-12-21T00:00:00.000Z" }),
          past(2, "amy", { work_order_end_date: "2026-12-20T23:59:59.000Z" }),
        ],
      ],
      QUEUE
    );
    const ids = (range: "today" | "7d" | "all") =>
      filterOrdersByRange(orders, range, NOW).map((o) => o.id);
    expect(ids("today")).toEqual([10, 11, 12]);
    expect(ids("7d")).toEqual([1, 10, 11, 12]);
    expect(ids("all")).toHaveLength(5);
  });

  it("builds a gapless series whose cumulative end is claimed + unclaimed", () => {
    const orders = build(
      [
        [
          past(1, "amy", { work_order_end_date: "2026-12-24T10:00:00.000Z" }),
          past(2, "bob", { item_symbol: "PLANK" }),
          past(3, "owner"),
        ],
      ],
      QUEUE,
      { BREAD: 2, PLANK: 10 }
    );
    const series = rentalSeries(orders);
    expect(series.dates).toEqual([
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
    ]);
    expect(series.earnedDec).toEqual([50, 0, 250, 20]);
    expect(series.cumulativeDec).toEqual([50, 50, 300, 320]);
    expect(
      series.groups.map((g) => [g.id, g.dec, g.resources, g.orders])
    ).toEqual([
      ["food", [50, 0, 0, 20], [500, 0, 0, 200], [1, 0, 0, 1]],
      ["refined", [0, 0, 250, 0], [0, 0, 500, 0], [0, 0, 1, 0]],
    ]);
  });

  it("groups a long history per week without losing orders", () => {
    const series = rentalSeries(
      build([
        [
          past(1, "amy", { work_order_end_date: "2026-01-01T10:00:00.000Z" }),
          past(2, "amy"),
        ],
      ])
    );
    expect(series.unit).toBe("week");
    expect(series.dates[0]).toBe("2025-12-29");
    expect(series.cumulativeDec.at(-1)).toBe(100);
  });

  it("accepts only positive plot ids", () => {
    expect(parsePlotId("36414")).toBe(36414);
    for (const bad of [null, "", "0", "-1", "1.5", "abc"]) {
      expect(parsePlotId(bad)).toBeNull();
    }
  });
});
