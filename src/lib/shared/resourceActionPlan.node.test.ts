import { describe, expect, it } from "vitest";
import { WALLET_REGION_UID } from "./poolPositionUtils";
import { planResourceAction } from "./resourceActionPlan";
import type { SplLandPool, SplPlayerPoolPosition } from "@/types/spl/landPools";

const voucherPool = {
  token_symbol: "VOUCHER",
  resource_quantity: "1000",
  dec_quantity: "5000",
  total_shares: "100",
} as SplLandPool;

const payload = (op: [string, object]) =>
  JSON.parse((op[1] as { json: string }).json);

const common = {
  username: "player",
  symbol: "VOUCHER",
  fromRegion: WALLET_REGION_UID,
  toRegion: WALLET_REGION_UID,
  toResource: "",
  balances: {},
  pools: [voucherPool],
  dec: 1000,
  positions: {},
};

describe("voucher pool actions", () => {
  it("deposits from the wallet balance", () => {
    const plan = planResourceAction({
      ...common,
      action: "pool",
      amount: 10,
      balances: { [WALLET_REGION_UID]: { VOUCHER: 10 } },
    });

    expect("op" in plan && payload(plan.op)).toMatchObject({
      op: "add_liquidity",
      region_uid: "",
      resource_symbol: "VOUCHER",
      resource_amount: 10,
    });
  });

  it("rejects a deposit above the wallet balance", () => {
    const plan = planResourceAction({
      ...common,
      action: "pool",
      amount: 11,
      balances: { [WALLET_REGION_UID]: { VOUCHER: 10 } },
    });

    expect(plan).toMatchObject({ error: "Insufficient VOUCHER (have 10)" });
  });

  it("withdraws only the unlocked voucher shares to the wallet", () => {
    const position: SplPlayerPoolPosition = {
      symbol: "VOUCHER",
      shares: 10,
      vestingShares: 5,
    };
    const plan = planResourceAction({
      ...common,
      action: "pool_withdraw",
      amount: 100,
      positions: { VOUCHER: position },
    });

    expect("op" in plan && payload(plan.op)).toMatchObject({
      op: "remove_liquidity",
      region_uid: "",
      resource_symbol: "VOUCHER",
      shares_out: 0.5,
    });
  });

  it("does not allow withdrawing locked voucher shares", () => {
    const plan = planResourceAction({
      ...common,
      action: "pool_withdraw",
      amount: 100,
      positions: {
        VOUCHER: { symbol: "VOUCHER", shares: 10, vestingShares: 10 },
      },
    });

    expect(plan).toMatchObject({
      error: "No unlocked pool shares to withdraw",
    });
  });
});
