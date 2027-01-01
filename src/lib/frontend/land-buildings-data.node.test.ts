import {
  getBuildingsPageData,
  getPlayerQueuedResourceTotals,
} from "@/lib/frontend/land-buildings-data";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  loadPlayerDeeds: vi.fn(),
  mapDeeds: vi.fn(),
  fetchBuildingWorkOrders: vi.fn(),
  fetchBuildingPlot: vi.fn(),
}));

vi.mock("@/lib/frontend/land-production-data", () => ({
  loadPlayerDeeds: mocks.loadPlayerDeeds,
}));
vi.mock("@/lib/frontend/splSession", () => ({
  getSplSession: () => ({ username: "beaker007" }),
}));
vi.mock("@/lib/frontend/spl-browser-api", () => ({
  splBrowser: {
    fetchBuildingWorkOrders: mocks.fetchBuildingWorkOrders,
    fetchBuildingPlot: mocks.fetchBuildingPlot,
  },
}));
vi.mock("@/lib/shared/deedMapping", () => ({
  mapRegionDataToDeedComplete: mocks.mapDeeds,
}));

describe("building construction reads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.loadPlayerDeeds.mockResolvedValue({});
    mocks.fetchBuildingWorkOrders.mockResolvedValue({ orders: [] });
    mocks.mapDeeds.mockReturnValue([
      {
        plot_id: 3049,
        buildingDetail: { building_type: "mill", is_construction: true },
        worksiteDetail: null,
      },
      {
        plot_id: 3050,
        buildingDetail: { building_type: "mill", is_construction: false },
        worksiteDetail: null,
      },
    ]);
  });

  it("reads progress instead of a queue for construction, and refreshes it", async () => {
    mocks.fetchBuildingPlot.mockImplementation(async (id, construction) =>
      construction
        ? { construction: { projected_end: "2026-12-21T19:36:04.200Z" } }
        : { current_building: { work_orders: [] } }
    );
    const result = await getBuildingsPageData(true);
    expect(mocks.fetchBuildingPlot).toHaveBeenCalledWith(3049, true);
    expect(mocks.fetchBuildingPlot).toHaveBeenCalledWith(3050);
    expect(result.constructions[3049]?.projected_end).toBe(
      "2026-12-21T19:36:04.200Z"
    );
    expect(result.error).toBeUndefined();
    await getBuildingsPageData(true);
    expect(mocks.fetchBuildingPlot).toHaveBeenCalledTimes(4);
  });

  it("reports missing construction progress separately from queue failures", async () => {
    mocks.fetchBuildingPlot.mockImplementation(async (id, construction) =>
      construction ? { construction: null } : { current_building: null }
    );
    const result = await getBuildingsPageData(true);
    expect(result.error).toContain("queue and settings of 1 building");
    expect(result.error).toContain("construction progress for 1 building");
  });

  it("sums unclaimed work-order received amounts by item without plot reads", async () => {
    mocks.fetchBuildingWorkOrders.mockResolvedValue({
      orders: [
        { item_symbol: "BREAD", player_quantity: 12 },
        { item_symbol: "BREAD", player_quantity: 8 },
        { item_symbol: "ORE", player_quantity: 3 },
      ],
    });

    await expect(
      getPlayerQueuedResourceTotals("QueueTotalsTest")
    ).resolves.toEqual({ BREAD: 20, ORE: 3 });
    expect(mocks.fetchBuildingWorkOrders).toHaveBeenCalledWith(
      "queuetotalstest"
    );
    expect(mocks.fetchBuildingPlot).not.toHaveBeenCalled();
    expect(mocks.loadPlayerDeeds).not.toHaveBeenCalled();
  });
});
