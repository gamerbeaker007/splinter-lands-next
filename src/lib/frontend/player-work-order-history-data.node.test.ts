import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPlayerWorkOrderHistory,
  mergePlayerWorkOrderHistory,
} from "@/lib/frontend/player-work-order-history-data";
import { clearBrowserCaches } from "@/lib/frontend/browser-cache";

const mocks = vi.hoisted(() => ({
  history: vi.fn(),
  plot: vi.fn(),
  mapDeeds: vi.fn(),
}));

vi.mock("@/lib/frontend/land-production-data", () => ({
  loadPlayerDeeds: vi.fn().mockResolvedValue({}),
}));
vi.mock("@/lib/frontend/spl-browser-api", () => ({
  splBrowser: {
    fetchPlotWorkOrderHistory: mocks.history,
    fetchBuildingPlot: mocks.plot,
  },
}));
vi.mock("@/lib/shared/deedMapping", () => ({
  mapRegionDataToDeedComplete: mocks.mapDeeds,
}));

const deed = (plot_id: number) => ({
  plot_id,
  buildingDetail: { building_type: "mill", is_construction: false },
  worksiteDetail: null,
});
const order = (id: number) => ({ work_order_id: id });
const queue = (...ids: number[]) => ({
  current_building: { work_orders: ids.map((id) => ({ id })) },
});

describe("player work order history data", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    clearBrowserCaches();
    mocks.mapDeeds.mockReturnValue([deed(1), deed(2)]);
    mocks.plot.mockResolvedValue(queue());
    mocks.history.mockResolvedValue({ total_count: 1, orders: [order(1)] });
  });

  it("reads every page and drops orders that shifted onto the next one", async () => {
    mocks.history
      .mockResolvedValueOnce({ total_count: 3, orders: [order(3), order(2)] })
      .mockResolvedValueOnce({ total_count: 4, orders: [order(2), order(1)] });
    const data = await getPlayerWorkOrderHistory("paging", 1);
    expect(mocks.history.mock.calls).toEqual([
      [1, { limit: 100, offset: 0 }],
      [1, { limit: 100, offset: 2 }],
    ]);
    expect(data.histories[1]!.orders.map((o) => o.work_order_id)).toEqual([
      3, 2, 1,
    ]);
  });

  it("reads one plot for a plot, reuses the cache, and refreshes past it", async () => {
    await getPlayerWorkOrderHistory("scope", 1);
    expect(mocks.history).toHaveBeenCalledTimes(1);
    expect(mocks.plot).toHaveBeenCalledTimes(1);
    await getPlayerWorkOrderHistory("scope", null);
    expect(mocks.history.mock.calls.map(([id]) => id)).toEqual([1, 2]);
    await getPlayerWorkOrderHistory("scope", 1, true);
    expect(mocks.history.mock.calls.map(([id]) => id)).toEqual([1, 2, 1]);
  });

  it("re-reads a cached history when a queued order was claimed", async () => {
    vi.useFakeTimers();
    mocks.plot.mockResolvedValueOnce(queue(7));
    await getPlayerWorkOrderHistory("claims", 1);
    // The queue memo expires; the history outlives it.
    await vi.advanceTimersByTimeAsync(20_000);
    mocks.history.mockResolvedValue({
      total_count: 2,
      orders: [order(7), order(1)],
    });
    const data = await getPlayerWorkOrderHistory("claims", 1);
    expect(mocks.history).toHaveBeenCalledTimes(2);
    expect(data.histories[1]!.orders).toHaveLength(2);
    vi.useRealTimers();
  });

  it("reports a failed plot and keeps the older data on a refresh", async () => {
    const before = await getPlayerWorkOrderHistory("failing", null);
    expect(before.failedPlotIds).toEqual([]);
    mocks.history.mockImplementation(async (id: number) => {
      if (id === 2) throw new Error("HTTP 500");
      return { total_count: 1, orders: [order(9)] };
    });
    const next = await getPlayerWorkOrderHistory("failing", null, true);
    expect(next.failedPlotIds).toEqual([2]);
    const merged = mergePlayerWorkOrderHistory(before, next);
    expect(merged.failedPlotIds).toEqual([2]);
    expect(merged.histories[1]!.orders).toEqual([order(9)]);
    expect(merged.histories[2]!.orders).toEqual([order(1)]);
  });

  it("reads the history of a plot without a building, but no queue", async () => {
    const data = await getPlayerWorkOrderHistory("empty", 99);
    expect(mocks.plot).not.toHaveBeenCalled();
    expect(data.histories[99]!.orders).toHaveLength(1);
    expect(data.failedPlotIds).toEqual([]);
  });
});
