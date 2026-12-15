import type { BuildingDetail, StakingDetail } from "@/generated/prisma/client";
import { buildWorkerPlan, type PlanCaps } from "@/lib/shared/workerPlan";
import {
  type BuildingPlotState,
  selectWorkerPlots,
} from "@/lib/shared/workerPlanBuildings";
import { VERICO_EDITION } from "@/types/editions";
import type { WorkerEligiblePlot } from "@/types/landManager";
import type { SplMarketListing } from "@/types/spl/marketListing";
import type { SplCardDetails } from "@/types/splCardDetails";
import { describe, expect, it } from "vitest";

const PLAYER = "owner";
const NOW = Date.parse("2026-12-07T12:00:00.000Z");

function makePlot(
  index: number,
  building?: {
    staking?: Partial<StakingDetail>;
    detail?: Partial<BuildingDetail>;
  }
): WorkerEligiblePlot {
  return {
    deed_uid: `plot-${index}`,
    plot_id: index,
    region_number: 1,
    plot_number: index,
    buildingDetail: building
      ? ({
          building_type: "mill",
          is_construction: false,
          is_building_active: true,
          ...building.detail,
        } as BuildingDetail)
      : null,
    stakingDetail: building
      ? ({
          total_base_pp_cap: 20_000,
          foreman_base_pp_cap: 40_000,
          total_base_pp: 15_000,
          ...building.staking,
        } as StakingDetail)
      : null,
    worker_count: 1,
    max_workers: 10,
    empty_slots: 9,
    is_powered: true,
    biome_modifiers: {
      fire: 0,
      water: 0,
      life: 0,
      death: 0,
      earth: 0,
      dragon: 0,
    },
  } as unknown as WorkerEligiblePlot;
}

const notRentable: BuildingPlotState = { isRentable: false, workOrders: [] };
const ids = (plots: WorkerEligiblePlot[]) => plots.map((p) => p.deed_uid);

describe("selectWorkerPlots", () => {
  const worksite = makePlot(1);
  const building = makePlot(2, {});

  it("skips building plots unless buildings are included", () => {
    const result = selectWorkerPlots([worksite, building], {
      includeBuildings: false,
      player: PLAYER,
      nowMs: NOW,
    });
    expect(ids(result.plots)).toEqual(["plot-1"]);
    expect(result.warnings[0]).toContain("Include buildings is off");
  });

  it("keeps a building with base PP room, with the room as its limit", () => {
    const result = selectWorkerPlots([worksite, building], {
      includeBuildings: true,
      player: PLAYER,
      nowMs: NOW,
    });
    expect(ids(result.plots)).toEqual(["plot-1", "plot-2"]);
    expect(result.limits.get("plot-2")).toEqual({
      basePpRoom: 5_000,
      noForemen: true,
    });
  });

  it("skips buildings at their cap, without a foreman, or not working", () => {
    const result = selectWorkerPlots(
      [
        makePlot(3, { staking: { total_base_pp: 23_538 } }),
        makePlot(4, { staking: { foreman_base_pp_cap: 0 } }),
        makePlot(5, { detail: { is_construction: true } }),
        makePlot(6, { detail: { is_building_active: false } }),
      ],
      { includeBuildings: true, player: PLAYER, nowMs: NOW }
    );
    expect(result.plots).toEqual([]);
    expect(result.warnings).toHaveLength(2);
  });

  it("rentals: skips rentable buildings, others' running orders, unread plots", () => {
    const othersOrder = {
      player: "renter",
      start_date: "2026-12-07T11:00:00.000Z",
      end_date: "2026-12-07T13:00:00.000Z",
    };
    const result = selectWorkerPlots(
      [
        makePlot(2, {}),
        makePlot(7, {}),
        makePlot(8, {}),
        makePlot(9, {}),
        makePlot(10, {}),
      ],
      {
        includeBuildings: true,
        player: PLAYER,
        nowMs: NOW,
        buildingStates: {
          2: notRentable,
          7: { isRentable: true, workOrders: [] },
          8: { isRentable: false, workOrders: [othersOrder] },
          // A finished order of another player no longer blocks rented cards.
          9: {
            isRentable: false,
            workOrders: [
              { ...othersOrder, end_date: "2026-12-07T11:30:00.000Z" },
            ],
          },
          10: null,
        },
      }
    );
    expect(ids(result.plots)).toEqual(["plot-2", "plot-9"]);
    expect(result.limits.get("plot-2")?.noForemen).toBe(true);
    expect(result.warnings.join(" ")).toMatch(/for rent/);
    expect(result.warnings.join(" ")).toMatch(/other players' work orders/);
    expect(result.warnings.join(" ")).toMatch(/could not read/);
  });
});

describe("buildWorkerPlan on a building", () => {
  const caps: PlanCaps = {
    batchSize: 10,
    maxTotalDec: 0,
    maxPerWorker: 0,
    minLandBasePp: 0,
    minFoil: 0,
    requireTerrainBoost: false,
  };
  const card = {
    id: 1,
    name: "Worker",
    rarity: 1,
    tier: 14,
    color: "Red",
    no_pp: false,
  } as SplCardDetails;
  const listing = (
    uid: string,
    basePp: number,
    price: number,
    edition = 7
  ): SplMarketListing =>
    ({
      market_id: `m-${uid}`,
      uid,
      card_detail_id: 1,
      edition,
      foil: 0,
      gold: false,
      level: 1,
      bcx: 1,
      buy_price: price,
      seller: "seller",
      currency: "DEC",
      land_base_pp: String(basePp),
    }) as SplMarketListing;

  const plan = (listings: SplMarketListing[], noForemen: boolean) => {
    const building = makePlot(2, {});
    return buildWorkerPlan(
      [building],
      caps,
      {
        label: "test",
        loadCandidates: async () => ({
          tuples: [{ card_detail_id: 1, foil: 0, edition: 7, element: "fire" }],
          cards: [card],
          groupedCount: 1,
          ctx: 0,
          warnings: [],
        }),
        fetchListings: async () => listings,
        priceListing: (l) => ({
          total_dec: l.buy_price,
          worker_cap_cost: l.buy_price,
        }),
      },
      new Map([["plot-2", { basePpRoom: 5_000, noForemen }]])
    );
  };

  it("fills only up to the base PP the building can still use", async () => {
    const result = await plan(
      [
        listing("a", 3_000, 10),
        listing("b", 3_000, 10),
        listing("c", 1_500, 10),
        listing("d", 6_000, 1),
      ],
      false
    );
    const picks = result.items[0].picks.map((p) => p.card_uid);
    // "d" is the best value but alone exceeds the room; a + c = 4,500 fit.
    expect(picks.sort()).toEqual(["a", "c"]);
    expect(result.items[0].skip_reason).toContain("base PP cap");
  });

  it("never adds a foreman to a building", async () => {
    const result = await plan(
      [
        listing("foreman", 1_000, 1, VERICO_EDITION),
        listing("plain", 1_000, 10),
      ],
      true
    );
    expect(result.items[0].picks.map((p) => p.card_uid)).toEqual(["plain"]);
  });
});
