import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/backend/api/spl/spl-land-api", () => ({
  fetchLandResourceSupply: vi.fn(),
}));
vi.mock("@/lib/backend/log/logger.server", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { resourceSupply: { upsert: vi.fn() }, $transaction: vi.fn() },
}));

import { fetchLandResourceSupply } from "@/lib/backend/api/spl/spl-land-api";
import { prisma } from "@/lib/prisma";
import { computeAndStoreTotalSupply } from "./resourceSupply";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("resource supply ingestion", () => {
  it("uses one response for every resource and preserves fractional amounts", async () => {
    vi.mocked(fetchLandResourceSupply).mockResolvedValue([
      { symbol: "GRAIN", in_regions: 1.234, in_LPs: 0.567 },
      { symbol: "TRIFOIL", in_regions: 1, in_LPs: 0 },
    ]);

    await computeAndStoreTotalSupply(new Date("2026-01-01"));

    expect(fetchLandResourceSupply).toHaveBeenCalledTimes(1);
    const calls = vi.mocked(prisma.resourceSupply.upsert).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][0].create.in_region.toString()).toBe("1.234");
    expect(calls[0][0].create.in_lp.toString()).toBe("0.567");
    expect(calls[1][0].create.resource).toBe("TRIFOIL");
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it("does not write when the supply read fails (no legacy fallback)", async () => {
    vi.mocked(fetchLandResourceSupply).mockRejectedValue(
      Object.assign(new Error("not found"), {
        isAxiosError: true,
        response: { status: 404 },
      })
    );
    await expect(computeAndStoreTotalSupply(new Date())).rejects.toThrow(
      "not found"
    );
    expect(prisma.resourceSupply.upsert).not.toHaveBeenCalled();
  });
});
