// hooks/useResourceConversion.ts
import {
  CALCULATOR_RESOURCES,
  CalculatorResource,
} from "@/constants/resource/resource";
import { calcDECPrice } from "@/lib/shared/costCalc";
import { Mode } from "@/types/mode";
import { Prices } from "@/types/price";
import { useMemo } from "react";

export function useResourceConversion(
  mode: Mode,
  resourcesInput: Record<CalculatorResource, number>,
  selectedResources: CalculatorResource[],
  decExtra: number,
  prices: Prices | null
) {
  const dec_total = useMemo(() => {
    if (!prices) return null;
    if (
      selectedResources.includes("AURA") &&
      resourcesInput.AURA !== 0 &&
      !Number.isFinite(prices.AURA)
    ) {
      return null;
    }
    return CALCULATOR_RESOURCES.reduce((sum, res) => {
      if (!selectedResources.includes(res)) return sum;
      const amount = resourcesInput[res] || 0;
      return sum + calcDECPrice(mode, res, amount, prices);
    }, 0);
  }, [resourcesInput, selectedResources, mode, prices]);

  const sps_amount = useMemo(() => {
    if (!prices || dec_total === null) return null;
    return (dec_total + decExtra) / prices.SPS;
  }, [dec_total, decExtra, prices]);

  return { dec_total, sps_amount };
}
