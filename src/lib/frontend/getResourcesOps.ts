import { Resource } from "@/constants/resource/resource";
import {
  effectiveBalance,
  EMPTY_BALANCE,
  pooledResources,
} from "@/lib/shared/landManagerUtils";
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
 * A region the player holds resources in but produces nothing in (no plots):
 * not in the production overview, yet a valid work order input region. As a
 * Get resources target it only receives; it has nothing ready to harvest.
 */
export function regionWithoutProduction(region: {
  player: string;
  uid: string;
  name: string;
  number: number;
}): SplProductionOverviewRegion {
  return {
    player: region.player,
    region_uid: region.uid,
    name: region.name || region.uid,
    region_number: region.number,
    plots_owned: 0,
    dark_energy_required: 0,
    active_worksites: 0,
    wood_per_hr: 0,
    wood_pp: 0,
    wood_worksites: 0,
    wood_ready: 0,
    stone_per_hr: 0,
    stone_pp: 0,
    stone_worksites: 0,
    stone_ready: 0,
    iron_per_hr: 0,
    iron_pp: 0,
    iron_worksites: 0,
    iron_ready: 0,
    sps_per_hr: 0,
    sps_pp: 0,
    sps_worksites: 0,
    sps_ready: 0,
    grain_per_hr: 0,
    grain_pp: 0,
    grain_worksites: 0,
    grain_ready: 0,
    research_per_hr: 0,
    research_pp: 0,
    research_worksites: 0,
    research_ready: 0,
    aura_per_hr: 0,
    aura_pp: 0,
    aura_worksites: 0,
    aura_ready: 0,
    dark_energy_staked: 0,
    plots_ready_to_harvest: 0,
    last_claimed: "",
    grain_required: 0,
    grain_req_per_hour: 0,
  };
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
      // Any pooled resource may be swapped in (GRAIN → RBAR), except the
      // ones this order needs itself.
      swapDonors: pooledResources(params.pools).filter(
        (symbol) => !needs.some((n) => n.symbol === symbol)
      ),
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
