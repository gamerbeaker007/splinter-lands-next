"use client";

import {
  getBulkRegionData,
  getLandPools,
  getPlayerPoolPositions,
} from "@/lib/frontend/land-data";
import {
  computePoolHolding,
  computeRegionResourceBalance,
  computeWeeklyPoolNeed,
} from "@/lib/shared/poolPositionUtils";
import { REGIONAL_RESOURCES } from "@/lib/shared/statics";
import { POOL_BUFFER_WEEKS } from "@/types/landManager";
import { SplProductionOverviewRegion } from "@/types/spl/landManager";
import { useAsyncData } from "./useAsyncData";

const NO_ROWS: PoolBufferRow[] = [];

export interface PoolBufferRow {
  symbol: string;
  /**
   * Resource that must be imported per 7 days across the enabled regions —
   * consumption net of what those regions produce themselves. This, not the
   * gross burn, is what the pool has to supply.
   */
  weeklyExternalNeed: number;
  /** Resource represented by the player's whole pool position. */
  poolResource: number;
  /** Of that, the part already past the 30-day lock (withdrawable tax-free). */
  unlockedResource: number;
  /** Weeks of external need the full position covers. */
  weeksCovered: number;
  /** True when the position is below the recommended buffer. */
  belowBuffer: boolean;
}

/**
 * Pool reserves versus the weekly EXTERNAL need, for the rolling-buffer warning.
 *
 * The buffer exists so Make Harvestable's `pool` strategy always has matured
 * (tax-free) liquidity to draw on, and what it has to cover is the part the
 * regions cannot produce themselves. `POOL_BUFFER_WEEKS` weeks of that need is
 * the recommended floor: with a weekly top-up, deposits need 30 days to unlock,
 * so a smaller pile risks having nothing unlocked when it's needed.
 *
 * `enabled` is false when the player does not withdraw from the pools at all
 * (the `pool` strategy is off) — the hook then fetches nothing.
 */
export function usePoolBufferAlerts(
  regions: SplProductionOverviewRegion[],
  enabledRegions: number[],
  enabled: boolean,
  refreshKey = 0
): { rows: PoolBufferRow[]; loading: boolean; error: string | null } {
  const visibleRegions = regions.filter((r) =>
    enabledRegions.includes(r.region_number)
  );
  const regionKey = visibleRegions.map((r) => r.region_uid).join(",");
  const active = enabled && regionKey !== "";

  // `regions` is only read for the player name and per-uid lookup, both of
  // which are pinned by regionKey, so it stays out of the cache key.
  const { data, loading, error } = useAsyncData(
    active ? `${refreshKey}|${regionKey}` : null,
    async () => {
      const uids = regionKey.split(",");
      const player = regions[0]?.player ?? "";

      const [{ overviews }, { pools }, positions] = await Promise.all([
        getBulkRegionData(uids),
        getLandPools(),
        getPlayerPoolPositions(player, REGIONAL_RESOURCES),
      ]);

      const visible = regions.filter((r) => uids.includes(r.region_uid));
      const regionBalances = Object.fromEntries(
        visible.map((r) => [
          r.region_uid,
          computeRegionResourceBalance(r, overviews[r.region_uid] ?? null),
        ])
      );
      const { perResource } = computeWeeklyPoolNeed(visible, regionBalances);

      return REGIONAL_RESOURCES.map((symbol): PoolBufferRow => {
        const holding = computePoolHolding(positions[symbol], pools);
        const weekly = perResource[symbol] ?? 0;
        const weeksCovered = weekly > 0 ? holding.resource / weekly : Infinity;
        return {
          symbol,
          weeklyExternalNeed: weekly,
          poolResource: holding.resource,
          unlockedResource: holding.unlockedResource,
          weeksCovered,
          belowBuffer: weekly > 0 && weeksCovered < POOL_BUFFER_WEEKS,
        };
      });
    },
    { errorMessage: "Failed to load pool buffer alerts" }
  );

  return { rows: error ? NO_ROWS : (data ?? NO_ROWS), loading, error };
}
