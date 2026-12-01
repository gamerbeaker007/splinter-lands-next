import { buildHarvestOp } from "@/lib/shared/operations/opBuilders";
import { SplHarvestableResource } from "@/types/spl/landManager";
import type { SplTrxResult } from "@/types/spl/trx";

interface HarvestRegion {
  region_uid: string;
  region_number: number;
  name: string;
}

/** Build the harvest_all op for a single region. */
export function buildRegionHarvestOnlyOp(
  username: string,
  region: HarvestRegion
): { ops: [string, object][]; log: string[] } {
  return {
    ops: [buildHarvestOp(username, region.region_uid)],
    log: [`[${region.name}] harvest`],
  };
}

/** Sum harvested amounts into a { symbol: total } map for log persistence. */
export function summarizeHarvestedResources(
  harvestable: Record<string, HarvestAmount[]>
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const items of Object.values(harvestable)) {
    for (const item of items) {
      totals[item.token_symbol] = Number.parseFloat(
        ((totals[item.token_symbol] ?? 0) + item.amount_claimable).toFixed(3)
      );
    }
  }
  return totals;
}

/** Amount of one resource, harvested or about to be. */
export type HarvestAmount = Pick<
  SplHarvestableResource,
  "token_symbol" | "amount_claimable"
>;

/**
 * What a confirmed harvest_all actually put in the region: each deed's
 * `received_amount` (after tax), or its `split_results` for mixed ore, where
 * SPL reports every ore separately. A missing result yields nothing.
 */
export function confirmedHarvest(
  result: SplTrxResult | null | undefined
): HarvestAmount[] {
  if (result?.op !== "harvest_all") return [];
  const totals = new Map<string, number>();
  const add = (symbol: string, amount: number) =>
    totals.set(symbol, (totals.get(symbol) ?? 0) + amount);
  for (const deed of result.result.results ?? []) {
    if (deed.split_results?.length) {
      for (const split of deed.split_results)
        add(split.resource_symbol, split.received_amount);
    } else {
      add(deed.resource_symbol, deed.received_amount);
    }
  }
  return [...totals].map(([token_symbol, amount]) => ({
    token_symbol,
    amount_claimable: Number.parseFloat(amount.toFixed(3)),
  }));
}

/**
 * Pre-harvest estimate for previews. A mixed-ore region's estimate is labelled
 * IRON but is unsplit ore, so it is shown as ORE (never donated: the split is
 * only known once the harvest is confirmed).
 */
export function previewHarvest(
  harvestable: SplHarvestableResource[],
  mixedOre: boolean
): HarvestAmount[] {
  return harvestable.map((item) =>
    mixedOre && item.token_symbol === "IRON"
      ? { ...item, token_symbol: "ORE" }
      : item
  );
}
