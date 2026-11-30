import { ACCOUNTING_RESOURCES } from "@/lib/shared/statics";
import { Prices } from "@/types/price";
import { RegionSummary } from "@/types/resource";

export function computeNetValues(
  summary: RegionSummary[],
  unitPrices: Prices
): { dec_net: Record<string, number | null>; total_dec: number | null } {
  const dec_net: Record<string, number | null> = {};
  let total_dec = 0;
  let hasUnpricedResource = false;

  for (const res of ACCOUNTING_RESOURCES) {
    const resource = res;

    const amount = summary.reduce(
      (acc, row) => acc + ((row.netAdjustedResource[resource] as number) || 0),
      0
    );

    if (amount === 0) {
      dec_net[resource] = 0;
      continue;
    }
    if (res === "ORE" || !Number.isFinite(unitPrices[res])) {
      dec_net[resource] = null;
      hasUnpricedResource = true;
      continue;
    }
    const decValue = unitPrices[res] * amount;
    dec_net[resource] = decValue;
    total_dec += decValue;
  }

  return { dec_net, total_dec: hasUnpricedResource ? null : total_dec };
}

export function computeResourceNetValue(
  summary: RegionSummary[]
): Record<string, number> {
  const resource_net: Record<string, number> = {};

  for (const res of ACCOUNTING_RESOURCES) {
    const resource = res;

    resource_net[`${resource}`] = summary.reduce(
      (acc, row) => acc + ((row.netAdjustedResource[resource] as number) || 0),
      0
    );
  }

  return resource_net;
}
