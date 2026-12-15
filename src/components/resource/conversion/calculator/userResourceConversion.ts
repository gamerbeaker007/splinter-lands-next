import { calcDECPrice } from "@/lib/shared/costCalc";
import { Mode } from "@/types/mode";
import { Prices } from "@/types/price";
import { useMemo } from "react";

/**
 * Selected resources with an amount but no trade hub price. A price of 0
 * (RESEARCH, which can't be traded) counts as none: it must not read as free.
 */
export function unpricedResources(
  resourcesInput: Record<string, number>,
  selectedResources: readonly string[],
  prices: Prices | null
): string[] {
  if (!prices) return [];
  return selectedResources.filter(
    (res) => (resourcesInput[res] ?? 0) !== 0 && !((prices[res] ?? 0) > 0)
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
  // Unpriced resources (Cinder, Research, crafted items, blueprints) are left
  // out of the total; the calculator names them. A selection with nothing
  // priced has no total rather than reading as free.
  const unpriced = new Set(
    unpricedResources(resourcesInput, selectedResources, prices)
  );
  const priced = selectedResources.filter(
    (res) => !unpriced.has(res) && (resourcesInput[res] ?? 0) !== 0
  );
  if (unpriced.size > 0 && priced.length === 0 && decExtra === 0)
    return { dec: null, sps: null };
  const dec =
    priced.reduce(
      (sum, res) => sum + calcDECPrice(mode, res, resourcesInput[res], prices),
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
