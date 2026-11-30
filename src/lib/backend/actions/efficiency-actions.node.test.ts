import { expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getPlayerProductionData: vi.fn(),
  getCachedRegionDataSSR: vi.fn(),
}));

vi.mock("@/lib/backend/api/internal/player-production-data", () => ({
  getPlayerProductionData: mocks.getPlayerProductionData,
}));
vi.mock("@/lib/backend/api/internal/deed-data", () => ({
  getCachedRegionDataSSR: mocks.getCachedRegionDataSSR,
}));

import { getPlayerEfficiency } from "./efficiency-actions";

it("excludes unpriced players from DEC-dependent ranks but keeps plot and PP ranks", async () => {
  mocks.getPlayerProductionData.mockResolvedValue([
    {
      player: "unknown",
      total_dec: null,
      count: 2,
      total_harvest_pp: 20,
      total_base_pp_after_cap: 10,
    },
    {
      player: "priced",
      total_dec: 10,
      count: 1,
      total_harvest_pp: 10,
      total_base_pp_after_cap: 5,
    },
  ]);
  mocks.getCachedRegionDataSSR.mockResolvedValue([]);

  const [unknown, priced] = await getPlayerEfficiency();
  expect(unknown.total_dec_rank).toBeUndefined();
  expect(unknown.LPE_rank).toBeUndefined();
  expect(unknown.total_land_rank).toBeUndefined();
  expect(unknown.count_rank).toBe(1);
  expect(unknown.total_harvest_pp_rank).toBe(1);
  expect(priced.total_dec_rank).toBe(1);
  expect(priced.LPE_rank).toBe(1);
});
