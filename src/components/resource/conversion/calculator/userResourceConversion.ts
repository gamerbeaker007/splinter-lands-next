import { calcDECPrice } from "@/lib/shared/costCalc";
import { Mode } from "@/types/mode";
import { Prices } from "@/types/price";
import { useMemo } from "react";

/** Selected resources with an amount but no trade hub price. */
export function unpricedResources(
  resourcesInput: Record<string, number>,
  selectedResources: readonly string[],
  prices: Prices | null
): string[] {
  if (!prices) return [];
  return selectedResources.filter(
    (res) => (resourcesInput[res] ?? 0) !== 0 && !Number.isFinite(prices[res])
  );
}

/** One side of the conversion: DEC and the same value in SPS. */
export type ConversionTotal = { dec: number | null; sps: number | null };

function conversionTotal(
  mode: Mode,
  resourcesInput: Record<string, number>,
  selectedResources: readonly string[],
  decExtra: number,
  prices: Prices | null
): ConversionTotal {
  if (!prices) return { dec: null, sps: null };
  // A missing price must not read as a free resource.
  if (unpricedResources(resourcesInput, selectedResources, prices).length)
    return { dec: null, sps: null };
  const dec =
    selectedResources.reduce(
      (sum, res) =>
        sum + calcDECPrice(mode, res, resourcesInput[res] || 0, prices),
      0
    ) + decExtra;
  return { dec, sps: dec / prices.SPS };
}

/**
 * Buy and sell value of the selected amounts, both through the trade hub (fee
 * included). The preset's fixed DEC cost (`decExtra`) is a crafting cost, so it
 * only counts when buying.
 */
export function useResourceConversion(
  resourcesInput: Record<string, number>,
  selectedResources: readonly string[],
  decExtra: number,
  prices: Prices | null
): { buy: ConversionTotal; sell: ConversionTotal } {
  return useMemo(
    () => ({
      buy: conversionTotal(
        "buy",
        resourcesInput,
        selectedResources,
        decExtra,
        prices
      ),
      sell: conversionTotal(
        "sell",
        resourcesInput,
        selectedResources,
        0,
        prices
      ),
    }),
    [resourcesInput, selectedResources, decExtra, prices]
  );
}
