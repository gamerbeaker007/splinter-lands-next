import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/backend/api/spl/spl-land-api", () => ({
  fetchLandResourceSupply: vi.fn(),
  fetchLandResourcesPools: vi.fn(),
  fetchResourceSupply: vi.fn(),
}));
vi.mock("@/lib/shared/config/splApiConfig", () => ({ SPL_DEV_API: false }));
vi.mock("@/lib/backend/log/logger.server", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { resourceSupply: { upsert: vi.fn() }, $transaction: vi.fn() },
}));

import {
  fetchLandResourceSupply,
  fetchLandResourcesPools,
  fetchResourceSupply,
} from "@/lib/backend/api/spl/spl-land-api";
import { prisma } from "@/lib/prisma";
import { computeAndStoreTotalSupply } from "./resourceSupply";
import type { SplLandPool } from "@/types/spl/landPools";

beforeEach(() => {
  vi.resetAllMocks();
});

describe("resource supply ingestion", () => {
  it("uses one response for every resource and preserves fractional amounts", async () => {
    vi.mocked(fetchLandResourceSupply).mockResolvedValue([
      { symbol: "GRAIN", in_regions: 1.234, in_LPs: 0.567 },
      { symbol: "NEW", in_regions: 1, in_LPs: 0 },
    ]);

    await computeAndStoreTotalSupply(new Date("2026-01-01"));

    expect(fetchLandResourceSupply).toHaveBeenCalledTimes(1);
    expect(fetchResourceSupply).not.toHaveBeenCalled();
    expect(fetchLandResourcesPools).not.toHaveBeenCalled();
    const calls = vi.mocked(prisma.resourceSupply.upsert).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][0].create.in_region?.toString()).toBe("1.234");
    expect(calls[0][0].create.in_lp?.toString()).toBe("0.567");
    expect(calls[0][0].create.total_supply.toString()).toBe("1.801");
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it("falls back to legacy production data only when the endpoint returns 404", async () => {
    vi.mocked(fetchLandResourceSupply).mockRejectedValue(
      Object.assign(new Error("not found"), {
        isAxiosError: true,
        response: { status: 404 },
      })
    );
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      { token_symbol: "GRAIN", resource_quantity: "0.5" } as SplLandPool,
    ]);
    vi.mocked(fetchResourceSupply).mockResolvedValue([{ amount: 1.25 }]);

    await computeAndStoreTotalSupply(new Date("2026-01-01"));

    expect(
      vi.mocked(fetchResourceSupply).mock.calls.map(([name]) => name)
    ).toEqual(["GRAIN", "RESEARCH", "AURA"]);
    const row = vi.mocked(prisma.resourceSupply.upsert).mock.calls[0][0].create;
    expect(row.in_region?.toString()).toBe("1.25");
    expect(row.in_lp?.toString()).toBe("0.5");
    expect(row.total_supply.toString()).toBe("1.75");
  });

  it("does not fall back or write for an invalid response", async () => {
    vi.mocked(fetchLandResourceSupply).mockRejectedValue(
      new Error("invalid supply")
    );
    await expect(computeAndStoreTotalSupply(new Date())).rejects.toThrow(
      "invalid supply"
    );
    expect(fetchResourceSupply).not.toHaveBeenCalled();
    expect(prisma.resourceSupply.upsert).not.toHaveBeenCalled();
  });

  it("does not write when legacy fallback amounts are invalid", async () => {
    vi.mocked(fetchLandResourceSupply).mockRejectedValue(
      Object.assign(new Error("not found"), {
        isAxiosError: true,
        response: { status: 404 },
      })
    );
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      { token_symbol: "GRAIN", resource_quantity: "1" } as SplLandPool,
    ]);
    vi.mocked(fetchResourceSupply).mockResolvedValue([{ amount: NaN }]);
    await expect(computeAndStoreTotalSupply(new Date())).rejects.toThrow(
      "Invalid GRAIN leaderboard amount"
    );
    expect(prisma.resourceSupply.upsert).not.toHaveBeenCalled();
  });
});
