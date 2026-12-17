"use client";

import {
  loadPlayerDeedList,
  loadResourcePrices,
} from "@/lib/frontend/player-data";
import { DeedComplete } from "@/types/deed";
import { Prices } from "@/types/price";

export type DeedOptimizationData = {
  deeds: DeedComplete[];
  prices: Prices;
};

/**
 * Input of the deed optimisations: the player's deeds from their own SPL read
 * in the browser (per-player data, in-tab memo of `player-data`) and the
 * prices from the shared server cache. The calculation (`optimizeDeeds`) runs
 * in the page, so filters and options apply without a reload.
 */
export async function loadDeedOptimizationData(
  player: string
): Promise<DeedOptimizationData> {
  const p = player.trim().toLowerCase();
  if (!p) throw new Error("Player name is required");
  const [deeds, prices] = await Promise.all([
    loadPlayerDeedList(p),
    loadResourcePrices(),
  ]);
  return { deeds, prices };
}
