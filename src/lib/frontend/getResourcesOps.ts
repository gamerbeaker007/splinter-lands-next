import { Resource } from "@/constants/resource/resource";
import { effectiveBalance, EMPTY_BALANCE } from "@/lib/shared/landManagerUtils";
import { PoolHolding } from "@/lib/shared/poolPositionUtils";
import { ActionSummary, MakeHarvestableStrategy } from "@/types/landManager";
import {
  SplHarvestableResource,
  SplProductionOverviewRegion,
} from "@/types/spl/landManager";
import { SplLandPool } from "@/types/spl/landPools";
import { buildMakeHarvestableOps, RegionBalances } from "./makeHarvestableOps";

export interface ResourceNeed {
  symbol: string;
  /** Total the region must hold (not the delta). */
  amount: number;
}

export interface GetResourcesResult {
  /** Transfer/swap/buy ops to broadcast. */
  ops: [string, object][];
  /** Human-readable plan, one line per step. */
  log: string[];
  actions: ActionSummary[];
  /** Missing amount per needed symbol before the plan runs. */
  missing: ResourceNeed[];
  /** Amount still missing after the plan runs. */
  shortfall: ResourceNeed[];
  resolved: boolean;
}

/**
 * Plan the moves that put `needs` into one region, using the player's
 * configured strategies (pool → transfer → swap → buy with DEC) of the
 * Get resources engine. Only the target region is resolved; every other
 * region keeps its real harvest costs as a donor reserve. The need is
 * checked against stored balances: ready, unharvested resources can't be
 * spent by a work order.
 */
export function buildGetResourcesOps(params: {
  username: string;
  regionUid: string;
  needs: ResourceNeed[];
  regions: SplProductionOverviewRegion[];
  harvestableMap: Record<string, SplHarvestableResource[]>;
  storedBalances: Record<string, Record<string, number>>;
  strategies: MakeHarvestableStrategy[];
  decBalance: number;
  pools: SplLandPool[];
  poolHoldings?: Record<string, PoolHolding>;
}): GetResourcesResult {
  const { regionUid, needs, regions, storedBalances } = params;

  const stored = Object.fromEntries(
    regions.map((r) => [
      r.region_uid,
      { ...(storedBalances[r.region_uid] ?? EMPTY_BALANCE) },
    ])
  );
  const effective = Object.fromEntries(
    regions.map((r) => [
      r.region_uid,
      effectiveBalance(storedBalances[r.region_uid] ?? EMPTY_BALANCE, r),
    ])
  );
  const target = regions.find((r) => r.region_uid === regionUid);
  for (const { symbol } of needs) {
    effective[regionUid] = {
      ...effective[regionUid],
      [symbol]: storedBalances[regionUid]?.[symbol] ?? 0,
    };
  }

  const balances: RegionBalances = {
    effective,
    stored,
    poolHoldings: params.poolHoldings,
  };
  const { ops, log, actions } = buildMakeHarvestableOps(
    regions,
    params.username,
    params.harvestableMap,
    balances,
    params.strategies,
    params.decBalance,
    params.pools,
    {
      onlyRegionUids: [regionUid],
      costOverrides: {
        [regionUid]: needs.map((n) => ({
          symbol: n.symbol as Resource,
          amount: n.amount,
        })),
      },
    }
  );

  const regionName = target?.name ?? regionUid;
  const missing: ResourceNeed[] = [];
  const shortfall: ResourceNeed[] = [];
  for (const { symbol, amount } of needs) {
    const held = storedBalances[regionUid]?.[symbol] ?? 0;
    const delivered = actions.reduce(
      (sum, a) =>
        a.to_region === regionName && a.to_symbol === symbol
          ? sum + a.out_amount
          : sum,
      0
    );
    if (held < amount) missing.push({ symbol, amount: amount - held });
    const short = amount - (held + delivered);
    if (short > 0) shortfall.push({ symbol, amount: short });
  }

  return {
    ops,
    log,
    actions,
    missing,
    shortfall,
    resolved: shortfall.length === 0,
  };
}
