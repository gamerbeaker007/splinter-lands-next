import { buildHarvestOp } from "@/lib/shared/operations/opBuilders";
import { ORE_RESOURCES, ORE_TYPICAL_SHARE } from "@/lib/shared/statics";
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
> & {
  /** Estimated (mixed-ore split); the actual amount is known after the harvest. */
  estimated?: boolean;
};

const round3 = (n: number) => Number.parseFloat(n.toFixed(3));

/** Mixed ore split into the individual ores by their typical share. */
export function splitOreEstimate(amount: number): HarvestAmount[] {
  return ORE_RESOURCES.map((symbol) => ({
    token_symbol: symbol,
    amount_claimable: round3(amount * (ORE_TYPICAL_SHARE[symbol] ?? 0)),
    estimated: true,
  })).filter((item) => item.amount_claimable > 0);
}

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
 * IRON but is unsplit ore, so it is split by the typical ore shares and marked
 * as an estimate: the actual split (and the donations paid from it) follow the
 * confirmed harvest.
 */
export function previewHarvest(
  harvestable: SplHarvestableResource[],
  mixedOre: boolean
): HarvestAmount[] {
  return harvestable.flatMap((item) =>
    mixedOre && item.token_symbol === "IRON"
      ? splitOreEstimate(item.amount_claimable)
      : [
          {
            token_symbol: item.token_symbol,
            amount_claimable: item.amount_claimable,
          },
        ]
  );
}

/** Symbols whose previewed amount is an estimate. */
export function estimatedSymbols(
  harvest: Record<string, HarvestAmount[]>
): Set<string> {
  return new Set(
    Object.values(harvest)
      .flat()
      .filter((item) => item.estimated)
      .map((item) => item.token_symbol)
  );
}

/**
 * Region balances once the previewed amounts have landed, so a preview caps
 * donations the way the real run does (against the post-harvest balance).
 */
export function balancesAfterHarvest(
  balances: Record<string, Record<string, number>>,
  harvest: Record<string, HarvestAmount[]>
): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const regionUid of new Set([
    ...Object.keys(balances),
    ...Object.keys(harvest),
  ])) {
    const balance = { ...(balances[regionUid] ?? {}) };
    for (const item of harvest[regionUid] ?? []) {
      balance[item.token_symbol] =
        (balance[item.token_symbol] ?? 0) + item.amount_claimable;
    }
    out[regionUid] = balance;
  }
  return out;
}
