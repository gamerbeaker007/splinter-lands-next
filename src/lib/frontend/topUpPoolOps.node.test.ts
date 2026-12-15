import {
  buildTopUpPoolPlan,
  TopUpPoolParams,
} from "@/lib/frontend/topUpPoolOps";
import { TOP_UP_POOL_SAFETY_MARGIN } from "@/types/landManager";
import { SplProductionOverviewRegion } from "@/types/spl/landManager";
import { SplLandPool } from "@/types/spl/landPools";
import { describe, expect, it } from "vitest";

// The `swap_resource` strategy is the only one that spends a resource other than
// the one it funds, so these tests pin the invariant that makes it safe: a donor
// never gives up the resource its OWN top-up needs.

const pool = (
  symbol: string,
  resourceQty: number,
  decQty: number
): SplLandPool =>
  ({
    id: 1,
    token_symbol: symbol,
    resource_quantity: String(resourceQty),
    dec_quantity: String(decQty),
    total_shares: "1000000",
  }) as SplLandPool;

// Deep pools, so price impact stays small enough for the arithmetic to be easy
// to reason about while still being real AMM math.
const POOLS = [
  pool("GRAIN", 100_000_000, 2_000_000),
  pool("WOOD", 20_000_000, 1_000_000),
  pool("STONE", 5_000_000, 500_000),
  pool("IRON", 1_000_000, 300_000),
];

const region = (uid: string, name: string): SplProductionOverviewRegion =>
  ({ region_uid: uid, name }) as SplProductionOverviewRegion;

const REGIONS = [region("R1", "Region One")];

/** GRAIN is short, WOOD is abundant — the case the strategy exists for. */
function params(overrides: Partial<TopUpPoolParams> = {}): TopUpPoolParams {
  return {
    regions: REGIONS,
    balances: { R1: { GRAIN: 0, WOOD: 500_000, STONE: 0, IRON: 0 } },
    pools: POOLS,
    decBalance: 0,
    strategies: ["swap_resource"],
    // These regions produce none of what they burn, so the external need equals
    // the gross consumption — the targets are unchanged by the netting.
    weeklyConsumption: { GRAIN: 100_000, WOOD: 50_000, STONE: 0, IRON: 0 },
    weeklyExternalNeed: { GRAIN: 100_000, WOOD: 50_000, STONE: 0, IRON: 0 },
    ...overrides,
  };
}

const forSymbol = (plan: ReturnType<typeof buildTopUpPoolPlan>, sym: string) =>
  plan.resources.find((r) => r.symbol === sym)!;

describe("Top Up Pools — swap_resource", () => {
  it("covers a GRAIN target from surplus WOOD with an empty wallet", () => {
    const plan = buildTopUpPoolPlan(params());
    const grain = forSymbol(plan, "GRAIN");

    expect(grain.status).toBe("READY");
    expect(grain.total_resource).toBeGreaterThanOrEqual(grain.target - 0.001);

    // One swap for the resource side, one sale for the DEC side (wallet is 0).
    const swap = grain.funding.find((f) => f.kind === "swap")!;
    const sell = grain.funding.find((f) => f.kind === "sell")!;
    expect(swap.from_symbol).toBe("WOOD");
    expect(swap.resource_out).toBeGreaterThanOrEqual(grain.target - 0.001);
    expect(sell.from_symbol).toBe("WOOD");
    expect(sell.dec_out).toBeGreaterThanOrEqual(grain.total_dec);
  });

  it("leaves the donor's own top-up intact", () => {
    // WOOD funds itself from what it holds, so this is the case where GRAIN's
    // swap could plausibly starve it.
    const plan = buildTopUpPoolPlan(
      params({
        strategies: ["use_owned_dec", "swap_resource"],
        decBalance: 100_000,
      })
    );
    const grain = forSymbol(plan, "GRAIN");
    const wood = forSymbol(plan, "WOOD");

    expect(grain.status).toBe("READY");
    expect(
      grain.funding.some((f) => f.kind === "swap" && f.from_symbol === "WOOD")
    ).toBe(true);

    // WOOD is planned after GRAIN, against the balance GRAIN's swap left behind.
    expect(wood.status).toBe("READY");
    expect(wood.available_resource).toBeGreaterThanOrEqual(wood.target);
  });

  it("never spends the donor's reserve, even when the target is huge", () => {
    // 105k WOOD reserved (50k/week × 1.1 target + 50k consumed), so at most
    // 395k of the 500k stored may ever be swapped away — nowhere near enough
    // for this GRAIN target.
    const plan = buildTopUpPoolPlan(
      params({
        strategies: ["use_owned_dec", "swap_resource"],
        decBalance: 100_000,
        weeklyConsumption: { GRAIN: 10_000_000, WOOD: 50_000 },
        weeklyExternalNeed: { GRAIN: 10_000_000, WOOD: 50_000 },
      })
    );
    const grain = forSymbol(plan, "GRAIN");
    const wood = forSymbol(plan, "WOOD");

    // The target is unreachable, so GRAIN is skipped whole rather than eating
    // into WOOD — and the attempt says why.
    expect(grain.status).toBe("SKIPPED");
    expect(grain.attempts.some((a) => a.strategy === "swap_resource")).toBe(
      true
    );
    expect(wood.status).toBe("READY");
    expect(wood.available_resource).toBe(500_000);
  });

  it("is never used unless it is in the strategy list", () => {
    const plan = buildTopUpPoolPlan(params({ strategies: ["use_owned_dec"] }));
    const grain = forSymbol(plan, "GRAIN");

    expect(grain.status).toBe("SKIPPED");
    expect(grain.funding).toEqual([]);
  });
});

