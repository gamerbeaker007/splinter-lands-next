"use client";

import { createBrowserCache } from "@/lib/frontend/browser-cache";
import { getBulkRegionData } from "@/lib/frontend/land-data";
import { loadPlayerDeeds } from "@/lib/frontend/land-production-data";
import { splBrowser } from "@/lib/frontend/spl-browser-api";
import { getSplSession } from "@/lib/frontend/splSession";
import { mapRegionDataToDeedComplete } from "@/lib/shared/deedMapping";
import type { DeedComplete } from "@/types/deed";
import type { SplBuildingWorkOrders } from "@/types/spl/buildingWorkOrders";

/**
 * The Buildings page reads of the land manager, run in the visitor's browser:
 * the player's building plots (from the deeds read) and their open work
 * orders. Memoised per tab and dropped by `invalidatePlayerBrowserCaches`
 * after a broadcast; `fresh` reads the current state.
 */

const WORK_ORDERS_TTL_MS = 15_000;
const workOrdersCache =
  createBrowserCache<SplBuildingWorkOrders>(WORK_ORDERS_TTL_MS);

export interface BuildingsPageData {
  player: string | null;
  /** Finished buildings (not under construction), in deed order. */
  buildings: DeedComplete[];
  workOrders: SplBuildingWorkOrders;
  error?: string;
}

const NO_WORK_ORDERS: SplBuildingWorkOrders = {
  completed_count: 0,
  active_count: 0,
  pending_count: 0,
  total_count: 0,
  time_crystal_value: 0,
  orders: [],
};

export function isFinishedBuilding(deed: DeedComplete): boolean {
  return (
    !!deed.buildingDetail?.building_type &&
    !deed.buildingDetail.is_construction &&
    deed.buildingDetail.is_building_active !== false
  );
}

export async function getBuildingsPageData(
  fresh = false
): Promise<BuildingsPageData> {
  const player = getSplSession()?.username?.toLowerCase() ?? null;
  if (!player) {
    return {
      player: null,
      buildings: [],
      workOrders: NO_WORK_ORDERS,
      error: "Not authenticated",
    };
  }
  const key = `${player}:building-work-orders|`;
  if (fresh) workOrdersCache.invalidate(key);
  const [raw, workOrders] = await Promise.all([
    loadPlayerDeeds(player, fresh),
    workOrdersCache(key, () => splBrowser.fetchBuildingWorkOrders(player)),
  ]);
  return {
    player,
    buildings: mapRegionDataToDeedComplete(raw).filter(isFinishedBuilding),
    workOrders,
  };
}

/** Resource balances (symbol → amount) of the player's regions. */
export async function getRegionBalances(
  regionUids: string[],
  fresh = false
): Promise<Record<string, Record<string, number>>> {
  const { balances } = await getBulkRegionData(regionUids, fresh);
  return balances;
}
