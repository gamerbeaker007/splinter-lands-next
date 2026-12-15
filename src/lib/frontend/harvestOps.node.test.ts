import {
  balancesAfterHarvest,
  confirmedHarvest,
  estimatedSymbols,
  previewHarvest,
} from "@/lib/frontend/harvestOps";
import { planDesiredDonations } from "@/lib/frontend/donationPayment";
import {
  DEFAULT_DONATION_DAILY_CAPS,
  withDefaultDailyCaps,
} from "@/types/landManager";
import type { SplHarvestableResource } from "@/types/spl/landManager";
import type { HarvestAllDeedResult, SplTrxResult } from "@/types/spl/trx";
import { describe, expect, it } from "vitest";

const harvestAll = (results: Partial<HarvestAllDeedResult>[]) =>
  ({ op: "harvest_all", result: { results } }) as SplTrxResult;

// Deed from a real mixed-ore harvest (I-112-f490b56096068e, 2026-11-30).
const oreDeed: Partial<HarvestAllDeedResult> = {
  resource_symbol: "IRON",
  received_amount: 460.939,
  split_results: [
    {
      resource_symbol: "IRON",
      resource_amount: 315.191,
      received_amount: 283.672,
      tax_amount: 31.519,
    },
    {
      resource_symbol: "TIN",
      resource_amount: 106.53,
      received_amount: 95.877,
      tax_amount: 10.653,
    },
    {
      resource_symbol: "COPPER",
      resource_amount: 29.58,
      received_amount: 26.622,
      tax_amount: 2.958,
    },
    {
      resource_symbol: "RHODIUM",
      resource_amount: 48.945,
      received_amount: 44.05,
      tax_amount: 4.895,
    },
    {
      resource_symbol: "VANADIUM",
      resource_amount: 11.908,
      received_amount: 10.717,
      tax_amount: 1.191,
    },
  ],
};

describe("confirmedHarvest", () => {
  it("uses each ore of the split, summed over deeds", () => {
    expect(confirmedHarvest(harvestAll([oreDeed, oreDeed]))).toEqual([
      { token_symbol: "IRON", amount_claimable: 567.344 },
      { token_symbol: "TIN", amount_claimable: 191.754 },
      { token_symbol: "COPPER", amount_claimable: 53.244 },
      { token_symbol: "RHODIUM", amount_claimable: 88.1 },
      { token_symbol: "VANADIUM", amount_claimable: 21.434 },
    ]);
  });

  it("uses received_amount for single-resource deeds", () => {
    expect(
      confirmedHarvest(
        harvestAll([
          { resource_symbol: "GRAIN", received_amount: 9000 },
          { resource_symbol: "GRAIN", received_amount: 1000 },
          { resource_symbol: "WOOD", received_amount: 50, split_results: [] },
        ])
      )
    ).toEqual([
      { token_symbol: "GRAIN", amount_claimable: 10000 },
      { token_symbol: "WOOD", amount_claimable: 50 },
    ]);
  });

  it("yields nothing without a confirmed result", () => {
    expect(confirmedHarvest(null)).toEqual([]);
    expect(confirmedHarvest(undefined)).toEqual([]);
  });

  it("plans donations per ore from the confirmed split", () => {
    expect(
      planDesiredDonations(
        [{ region_uid: "R1", region_number: 1, name: "Region 1" }],
        { R1: confirmedHarvest(harvestAll([oreDeed])) },
        () => true,
        2
      ).map(({ symbol, amount }) => ({ symbol, amount }))
    ).toEqual([{ symbol: "IRON", amount: 5.673 }]);
  });
});

describe("previewHarvest", () => {
  const estimate: SplHarvestableResource = {
    token_symbol: "IRON",
    amount_claimable: 1000,
    grain_required_for_food: 20,
    wood_required: 0,
    stone_required: 0,
    iron_required: 0,
  };

  it("splits a mixed-ore estimate into estimated ores that can be donated", () => {
    const preview = previewHarvest([estimate], true);
    expect(preview).toEqual([
      { token_symbol: "IRON", amount_claimable: 580, estimated: true },
      { token_symbol: "TIN", amount_claimable: 250, estimated: true },
      { token_symbol: "COPPER", amount_claimable: 100, estimated: true },
      { token_symbol: "RHODIUM", amount_claimable: 50, estimated: true },
      { token_symbol: "VANADIUM", amount_claimable: 20, estimated: true },
    ]);
    expect(estimatedSymbols({ R1: preview })).toEqual(
      new Set(["IRON", "TIN", "COPPER", "RHODIUM", "VANADIUM"])
    );
    expect(
      planDesiredDonations(
        [{ region_uid: "R1", region_number: 1, name: "Region 1" }],
        { R1: preview },
        () => true,
        2
      ).map((d) => [d.symbol, d.amount])
    ).toEqual([
      ["IRON", 11.6],
      ["TIN", 5],
    ]);
    expect(previewHarvest([estimate], false)).toEqual([
      { token_symbol: "IRON", amount_claimable: 1000 },
    ]);
  });
});

describe("balancesAfterHarvest", () => {
  it("adds the previewed harvest to each region balance", () => {
    expect(
      balancesAfterHarvest(
        { R1: { GRAIN: 10 }, R2: { WOOD: 1 } },
        {
          R1: [
            { token_symbol: "GRAIN", amount_claimable: 5 },
            { token_symbol: "SEED", amount_claimable: 3 },
          ],
          R3: [{ token_symbol: "TIN", amount_claimable: 2 }],
        }
      )
    ).toEqual({
      R1: { GRAIN: 15, SEED: 3 },
      R2: { WOOD: 1 },
      R3: { TIN: 2 },
    });
  });
});

describe("default donation daily caps", () => {
  it("scales one cap per symbol by worksite mint rate", () => {
    expect(DEFAULT_DONATION_DAILY_CAPS).toMatchObject({
      GRAIN: 40_000,
      WOOD: 10_000,
      STONE: 4_000,
      IRON: 580,
      TIN: 250,
      COPPER: 100,
      RHODIUM: 50,
      VANADIUM: 20,
      VIRTULIUM: 2_000,
      SEED: 2_000,
      SPARKSTONE: 2_000,
      STORM: 2_000,
      SOUL: 2_000,
      HELIO: 2_000,
      ESSENCE: 200,
      TRIFOIL: 200,
    });
    expect(DEFAULT_DONATION_DAILY_CAPS).not.toHaveProperty("ORE");
  });

  it("fills symbols missing from a saved config with their default", () => {
    const caps = withDefaultDailyCaps({ GRAIN: 10, IRON: 1_000 });
    expect(caps.GRAIN).toBe(10);
    expect(caps.TIN).toBe(250);
    expect(caps.ESSENCE).toBe(200);
  });
});
