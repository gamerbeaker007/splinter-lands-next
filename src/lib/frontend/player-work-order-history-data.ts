"use client";

import { createBrowserCache } from "@/lib/frontend/browser-cache";
import {
  type BuildingPlots,
  getBuildingPlots,
  isBuildingOrConstruction,
} from "@/lib/frontend/land-buildings-data";
import { loadPlayerDeeds } from "@/lib/frontend/land-production-data";
import { splBrowser } from "@/lib/frontend/spl-browser-api";
import { isBuildingUnderConstruction } from "@/lib/shared/buildings/building-staking-rules";
import { mapRegionDataToDeedComplete } from "@/lib/shared/deedMapping";
import type { DeedComplete } from "@/types/deed";
import type { SplWorkOrderHistoryEntry } from "@/types/spl/buildingWorkOrders";
import pLimit from "p-limit";

/**
 * Any player's buildings with the claimed work orders per plot
 * (`wo/history?plot_id=`) and the current queues. Public reads, no token.
 */

const HISTORY_TTL_MS = 6 * 3_600_000;
const PAGE_SIZE = 100;
const limitHistoryReads = pLimit(5);

export interface PlotWorkOrderHistory {
  orders: SplWorkOrderHistoryEntry[];
  /** When it was read from SPL (ms). */
  fetchedAt: number;
}

export interface PlayerWorkOrderHistoryData {
  /** All of the player's buildings, whatever plot was asked for. */
  buildings: DeedComplete[];
  /** Settings and queue per finished building read; null when unreadable. */
  plots: BuildingPlots;
  /** Claimed orders per plot read; null when unreadable. */
  histories: Record<number, PlotWorkOrderHistory | null>;
  /** Plots whose last read failed, though older data may still be shown. */
  failedPlotIds: number[];
  /** When the queues were read (ms). */
  readAt: number;
}

const historyCache = createBrowserCache<PlotWorkOrderHistory>(HISTORY_TTL_MS);
/** Orders last seen in a plot's queue, to notice claims (see below). */
const lastQueued = new Map<string, number[]>();

const historyKey = (player: string, plotId: number) =>
  `${player}:plot-wo-history|${plotId}|`;

/** Every page; claims made meanwhile shift the offsets, hence the ids. */
async function readPlotHistory(plotId: number): Promise<PlotWorkOrderHistory> {
  const orders = new Map<number, SplWorkOrderHistoryEntry>();
  for (let offset = 0; ;) {
    const page = await splBrowser.fetchPlotWorkOrderHistory(plotId, {
      limit: PAGE_SIZE,
      offset,
    });
    for (const order of page.orders) orders.set(order.work_order_id, order);
    offset += page.orders.length;
    if (page.orders.length === 0 || offset >= page.total_count) break;
  }
  return { orders: [...orders.values()], fetchedAt: Date.now() };
}

async function getPlotHistory(
  player: string,
  plotId: number,
  /** Ids in the queue just read; null when there was no queue read. */
  queued: number[] | null,
  fresh: boolean
): Promise<PlotWorkOrderHistory> {
  const key = historyKey(player, plotId);
  if (fresh) historyCache.invalidate(key);
  const load = () =>
    historyCache(key, () => limitHistoryReads(() => readPlotHistory(plotId)));
  let history = await load();
  // An order that left the queue was claimed after the history was cached.
  // Without a new read it would be in neither, and its fee would vanish.
  if (queued) {
    const known = new Set([
      ...queued,
      ...history.orders.map((order) => order.work_order_id),
    ]);
    if (lastQueued.get(key)?.some((id) => !known.has(id))) {
      historyCache.invalidate(key);
      history = await load();
    }
    lastQueued.set(key, queued);
  }
  return history;
}

/**
 * The buildings of `player` with their orders. With a `plotId` only that
 * plot's orders are read, also when no building of the player stands there
 * now. `fresh` skips the caches for the plots in scope.
 */
export async function getPlayerWorkOrderHistory(
  playerName: string,
  plotId: number | null,
  fresh = false,
  onProgress?: (done: number, total: number) => void
): Promise<PlayerWorkOrderHistoryData> {
  const player = playerName.toLowerCase();
  const buildings = mapRegionDataToDeedComplete(
    await loadPlayerDeeds(player, fresh)
  ).filter(isBuildingOrConstruction);
  const inScope = buildings.filter(
    (deed) => plotId === null || deed.plot_id === plotId
  );
  const plots = await getBuildingPlots(
    player,
    inScope
      .filter((deed) => !isBuildingUnderConstruction(deed))
      .map((deed) => deed.plot_id),
    fresh
  );
  const readAt = Date.now();
  const historyIds =
    plotId === null ? inScope.map((deed) => deed.plot_id) : [plotId];
  let done = 0;
  const histories = Object.fromEntries(
    await Promise.all(
      historyIds.map(async (id) => {
        const queued = plots[id]?.work_orders.map((order) => order.id) ?? null;
        const history = await getPlotHistory(player, id, queued, fresh).catch(
          () => null
        );
        onProgress?.(++done, historyIds.length);
        return [id, history] as const;
      })
    )
  );
  const failedPlotIds = historyIds.filter(
    (id) => histories[id] === null || plots[id] === null
  );
  return { buildings, plots, histories, failedPlotIds, readAt };
}

const mergeKeepingRead = <T>(
  current: Record<number, T | null>,
  next: Record<number, T | null>
) => ({
  ...current,
  ...Object.fromEntries(
    Object.entries(next).filter(
      ([id, value]) => value !== null || !(Number(id) in current)
    )
  ),
});

/** Applies a refresh of some plots; a failed read keeps the older data. */
export function mergePlayerWorkOrderHistory(
  current: PlayerWorkOrderHistoryData,
  next: PlayerWorkOrderHistoryData
): PlayerWorkOrderHistoryData {
  // Refreshed plots without a finished building anymore have no queue.
  const currentPlots = Object.fromEntries(
    Object.entries(current.plots).filter(
      ([id]) => id in next.plots || !(id in next.histories)
    )
  );
  return {
    buildings: next.buildings,
    plots: mergeKeepingRead(currentPlots, next.plots),
    histories: mergeKeepingRead(current.histories, next.histories),
    failedPlotIds: [
      ...current.failedPlotIds.filter((id) => !(id in next.histories)),
      ...next.failedPlotIds,
    ],
    readAt: next.readAt,
  };
}
