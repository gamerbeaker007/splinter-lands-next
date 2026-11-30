import { resolveOreHarvest } from "@/lib/frontend/harvestOps";
import { planDesiredDonations } from "@/lib/frontend/donationPayment";
import type { SplHarvestableResource } from "@/types/spl/landManager";
import type { HarvestAllDeedResult, SplTrxResult } from "@/types/spl/trx";
import { describe, expect, it } from "vitest";

const estimate: SplHarvestableResource = {
  token_symbol: "IRON",
  amount_claimable: 1000,
  grain_required_for_food: 20,
  wood_required: 0,
  stone_required: 0,
  iron_required: 0,
};

describe("mixed ore harvests", () => {
  it("plans donations from confirmed individual ore amounts", () => {
    const deed = {
      resource_symbol: "IRON",
      split_results: [
        { resource_symbol: "IRON", received_amount: 400 },
        { resource_symbol: "TIN", received_amount: 300 },
      ],
    } as HarvestAllDeedResult;
    const result = {
      op: "harvest_all",
      result: { results: [deed] },
    } as SplTrxResult;
    const resolved = resolveOreHarvest([estimate], true, result);
    expect(resolved.missingOreSplit).toBe(false);
    expect(
      planDesiredDonations(
        [{ region_uid: "R1", region_number: 1, name: "Region 1" }],
        { R1: resolved.resources },
        () => true,
        2
      )
    ).toMatchObject([
      { symbol: "IRON", amount: 8 },
      { symbol: "TIN", amount: 6 },
    ]);
  });

  it("skips ore when the confirmed split is missing or malformed", () => {
    expect(resolveOreHarvest([estimate], true)).toEqual({
      resources: [],
      missingOreSplit: true,
    });
    expect(
      resolveOreHarvest([{ ...estimate, token_symbol: "ORE" }], true)
    ).toEqual({ resources: [], missingOreSplit: true });
    const result = {
      op: "harvest_all",
      result: {
        results: [
          {
            resource_symbol: "IRON",
            split_results: [{ resource_symbol: "ORE", received_amount: 10 }],
          },
        ],
      },
    } as SplTrxResult;
    expect(resolveOreHarvest([estimate], true, result)).toEqual({
      resources: [],
      missingOreSplit: true,
    });
    expect(resolveOreHarvest([estimate], false).resources).toEqual([estimate]);
  });
});
