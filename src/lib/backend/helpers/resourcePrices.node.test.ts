import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/backend/api/spl/spl-land-api", () => ({
  fetchLandResourcesPools: vi.fn(),
}));
vi.mock("@/lib/backend/api/spl/spl-prices-api", () => ({
  getPrices: vi.fn(),
}));
vi.mock("@/lib/backend/log/logger.server", () => ({
  default: { warn: vi.fn() },
}));

import { fetchLandResourcesPools } from "@/lib/backend/api/spl/spl-land-api";
import { getPrices } from "@/lib/backend/api/spl/spl-prices-api";
import { getResourceDECPrices } from "./resourcePrices";
import type { SplLandPool } from "@/types/spl/landPools";

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getPrices).mockResolvedValue({
    dec: 0.001,
    sps: 0.01,
    voucher: 0.01,
    hive: 1,
    hbd: 1,
  });
});

describe("production price inputs", () => {
  it("uses the pool's DEC price for AURA and no derived item prices", async () => {
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      { token_symbol: "GRAIN", dec_price: 2 } as SplLandPool,
      {
        token_symbol: "AURA",
        dec_price: 4,
        resource_quantity: "100",
        dec_quantity: "25",
      } as SplLandPool,
    ]);

    await expect(
      getResourceDECPrices(["GRAIN", "AURA", "SPS"])
    ).resolves.toEqual({
      GRAIN: 0.5,
      AURA: 0.25,
      SPS: 10,
    });
  });

  it.each([
    { pools: [] },
    {
      pools: [
        {
          token_symbol: "AURA",
          dec_price: 1,
          resource_quantity: "0",
          dec_quantity: "0",
        } as SplLandPool,
      ],
    },
  ])(
    "omits unavailable AURA prices without inventing a value",
    async ({ pools }) => {
      vi.mocked(fetchLandResourcesPools).mockResolvedValue(pools);

      await expect(getResourceDECPrices(["AURA", "SPS"])).resolves.toEqual({
        SPS: 10,
      });
    }
  );

  it("only returns prices for liquid pools when requested", async () => {
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      {
        token_symbol: "SEED",
        dec_price: 4,
        resource_quantity: "100",
        dec_quantity: "25",
      } as SplLandPool,
      {
        token_symbol: "ESSENCE",
        dec_price: 1,
        resource_quantity: "0",
        dec_quantity: "0",
      } as SplLandPool,
    ]);

    await expect(
      getResourceDECPrices(["SEED", "ESSENCE", "STORM", "RESEARCH", "SPS"], {
        requireLiquidity: true,
      })
    ).resolves.toEqual({ SEED: 0.25, RESEARCH: 0, SPS: 10 });
  });

  it("requires liquidity only for the selected additional resources", async () => {
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      { token_symbol: "GRAIN", dec_price: 2 } as SplLandPool,
      {
        token_symbol: "SEED",
        dec_price: 4,
        resource_quantity: "100",
        dec_quantity: "25",
      } as SplLandPool,
      {
        token_symbol: "ESSENCE",
        dec_price: 1,
        resource_quantity: "0",
        dec_quantity: "0",
      } as SplLandPool,
    ]);

    await expect(
      getResourceDECPrices(["GRAIN", "SEED", "ESSENCE"], {
        requireLiquidityFor: ["SEED", "ESSENCE"],
      })
    ).resolves.toEqual({ GRAIN: 0.5, SEED: 0.25 });
  });
});
