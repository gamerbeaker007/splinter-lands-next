import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/backend/api/spl/spl-land-api", () => ({
  fetchLandResourcesPools: vi.fn(),
}));
vi.mock("@/lib/backend/api/spl/spl-prices-api", () => ({
  getPrices: vi.fn(),
}));
vi.mock("@/lib/backend/log/logger.server", () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { resourceHubMetrics: { createMany: vi.fn() } },
}));

import { fetchLandResourcesPools } from "@/lib/backend/api/spl/spl-land-api";
import { getPrices } from "@/lib/backend/api/spl/spl-prices-api";
import { prisma } from "@/lib/prisma";
import { computeAndStoreResourceHubMetrics } from "./resourceHub";
import type { SplLandPool } from "@/types/spl/landPools";

const pool = (token_symbol: string, resource_price: number): SplLandPool => ({
  id: 1,
  token_symbol,
  is_external_resource: false,
  resource_quantity: "100",
  resource_volume: 0,
  resource_volume_1: 0,
  resource_volume_30: 0,
  resource_price,
  dec_quantity: "100",
  dec_volume: 0,
  dec_volume_1: 0,
  dec_volume_30: 0,
  dec_price: 1,
  total_shares: "0",
  created_date: "2026-01-01T00:00:00Z",
  last_updated_date: "2026-01-01T00:00:00Z",
});

beforeEach(() => {
  vi.resetAllMocks();
});

describe("resource hub ingestion", () => {
  it("derives factors from mint rates but does not estimate an iron factor", async () => {
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      pool("GRAIN", 2),
      pool("WOOD", 8),
      pool("SEED", 6),
      pool("ESSENCE", 400),
      pool("TRIFOIL", 400),
      pool("IRON", 80),
      pool("TIN", 80),
      pool("PLANK", 80),
    ]);
    vi.mocked(getPrices).mockResolvedValue({ dec: 0.001 } as Awaited<
      ReturnType<typeof getPrices>
    >);

    await computeAndStoreResourceHubMetrics(new Date("2026-01-01"));

    const data = vi.mocked(prisma.resourceHubMetrics.createMany).mock
      .calls[0][0]?.data;
    expect(data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ token_symbol: "WOOD", factor: 1 }),
        expect.objectContaining({
          token_symbol: "SEED",
          grain_equivalent: 3,
          factor: 0.15,
          is_external_resource: false,
        }),
        expect.objectContaining({ token_symbol: "ESSENCE", factor: 1 }),
        expect.objectContaining({ token_symbol: "TRIFOIL", factor: 1 }),
        expect.objectContaining({
          token_symbol: "IRON",
          grain_equivalent: null,
          factor: null,
        }),
        expect.objectContaining({ token_symbol: "TIN", factor: null }),
        expect.objectContaining({ token_symbol: "PLANK", factor: null }),
      ])
    );
  });

  it("does not assume iron is the only ore even when other ore pools are absent", async () => {
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      pool("GRAIN", 2),
      pool("IRON", 80),
    ]);
    vi.mocked(getPrices).mockResolvedValue({ dec: 0.001 } as Awaited<
      ReturnType<typeof getPrices>
    >);

    await computeAndStoreResourceHubMetrics(new Date("2026-01-01"));

    const data = vi.mocked(prisma.resourceHubMetrics.createMany).mock
      .calls[0][0]?.data;
    expect(data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          token_symbol: "IRON",
          grain_equivalent: null,
          factor: null,
        }),
      ])
    );
  });

  it("does not compute factors from empty pools' nominal prices", async () => {
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      pool("GRAIN", 2),
      { ...pool("IRON", 80), resource_quantity: "0", dec_quantity: "0" },
    ]);
    vi.mocked(getPrices).mockResolvedValue({ dec: 0.001 } as Awaited<
      ReturnType<typeof getPrices>
    >);

    await computeAndStoreResourceHubMetrics(new Date("2026-01-01"));
    let data = vi.mocked(prisma.resourceHubMetrics.createMany).mock.calls[0][0]
      ?.data;
    expect(data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          token_symbol: "IRON",
          grain_equivalent: null,
          factor: null,
        }),
      ])
    );

    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      { ...pool("GRAIN", 2), resource_quantity: "0", dec_quantity: "0" },
      pool("WOOD", 8),
    ]);
    await computeAndStoreResourceHubMetrics(new Date("2026-01-02"));
    data = vi.mocked(prisma.resourceHubMetrics.createMany).mock.calls[1][0]
      ?.data;
    expect(data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          token_symbol: "GRAIN",
          grain_equivalent: null,
          factor: null,
        }),
        expect.objectContaining({
          token_symbol: "WOOD",
          grain_equivalent: null,
          factor: null,
        }),
      ])
    );
  });

  it("stores the DEC burnt by the trade hub fee (half the fee)", async () => {
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      { ...pool("GRAIN", 2), dec_volume_1: 1000 },
    ]);
    vi.mocked(getPrices).mockResolvedValue({ dec: 0.001 } as Awaited<
      ReturnType<typeof getPrices>
    >);

    await computeAndStoreResourceHubMetrics(new Date("2026-12-08"));

    const data = vi.mocked(prisma.resourceHubMetrics.createMany).mock
      .calls[0][0]?.data;
    // 5% fee, 2.5% of the swap value is burnt.
    expect(data).toEqual([
      expect.objectContaining({ token_symbol: "GRAIN", burned_dec: 25 }),
    ]);
  });
});
