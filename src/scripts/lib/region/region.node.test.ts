import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/backend/api/spl/spl-land-api", () => ({
  fetchRegionData: vi.fn(),
}));
vi.mock("@/lib/backend/log/logger.server", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: vi.fn() },
}));

import { fetchRegionData } from "@/lib/backend/api/spl/spl-land-api";
import { prisma } from "@/lib/prisma";
import { fetchAndProcessRegionData } from "@/scripts/lib/region/region";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("region snapshot", () => {
  it("does not replace the snapshot when any region fetch fails", async () => {
    vi.mocked(fetchRegionData).mockRejectedValueOnce(new Error("API failed"));
    await expect(fetchAndProcessRegionData()).rejects.toThrow("API failed");
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("does not replace the snapshot when all regions are empty", async () => {
    vi.mocked(fetchRegionData).mockResolvedValue({
      deeds: [],
      building_details: [],
      worksite_details: [],
      staking_details: [],
    });
    await expect(fetchAndProcessRegionData()).rejects.toThrow("no deeds");
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
