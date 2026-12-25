import { describe, expect, it } from "vitest";
import {
  marketProducerOf,
  rankMarketCandidates,
} from "@/lib/shared/buildings/upgrade-market";
import type { SplBuildingCandidate } from "@/types/spl/buildingWorkOrders";

const NOW = Date.parse("2026-12-22T00:00:00Z");
const at = (hours: number) => new Date(NOW + hours * 3_600_000).toISOString();

const candidate = (
  over: Partial<SplBuildingCandidate>
): SplBuildingCandidate => ({
  plot_id: 1,
  building_type: "sawmill",
  building_owner: "bob",
  region_uid: "r1",
  region_number: 1,
  tract_number: 2,
  plot_number: 3,
  territory: "t",
  biome: "Forest",
  building_level: 2,
  is_rentable: true,
  rent_percent: 0.1,
  building_work_order_pp: 5_000,
  min_items_in_work_order: 1,
  max_items_in_work_order: 1_000,
  max_work_order_hours: 100,
  queued_orders: 0,
  max_queue_size: 5,
  work_order_pp_discount: 0.05,
  grain_food_discount: -0.1,
  duration_hours: 4,
  expected_start_date: at(1),
  expected_end_date: at(5),
  ...over,
});

describe("rankMarketCandidates", () => {
  const cheapSlow = candidate({
    plot_id: 1,
    rent_percent: 0.02,
    expected_end_date: at(50),
  });
  const pricyFast = candidate({
    plot_id: 2,
    rent_percent: 0.3,
    expected_end_date: at(2),
  });
  const full = candidate({
    plot_id: 3,
    rent_percent: 0,
    queued_orders: 5,
    max_queue_size: 5,
  });
  const closed = candidate({ plot_id: 4, rent_percent: 0, is_rentable: false });

  it("orders by rent for cheapest and by end for fastest", () => {
    const all = [pricyFast, cheapSlow];
    expect(
      rankMarketCandidates(all, "cheapest", "me").map((c) => c.plot_id)
    ).toEqual([1, 2]);
    expect(
      rankMarketCandidates(all, "fastest", "me").map((c) => c.plot_id)
    ).toEqual([2, 1]);
  });

  it("skips full queues and buildings not for rent, but keeps the player's own", () => {
    const own = candidate({
      plot_id: 5,
      building_owner: "me",
      is_rentable: false,
      rent_percent: 0.4,
      expected_end_date: at(30),
    });
    expect(
      rankMarketCandidates(
        [full, closed, cheapSlow, own],
        "cheapest",
        "me"
      ).map((c) => c.plot_id)
    ).toEqual([5, 1]);
  });
});

describe("marketProducerOf", () => {
  it("maps the candidate's PP, rent, affinity and queue wait", () => {
    expect(marketProducerOf(candidate({}), "me", "fire", NOW)).toEqual({
      key: "market:1",
      building: "sawmill",
      label: "Sawmill L2 · T-001-02-003 (bob)",
      level: 2,
      affinity: "earth",
      ppPerHour: 5_000,
      ppDiscount: 0.05,
      foodDiscount: -0.1,
      rentPercent: 0.1,
      waitHours: 1,
    });
  });

  it("returns null for an unknown building type", () => {
    expect(
      marketProducerOf(candidate({ building_type: "x" }), "me", "fire", NOW)
    ).toBeNull();
  });
});
