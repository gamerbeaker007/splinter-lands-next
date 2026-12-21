import { describe, expect, it } from "vitest";
import {
  advancesSeenMark,
  countUnreadOrders,
  seenMarkOf,
  isInstantWorkOrder,
  workOrderShares,
  workOrderTax,
  workOrderTimes,
} from "@/lib/shared/buildings/work-order-history";
import type { SplWorkOrderHistoryEntry } from "@/types/spl/buildingWorkOrders";

/** Order 632 of the SPL history sample (instant, Time Crystals, rented). */
const order: SplWorkOrderHistoryEntry = {
  work_order_id: 632,
  work_order_owner: "beaker007",
  item_type: "LR",
  item_symbol: "GRANITE",
  destination_region_uid: "PR-PNW-4",
  building_type: "furnace",
  building_level: 5,
  building_owner: "white-walker-13",
  plot_id: 7787,
  min_allowed_work_order_pp: 284179.999,
  total_pp_spent: 1200000,
  time_crystal_pp_spent: 1200000,
  time_crystals_used: 120,
  total_quantity: 1200,
  player_quantity: 937.2,
  uncaptured_tax_quantity: 40.8,
  castle_tax_quantity: 21.96,
  keep_tax_quantity: 57.24,
  transport_fee_quantity: 60,
  rental_fee_quantity: 82.8,
  work_order_created_date: "2026-12-07T08:22:00.000Z",
  work_order_start_date: "2026-12-07T08:22:00.000Z",
  work_order_end_date: "2026-12-07T08:22:00.000Z",
  work_order_original_start_date: "2026-12-07T08:22:00.000Z",
  work_order_original_end_date: "2026-12-07T08:22:00.000Z",
  work_order_claim_date: "2026-12-07T08:22:00.000Z",
  claim_trx_id: "15805f88a753e16ab23a477f29d89f890ce07cdd",
};

const claimed = (id: number, claimDate: string) => ({
  work_order_id: id,
  work_order_claim_date: claimDate,
});

describe("work order history unread", () => {
  const history = [
    claimed(632, "2026-12-07T08:22:00.000Z"),
    claimed(554, "2026-12-06T16:16:24.000Z"),
    // Claimed together (one tx): the same claim date.
    claimed(398, "2026-12-05T11:09:09.000Z"),
    claimed(399, "2026-12-05T11:09:09.000Z"),
  ];

  it("counts everything when nothing was seen", () => {
    expect(countUnreadOrders(history, null)).toBe(4);
  });

  it("counts only orders claimed after the mark", () => {
    const seen = { claimDate: "2026-12-05T11:09:09.000Z", workOrderId: 398 };
    expect(countUnreadOrders(history, seen)).toBe(2);
  });

  it("takes the last claimed order as the mark, whatever the id order", () => {
    expect(seenMarkOf([...history].reverse())).toEqual({
      claimDate: "2026-12-07T08:22:00.000Z",
      workOrderId: 632,
    });
    expect(seenMarkOf([])).toBeNull();
  });

  it("never moves the mark back", () => {
    const seen = { claimDate: "2026-12-06T16:16:24.000Z", workOrderId: 554 };
    expect(advancesSeenMark(null, seen)).toBe(true);
    expect(
      advancesSeenMark(seen, {
        claimDate: "2026-12-05T11:09:09.000Z",
        workOrderId: 398,
      })
    ).toBe(false);
    expect(advancesSeenMark(seen, seen)).toBe(false);
  });
});

describe("work order history details", () => {
  it("lists what the player got and every fee", () => {
    expect(workOrderShares(order)).toEqual([
      { label: "To you", quantity: 937.2 },
      { label: "Taxes (Uncaptured)", quantity: 40.8 },
      { label: "Taxes (Castle)", quantity: 21.96 },
      { label: "Taxes (Keep)", quantity: 57.24 },
      { label: "Transport Fee", quantity: 60 },
      { label: "Rental Fee", quantity: 82.8 },
    ]);
    expect(workOrderTax(order)).toBeCloseTo(120);
  });

  it("leaves out fees that took nothing", () => {
    const own = { ...order, transport_fee_quantity: 0, rental_fee_quantity: 0 };
    expect(workOrderShares(own).map((share) => share.label)).toEqual([
      "To you",
      "Taxes (Uncaptured)",
      "Taxes (Castle)",
      "Taxes (Keep)",
    ]);
  });

  it("splits the order's time into queue, work and waiting for a claim", () => {
    expect(
      workOrderTimes({
        ...order,
        work_order_created_date: "2026-12-03T15:00:00.000Z",
        work_order_start_date: "2026-12-03T15:30:00.000Z",
        work_order_end_date: "2026-12-03T17:00:00.000Z",
        work_order_original_end_date: "2026-12-03T18:00:00.000Z",
        work_order_claim_date: "2026-12-04T06:00:00.000Z",
      })
    ).toEqual({
      queuedHours: 0.5,
      workHours: 1.5,
      unclaimedHours: 13,
      savedHours: 1,
    });
  });
});

describe("isInstantWorkOrder", () => {
  it("is instant with Time Crystals and no time from placing to finishing", () => {
    expect(isInstantWorkOrder(order)).toBe(true);
  });

  it("is not instant without Time Crystals", () => {
    expect(
      isInstantWorkOrder({
        ...order,
        time_crystals_used: 0,
        time_crystal_pp_spent: 0,
      })
    ).toBe(false);
  });

  it("is not instant when Time Crystals only sped it up", () => {
    expect(
      isInstantWorkOrder({
        ...order,
        work_order_end_date: "2026-12-07T09:22:00.000Z",
      })
    ).toBe(false);
  });
});
