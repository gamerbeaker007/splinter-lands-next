import { describe, expect, it } from "vitest";
import {
  calcCostsV2,
  calcCostsWithDEC,
  calcProduction,
  determineRecipe,
  parseResourceRecipe,
} from "./costCalc";
import { TRADE_HUB_FEE } from "@/lib/shared/statics";

describe("worksite recipes", () => {
  it("keeps the default recipe only for SPS", () => {
    expect(determineRecipe("SPS")).toEqual([
      { symbol: "WOOD", qty: 0.005 },
      { symbol: "STONE", qty: 0.002 },
    ]);
    expect(determineRecipe("RESEARCH")).toEqual([]);
    expect(determineRecipe("AURA")).toEqual([]);
  });
  it("uses the API recipe rather than adding absent legacy ingredients", () => {
    const recipe = parseResourceRecipe([
      { symbol: "WOOD", qty: 0.005 },
      { symbol: "STONE", qty: 0.002 },
    ]);
    expect(calcCostsV2(1000, 1, false, 0, 0, recipe, 10)).toEqual({
      GRAIN: 10,
      WOOD: 5,
      STONE: 2,
    });
  });

  it("rejects malformed recipes while allowing a missing legacy recipe", () => {
    expect(parseResourceRecipe(null)).toBeUndefined();
    expect(() => parseResourceRecipe([{ symbol: "WOOD", qty: "5" }])).toThrow(
      "Invalid worksite resource recipe"
    );
  });
});

describe("worksite pricing and production", () => {
  it("uses the pool price and trade hub fee for AURA recipe costs", () => {
    const costs = calcCostsWithDEC(
      100,
      { GRAIN: 1, AURA: 2 },
      1,
      [{ symbol: "AURA", qty: 0.1 }],
      false
    );
    expect(costs.find((cost) => cost.resource === "AURA")).toMatchObject({
      amount: 10,
      buyPriceDEC: 20 / TRADE_HUB_FEE,
      sellPriceDEC: 20 * TRADE_HUB_FEE,
    });
  });

  it("rejects a missing AURA price for a nonzero recipe cost", () => {
    expect(() =>
      calcCostsWithDEC(
        100,
        { GRAIN: 1 },
        1,
        [{ symbol: "AURA", qty: 0.1 }],
        false
      )
    ).toThrow("AURA trade hub price is unavailable");
    expect(() =>
      calcCostsWithDEC(
        0,
        { GRAIN: 1 },
        1,
        [{ symbol: "AURA", qty: 0.1 }],
        false
      )
    ).not.toThrow();
  });

  it.each(["AURA", "RESEARCH", "IRON"] as const)(
    "does not invent a worksite mint rate for %s",
    (resource) => {
      expect(() => calcProduction(resource, 100, {}, 1)).toThrow(
        `Worksite production rate unavailable for ${resource}`
      );
    }
  );
});
