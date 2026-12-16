import { clearBrowserCaches } from "@/lib/frontend/browser-cache";
import { getBulkRegionData, getRegionGrain } from "@/lib/frontend/land-data";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchRegionOverview: vi.fn(),
  fetchSplHarvestableResources: vi.fn(),
}));
vi.mock("@/lib/frontend/splSession", () => ({
  getSplSession: () => ({ username: "player", token: "token" }),
}));
vi.mock("@/lib/frontend/spl-browser-api", () => ({
  splBrowser: {
    fetchRegionOverview: mocks.fetchRegionOverview,
    fetchSplHarvestableResources: mocks.fetchSplHarvestableResources,
  },
}));

describe("region overview failures", () => {
  beforeEach(() => {
    clearBrowserCaches();
    vi.clearAllMocks();
    mocks.fetchSplHarvestableResources.mockResolvedValue([]);
  });

  it("reports failed overviews instead of zero balances and retries later", async () => {
    mocks.fetchRegionOverview.mockRejectedValueOnce(new Error("unavailable"));
    await expect(getBulkRegionData(["R1"])).rejects.toThrow(
      "Failed to load region overview for R1: unavailable"
    );
    mocks.fetchRegionOverview.mockResolvedValueOnce({
      grain: { regional_grain: 17 },
    });
    await expect(getRegionGrain(["R1"])).resolves.toEqual({ R1: 17 });
    expect(mocks.fetchRegionOverview).toHaveBeenCalledTimes(2);
  });
});
