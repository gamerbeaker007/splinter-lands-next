import {
  buildGetResourcesOps,
  regionWithoutProduction,
} from "@/lib/frontend/getResourcesOps";
import type { SplProductionOverviewRegion } from "@/types/spl/landManager";
import type { SplLandPool } from "@/types/spl/landPools";
import { describe, expect, it } from "vitest";

// A work order's input region may be one the player only holds resources in
// (no plots, so not in the production overview). Get resources must still
// fill it from the production regions.
describe("buildGetResourcesOps into a region without production", () => {
  const donor = regionWithoutProduction({
    player: "beaker007",
    uid: "PR-CEF-65",
    name: "Mandar Camden",
    number: 65,
  });
  const production: SplProductionOverviewRegion = { ...donor, plots_owned: 4 };
  const target = regionWithoutProduction({
    player: "beaker007",
    uid: "PR-PNW-1",
    name: "Viritas",
    number: 1,
  });

  it("transfers the shortfall from a production region", () => {
    const result = buildGetResourcesOps({
      username: "beaker007",
      regionUid: target.region_uid,
      needs: [{ symbol: "GRAIN", amount: 500 }],
      regions: [production, target],
      harvestableMap: {},
      storedBalances: {
        "PR-CEF-65": { GRAIN: 10_000 },
        "PR-PNW-1": { GRAIN: 100 },
      },
      strategies: ["transfer"],
      decBalance: 0,
      pools: [],
    });
    expect(result.missing).toEqual([{ symbol: "GRAIN", amount: 400 }]);
    expect(result.resolved).toBe(true);
    expect(result.actions[0]).toMatchObject({
      from_region: "Mandar Camden",
      to_region: "Viritas",
    });
  });
});

// Any pooled resource can fund a swap for a work order (SPL swaps GRAIN →
// RBAR), best DEC value first, never one the order itself needs.
describe("buildGetResourcesOps swaps from every pooled resource", () => {
  const region = (uid: string, name: string, number: number) => ({
    ...regionWithoutProduction({ player: "beaker007", uid, name, number }),
    plots_owned: 1,
  });
  const donor = region("PR-CEF-65", "Mandar Camden", 65);
  const target = region("PR-PNW-1", "Viritas", 1);
  const pool = (token_symbol: string, resource: number, dec: number) =>
    ({
      token_symbol,
      resource_quantity: String(resource),
      dec_quantity: String(dec),
      total_shares: "1000",
    }) as SplLandPool;
  // GRAIN 0.01 DEC, IBAR 10 DEC, BREAD 5 DEC, RBAR 20 DEC per unit.
  const pools = [
    pool("GRAIN", 10_000_000, 100_000),
    pool("IBAR", 100_000, 1_000_000),
    pool("BREAD", 100_000, 500_000),
    pool("RBAR", 100_000, 2_000_000),
  ];

  const plan = (
    stored: Record<string, number>,
    needs = [{ symbol: "RBAR", amount: 10 }]
  ) =>
    buildGetResourcesOps({
      username: "beaker007",
      regionUid: target.region_uid,
      needs,
      regions: [donor, target],
      harvestableMap: {},
      storedBalances: { [donor.region_uid]: stored, [target.region_uid]: {} },
      strategies: ["swap"],
      decBalance: 0,
      pools,
    });

  it("spends the most valuable surplus, a crafted bar included", () => {
    // 2,000 GRAIN is more units but only 20 DEC; 100 IBAR is 1,000 DEC.
    const result = plan({ GRAIN: 2_000, IBAR: 100 });
    expect(result.actions[0]).toMatchObject({
      type: "swap",
      from_symbol: "IBAR",
      to_symbol: "RBAR",
    });
    expect(result.resolved).toBe(true);
  });

  it("never spends a resource the order needs itself", () => {
    const result = plan({ BREAD: 1_000, IBAR: 100 }, [
      { symbol: "RBAR", amount: 10 },
      { symbol: "BREAD", amount: 50 },
    ]);
    expect(result.actions.every((a) => a.from_symbol !== "BREAD")).toBe(true);
  });

  it("keeps an input the target region already covers", () => {
    // 120 BREAD in the order's region, 100 needed: worth more than the
    // donor's GRAIN, but it must stay for the order.
    const result = buildGetResourcesOps({
      username: "beaker007",
      regionUid: target.region_uid,
      needs: [
        { symbol: "RBAR", amount: 10 },
        { symbol: "BREAD", amount: 100 },
      ],
      regions: [donor, target],
      harvestableMap: {},
      storedBalances: {
        [donor.region_uid]: { GRAIN: 100_000 },
        [target.region_uid]: { BREAD: 120 },
      },
      strategies: ["swap"],
      decBalance: 0,
      pools,
    });
    expect(result.missing).toEqual([{ symbol: "RBAR", amount: 10 }]);
    expect(result.actions.every((a) => a.from_symbol !== "BREAD")).toBe(true);
    expect(result.actions[0]).toMatchObject({ from_symbol: "GRAIN" });
  });

  it("skips a valuable donor when the required input is below one unit", () => {
    const result = buildGetResourcesOps({
      username: "beaker007",
      regionUid: target.region_uid,
      needs: [{ symbol: "RBAR", amount: 10 }],
      regions: [donor, target],
      harvestableMap: {},
      storedBalances: {
        [donor.region_uid]: { LATHEMEAL: 10, GRAIN: 1_000_000 },
        [target.region_uid]: {},
      },
      strategies: ["swap"],
      decBalance: 0,
      pools: [...pools, pool("LATHEMEAL", 100_000, 10_000_000_000)],
    });

    expect(result.resolved).toBe(true);
    expect(result.actions[0]).toMatchObject({ from_symbol: "GRAIN" });
    expect(result.actions[0].in_amount).toBeGreaterThanOrEqual(1);
  });

  it("rejects sub-unit surplus but allows exactly one unit as a partial swap", () => {
    const tooLittle = plan({ IBAR: 0.999 });
    expect(tooLittle.ops).toHaveLength(0);
    expect(tooLittle.resolved).toBe(false);
    expect(tooLittle.log.join(" ")).toContain("at least 1 unit");

    const minimum = plan({ IBAR: 1 });
    expect(minimum.actions[0]).toMatchObject({
      type: "swap",
      from_symbol: "IBAR",
      in_amount: 1,
    });
    expect(minimum.resolved).toBe(false);
  });

  it("falls back to buying when the only swap would be too small", () => {
    const result = buildGetResourcesOps({
      username: "beaker007",
      regionUid: target.region_uid,
      needs: [{ symbol: "RBAR", amount: 10 }],
      regions: [donor, target],
      harvestableMap: {},
      storedBalances: {
        [donor.region_uid]: { LATHEMEAL: 10 },
        [target.region_uid]: {},
      },
      strategies: ["swap", "buy_dec"],
      decBalance: 1_000,
      pools: [...pools, pool("LATHEMEAL", 100_000, 10_000_000_000)],
    });

    expect(result.resolved).toBe(true);
    expect(result.actions.map((a) => a.type)).toEqual(["buy_dec"]);
  });
});
