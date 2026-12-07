import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/backend/api/spl/spl-land-api", () => ({
  fetchLandResourcesPools: vi.fn(),
}));
vi.mock("@/lib/backend/api/spl/spl-prices-api", () => ({
  getPrices: vi.fn(),
}));

import { fetchLandResourcesPools } from "@/lib/backend/api/spl/spl-land-api";
import { getPrices } from "@/lib/backend/api/spl/spl-prices-api";
import { getResourceDECPrices, getTradeHubPrices } from "./resourcePrices";
import type { SplLandPool } from "@/types/spl/landPools";

const pool = (
  token_symbol: string,
  dec_price: number,
  resource_quantity = "100",
  dec_quantity = "25"
) =>
  ({ token_symbol, dec_price, resource_quantity, dec_quantity }) as SplLandPool;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getPrices).mockResolvedValue({
    dec: 0.001,
    sps: 0.01,
    voucher: 0.02,
    hive: 1,
    hbd: 1,
  });
});

describe("resource DEC prices", () => {
  it("prices every liquid pool (AURA included), SPS/VOUCHER from the prices API and RESEARCH at 0", async () => {
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      pool("GRAIN", 2),
      pool("AURA", 4),
      pool("TIN", 0.05),
    ]);

    await expect(getResourceDECPrices()).resolves.toEqual({
      GRAIN: 0.5,
      AURA: 0.25,
      TIN: 20,
      SPS: 10,
      VOUCHER: 20,
      RESEARCH: 0,
    });
  });

  it("leaves out empty pools, whose dec_price of 1 is not a real price", async () => {
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      pool("SEED", 4),
      pool("CBAR", 1, "0", "0"),
      pool("ESSENCE", 1, "10", "0"),
    ]);

    const prices = await getResourceDECPrices();
    expect(prices.SEED).toBe(0.25);
    expect(prices).not.toHaveProperty("CBAR");
    expect(prices).not.toHaveProperty("ESSENCE");
    expect(prices).not.toHaveProperty("AURA");
  });

  it("lists every trade hub pool, liquid or not, for the conversion page", async () => {
    vi.mocked(fetchLandResourcesPools).mockResolvedValue([
      pool("SEED", 4),
      pool("CBAR", 1, "0", "0"),
    ]);

    const { prices, pools } = await getTradeHubPrices();
    expect(pools).toEqual(["SEED", "CBAR"]);
    expect(prices.SEED).toBe(0.25);
    expect(prices).not.toHaveProperty("CBAR");
  });
});
