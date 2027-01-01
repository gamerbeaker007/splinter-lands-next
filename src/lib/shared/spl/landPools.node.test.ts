import { describe, expect, it, vi } from "vitest";
import { SPL_VAPI } from "@/lib/shared/config/spl-endpoints";
import type { SplLandPool } from "@/types/spl/landPools";
import type { SplGet } from "./splTransport";
import { createSplReads } from "./splReads";

describe("fetchLandLiquidityPools", () => {
  it("uses the full pools endpoint, which includes wallet-level VOUCHER", async () => {
    const voucherPool = {
      token_symbol: "VOUCHER",
      resource_quantity: "1739807.632",
      dec_quantity: "44591305.556",
    } as SplLandPool;
    const get = vi.fn<SplGet>(async () => ({
      status: "success",
      data: [voucherPool],
    }));

    await expect(
      createSplReads(get).fetchLandLiquidityPools()
    ).resolves.toEqual([voucherPool]);
    expect(get).toHaveBeenCalledWith("vapi", SPL_VAPI.LAND_LIQUIDITY_POOLS);
  });
});
