import { buildHarvestOp } from "@/lib/shared/operations/opBuilders";
import { ORE_RESOURCES } from "@/lib/shared/statics";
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
  harvestable: Record<string, SplHarvestableResource[]>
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

/**
 * The newer API calls the unsplit ore estimate IRON. Never use that estimate
 * as an iron donation: only confirmed per-ore results are transferable.
 */
export function resolveOreHarvest(
  harvestable: SplHarvestableResource[],
  mixedOre: boolean,
  result?: SplTrxResult | null
): { resources: SplHarvestableResource[]; missingOreSplit: boolean } {
  if (!mixedOre) return { resources: harvestable, missingOreSplit: false };
  const estimate = harvestable.find(
    (item) => item.token_symbol === "IRON" || item.token_symbol === "ORE"
  );
  if (!estimate) return { resources: harvestable, missingOreSplit: false };

  const oreDeeds =
    result?.op === "harvest_all" && Array.isArray(result.result.results)
      ? result.result.results.filter(
          (deed) =>
            deed.resource_symbol === "IRON" || deed.resource_symbol === "ORE"
        )
      : [];
  // TODO: Verify harvest_all's split_results against a confirmed multi-deed
  // ore harvest; never donate based on an unsplit IRON estimate.
  const missingOreSplit =
    oreDeeds.length === 0 ||
    oreDeeds.some(
      (deed) =>
        !Array.isArray(deed.split_results) ||
        deed.split_results.length === 0 ||
        deed.split_results.some(
          (split) =>
            !ORE_RESOURCES.includes(split.resource_symbol) ||
            !Number.isFinite(split.received_amount) ||
            split.received_amount < 0
        )
    );
  const resources = harvestable.filter(
    (item) => item.token_symbol !== "IRON" && item.token_symbol !== "ORE"
  );
  if (missingOreSplit) return { resources, missingOreSplit: true };

  const totals = new Map<string, number>();
  for (const deed of oreDeeds) {
    for (const split of deed.split_results ?? []) {
      totals.set(
        split.resource_symbol,
        (totals.get(split.resource_symbol) ?? 0) + split.received_amount
      );
    }
  }
  for (const [symbol, amount] of totals) {
    resources.push({
      token_symbol: symbol,
      amount_claimable: amount,
      grain_required_for_food: 0,
      wood_required: 0,
      stone_required: 0,
      iron_required: 0,
    });
  }
  return { resources, missingOreSplit: false };
}
