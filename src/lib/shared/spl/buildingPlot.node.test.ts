import { createSplReads } from "@/lib/shared/spl/splReads";
import { expect, it, vi } from "vitest";

it("requests construction progress only when asked", async () => {
  const get = vi.fn().mockResolvedValue({
    status: "success",
    data: { construction: { projected_end: "2026-12-21T19:36:04.200Z" } },
  });
  const { fetchBuildingPlot } = createSplReads(get);
  const result = await fetchBuildingPlot(3049, true);
  expect(get).toHaveBeenCalledWith("vapi", "/land/buildings/plot/3049", {
    params: { construction: 1 },
  });
  expect(result.construction?.projected_end).toBe("2026-12-21T19:36:04.200Z");
});