describe("Top Up Pools — targets are sized on the external need", () => {
  it("applies the safety margin to the net need, not the gross burn", () => {
    const plan = buildTopUpPoolPlan(
      params({
        strategies: ["buy_resources"],
        decBalance: 10_000_000,
        weeklyConsumption: { GRAIN: 100_000, WOOD: 50_000 },
        weeklyExternalNeed: { GRAIN: 25_000, WOOD: 50_000 },
      })
    );
    const grain = forSymbol(plan, "GRAIN");

    expect(grain.weekly_consumption).toBe(100_000);
    expect(grain.weekly_external_need).toBe(25_000);
    expect(grain.target).toBeCloseTo(25_000 * TOP_UP_POOL_SAFETY_MARGIN, 3);
    expect(grain.status).toBe("READY");
  });

  it("scales the weekly external need to the elapsed top-up window", () => {
    const plan = buildTopUpPoolPlan(
      params({
        strategies: ["buy_resources"],
        decBalance: 10_000_000,
        weeklyConsumption: { GRAIN: 100_000 },
        weeklyExternalNeed: { GRAIN: 25_000 },
        productionWindowHours: 3,
        productionWindowSource: "db",
      })
    );
    const grain = forSymbol(plan, "GRAIN");
    const log = plan.log.join("\n");

    expect(grain.weekly_consumption).toBe(100_000);
    expect(grain.weekly_external_need).toBe(25_000);
    expect(grain.target).toBeCloseTo(
      (25_000 * 3 * TOP_UP_POOL_SAFETY_MARGIN) / 168,
      3
    );
    expect(log).toContain(
      "This top-up covers since the last successful run, plus a 10% margin."
    );
    expect(log).toContain("Top-up window: 3h (from last successful Top Up).");
    expect(log).toContain("External need in this window: 446.429 GRAIN");
    expect(log).toContain("Target this execution: 491.071 GRAIN");
    expect(log).not.toContain("roughly once per week");
  });

  it("scales swap donor reserves to the elapsed window", () => {
    const plan = buildTopUpPoolPlan(
      params({
        balances: { R1: { GRAIN: 0, WOOD: 10_000, STONE: 0, IRON: 0 } },
        strategies: ["swap_resource"],
        decBalance: 1_000,
        weeklyConsumption: { GRAIN: 100_000, WOOD: 50_000 },
        weeklyExternalNeed: { GRAIN: 100_000, WOOD: 50_000 },
        productionWindowHours: 4,
        productionWindowSource: "db",
      })
    );
    const grain = forSymbol(plan, "GRAIN");
    const woodSwap = grain.funding.find(
      (step) => step.kind === "swap" && step.from_symbol === "WOOD"
    );

    // A 4-hour window reserves 2,500 WOOD: 1,190.476 for gross consumption
    // and 1,309.524 for its external-need top-up target.
    expect(grain.status).toBe("READY");
    expect(woodSwap).toBeDefined();
    expect(woodSwap!.kind).toBe("swap");
    if (woodSwap?.kind === "swap") {
      expect(woodSwap.in_amount).toBeLessThan(7_500);
    }
  });

  it("skips a resource the regions fully produce themselves", () => {
    const plan = buildTopUpPoolPlan(
      params({
        strategies: ["buy_resources"],
        decBalance: 10_000_000,
        weeklyConsumption: { GRAIN: 100_000, WOOD: 50_000 },
        weeklyExternalNeed: { GRAIN: 0, WOOD: 50_000 },
      })
    );
    const grain = forSymbol(plan, "GRAIN");

    expect(grain.status).toBe("SKIPPED");
    expect(grain.skip_reason).toContain("produce everything they consume");
    expect(grain.additions).toEqual([]);
    // WOOD, which still has a deficit, is planned as usual.
    expect(forSymbol(plan, "WOOD").status).toBe("READY");
  });

  it("reports the per-hour breakdown behind the target", () => {
    const plan = buildTopUpPoolPlan(
      params({
        strategies: ["buy_resources"],
        decBalance: 10_000_000,
        weeklyConsumption: { GRAIN: 481.875 * 168 },
        weeklyExternalNeed: { GRAIN: 122.505 * 168 },
        hourlyRates: {
          consumed: { GRAIN: 481.875 },
          produced: { GRAIN: 359.37 },
          externalNeed: { GRAIN: 122.505 },
        },
      })
    );
    const grain = forSymbol(plan, "GRAIN");

    expect(grain.consumed_per_hour).toBe(481.875);
    expect(grain.produced_per_hour).toBe(359.37);
    expect(grain.external_need_per_hour).toBe(122.505);
    expect(grain.weekly_external_need).toBeCloseTo(20_580.84, 2);
    expect(plan.log.join("\n")).toContain("External need: 122.505/hr");
  });
});

describe("Top Up Pools — participating resources", () => {
  it("plans only the resources a harvest burns, in resource order", () => {
    const plan = buildTopUpPoolPlan(
      params({
        weeklyConsumption: { WOOD: 50_000, GRAIN: 100_000, SEED: 0 },
        weeklyExternalNeed: { WOOD: 50_000, GRAIN: 100_000 },
      })
    );
    expect(plan.resources.map((r) => r.symbol)).toEqual(["GRAIN", "WOOD"]);
  });

  it("still lists a consumed resource the regions fully produce", () => {
    const plan = buildTopUpPoolPlan(
      params({
        weeklyConsumption: { GRAIN: 100_000, STONE: 10 },
        weeklyExternalNeed: { GRAIN: 100_000, STONE: 0 },
      })
    );
    expect(plan.resources.map((r) => r.symbol)).toEqual(["GRAIN", "STONE"]);
    expect(forSymbol(plan, "STONE").status).toBe("SKIPPED");
  });
});
