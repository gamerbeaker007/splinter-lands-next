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

export function useResourceConversion(
  mode: Mode,
  resourcesInput: Record<string, number>,
  selectedResources: readonly string[],
  decExtra: number,
  prices: Prices | null
) {
  const dec_total = useMemo(() => {
    if (!prices) return null;
    // A missing price must not read as a free resource.
    if (unpricedResources(resourcesInput, selectedResources, prices).length)
      return null;
    return selectedResources.reduce(
      (sum, res) =>
        sum + calcDECPrice(mode, res, resourcesInput[res] || 0, prices),
      0
    );
  }, [resourcesInput, selectedResources, mode, prices]);

  const sps_amount = useMemo(() => {
    if (!prices || dec_total === null) return null;
    return (dec_total + decExtra) / prices.SPS;
  }, [dec_total, decExtra, prices]);

  return { dec_total, sps_amount };
}
