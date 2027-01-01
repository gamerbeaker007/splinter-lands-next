"use client";

import { createBrowserCache } from "@/lib/frontend/browser-cache";
import { loadPlayerDeeds } from "@/lib/frontend/land-production-data";
import { lookupTxOutcome } from "@/lib/frontend/settledTxOutcomes";
import { splBrowser } from "@/lib/frontend/spl-browser-api";
import { getSplSession } from "@/lib/frontend/splSession";
import { isOrderFinished } from "@/lib/shared/buildings/work-order-estimate";
import { mapRegionDataToDeedComplete } from "@/lib/shared/deedMapping";
import {
  buildingConstructionEndMs,
  isBuildingUnderConstruction,
} from "@/lib/shared/buildings/building-staking-rules";
import type { RegionOption } from "@/lib/shared/regions/regionOptions";
import type { DeedComplete } from "@/types/deed";
import type { SplDeed } from "@/types/spl/deeds";
import type { SplBuildingConstruction } from "@/types/spl/buildingConstruction";
import type {
  SplBuildingCandidate,
  SplBuildingCandidates,
  SplBuildingWorkOrders,
  SplCurrentBuilding,
  SplOwnedResource,
  SplWorkOrderHistory,
} from "@/types/spl/buildingWorkOrders";
import pLimit from "p-limit";

/**
 * The Buildings page reads of the land manager, run in the visitor's browser:
 * - the player's building plots (from the deeds read),
 * - each active building's settings and full queue (`/land/buildings/plot/:id`,
 *   renters' orders included), or construction progress (`construction=1`),
 * - the orders the player placed anywhere (`wo/live`: claiming, running view),
 * - SPL's candidate search for an item (`/land/buildings/candidate`),
 * - other players' deeds the player has orders on (`/land/deeds/:plotId`),
 * - where the player holds an order's inputs (`/land/resources/owned`),
 * - the player's claimed orders (`wo/history`) and who claimed them (tx lookup).
 * Memoised per tab and dropped by `invalidatePlayerBrowserCaches` after a
 * broadcast; `fresh` reads the current state.
 */

const WORK_ORDERS_TTL_MS = 15_000;
/** Deeds barely change (owner, region, type). */
const DEED_TTL_MS = 5 * 60_000;
const workOrdersCache =
  createBrowserCache<SplBuildingWorkOrders>(WORK_ORDERS_TTL_MS);
const buildingPlotCache = createBrowserCache<SplCurrentBuilding | null>(
  WORK_ORDERS_TTL_MS
);
const constructionCache = createBrowserCache<SplBuildingConstruction | null>(
  WORK_ORDERS_TTL_MS
);
const candidatesCache =
  createBrowserCache<SplBuildingCandidates>(WORK_ORDERS_TTL_MS);
const deedCache = createBrowserCache<SplDeed | null>(DEED_TTL_MS);
/** Resources move with every harvest and order; short like the other live reads. */
const ownedResourceCache = createBrowserCache<SplOwnedResource[]>(30_000);
/** Claims only add to it; a page is re-read when the cache expires or on Refresh. */
const historyCache = createBrowserCache<SplWorkOrderHistory>(30_000);
/** Plot reads in flight at once, so a large estate doesn't burst SPL. */
const PLOT_CONCURRENCY = 5;
const limitPlotReads = pLimit(PLOT_CONCURRENCY);

export type BuildingPlots = Record<number, SplCurrentBuilding | null>;

export interface BuildingsPageData {
  player: string | null;
  /** Finished buildings and constructions, in deed order. */
  buildings: DeedComplete[];
  /** Orders the player placed, on any building (`wo/live`). */
  workOrders: SplBuildingWorkOrders;
  /** plot_id → the building's settings and queue; null when it can't be read. */
  plots: BuildingPlots;
  /** Construction progress, read separately without requesting a work queue. */
  constructions: Record<number, SplBuildingConstruction | null>;
  /** When the data was read (ms); queue times are relative to it. */
  readAt: number;
  error?: string;
}

export interface RunningOrdersData extends BuildingsPageData {
  /** Other players' buildings the player has an order on (finished or not). */
  otherDeeds: SplDeed[];
}

export interface FindBuildingsData {
  player: string | null;
  candidates: SplBuildingCandidate[];
  plots: BuildingPlots;
  timeCrystalPp: number;
  readAt: number;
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

const sessionPlayer = () => getSplSession()?.username?.toLowerCase() ?? null;

export function isFinishedBuilding(deed: DeedComplete): boolean {
  return (
    !!deed.buildingDetail?.building_type &&
    !deed.buildingDetail.is_construction &&
    deed.buildingDetail.is_building_active !== false
  );
}

export function isBuildingOrConstruction(deed: DeedComplete): boolean {
  if (!deed.buildingDetail?.building_type) return false;
  return (
    isBuildingUnderConstruction(deed) ||
    deed.buildingDetail.is_building_active !== false
  );
}

const unreadError = (plotIds: number[], plots: BuildingPlots) => {
  const missing = plotIds.filter((id) => !plots[id]).length;
  return missing > 0
    ? `Could not read the queue and settings of ${missing} building${missing === 1 ? "" : "s"}.`
    : undefined;
};

/** Settings and queue of each plot, a few reads at a time; null when unreadable. */
export async function getBuildingPlots(
  player: string,
  plotIds: number[],
  fresh = false
): Promise<BuildingPlots> {
  if (fresh) {
    for (const plotId of plotIds) {
      buildingPlotCache.invalidate(`${player}:building-plot|${plotId}`);
    }
  }
  return Object.fromEntries(
    await Promise.all(
      plotIds.map((plotId) =>
        limitPlotReads(async () => {
          const building = await buildingPlotCache(
            `${player}:building-plot|${plotId}`,
            async () =>
              (await splBrowser.fetchBuildingPlot(plotId)).current_building
          ).catch(() => null);
          return [plotId, building] as const;
        })
      )
    )
  );
}

async function getBuildingConstructions(
  player: string,
  plotIds: number[]
): Promise<Record<number, SplBuildingConstruction | null>> {
  return Object.fromEntries(
    await Promise.all(
      plotIds.map((plotId) =>
        limitPlotReads(async () => {
          const construction = await constructionCache(
            `${player}:building-construction|${plotId}`,
            async () =>
              (await splBrowser.fetchBuildingPlot(plotId, true)).construction
          ).catch(() => null);
          return [plotId, construction] as const;
        })
      )
    )
  );
}

export async function getBuildingsPageData(
  fresh = false
): Promise<BuildingsPageData> {
  const player = sessionPlayer();
  if (!player) {
    return {
      player: null,
      buildings: [],
      workOrders: NO_WORK_ORDERS,
      plots: {},
      constructions: {},
      readAt: Date.now(),
      error: "Not authenticated",
    };
  }
  const key = `${player}:building-work-orders|`;
  if (fresh) {
    workOrdersCache.invalidate(key);
    buildingPlotCache.invalidate(`${player}:building-plot|`);
    constructionCache.invalidate(`${player}:building-construction|`);
  }
  const [raw, workOrders] = await Promise.all([
    loadPlayerDeeds(player, fresh),
    workOrdersCache(key, () => splBrowser.fetchBuildingWorkOrders(player)),
  ]);
  const buildings = mapRegionDataToDeedComplete(raw).filter(
    isBuildingOrConstruction
  );
  const plotIds = buildings
    .filter((deed) => !isBuildingUnderConstruction(deed))
    .map((deed) => deed.plot_id);
  const constructionIds = buildings
    .filter(isBuildingUnderConstruction)
    .map((deed) => deed.plot_id);
  const [plots, constructions] = await Promise.all([
    getBuildingPlots(player, plotIds),
    getBuildingConstructions(player, constructionIds),
  ]);
  const missingConstructions = constructionIds.filter(
    (id) => !constructions[id]
  ).length;
  const errors = [
    unreadError(plotIds, plots),
    missingConstructions > 0
      ? `Could not read construction progress for ${missingConstructions} building${missingConstructions === 1 ? "" : "s"}.`
      : undefined,
  ].filter((error): error is string => !!error);
  return {
    player,
    buildings,
    workOrders,
    plots,
    constructions,
    readAt: Date.now(),
    error: errors.length ? errors.join(" ") : undefined,
  };
}

/** Received amounts from the player's unclaimed work orders, grouped by item. */
export async function getPlayerQueuedResourceTotals(
  player: string
): Promise<Record<string, number>> {
  const username = player.trim().toLowerCase();
  if (!username) throw new Error("Player is required to load queued resources");
  const workOrders = await workOrdersCache(
    `${username}:building-work-orders|`,
    () => splBrowser.fetchBuildingWorkOrders(username)
  );
  return workOrders.orders.reduce<Record<string, number>>((totals, order) => {
    totals[order.item_symbol] =
      (totals[order.item_symbol] ?? 0) + order.player_quantity;
    return totals;
  }, {});
}

export interface BuildingAlertsSource {
  /** Building plots whose construction finished: feed workers to activate. */
  ready: DeedComplete[];
  /** Orders the player placed (any building) that finished, to claim. */
  claimableOrders: number;
  /** When the data was read (ms). */
  readAt: number;
}

/**
 * Building states waiting on the player, for the Alerts panel. Costs the
 * deeds read (shared with the other loaders), `wo/live` (shared with the
 * Buildings page) and a construction read only per building plot still under
 * construction.
 */
export async function getBuildingAlertsSource(): Promise<BuildingAlertsSource> {
  const player = sessionPlayer();
  if (!player) return { ready: [], claimableOrders: 0, readAt: 0 };
  const [raw, workOrders] = await Promise.all([
    loadPlayerDeeds(player),
    workOrdersCache(`${player}:building-work-orders|`, () =>
      splBrowser.fetchBuildingWorkOrders(player)
    ),
  ]);
  const deeds = mapRegionDataToDeedComplete(raw);
  const constructing = deeds.filter(
    (deed) =>
      !!deed.buildingDetail?.building_type && isBuildingUnderConstruction(deed)
  );
  const constructions = await getBuildingConstructions(
    player,
    constructing.map((deed) => deed.plot_id)
  );
  const readAt = Date.now();
  const ready = constructing.filter((deed) => {
    const endMs = buildingConstructionEndMs(
      deed,
      constructions[deed.plot_id] ?? null
    );
    return endMs !== null && endMs <= readAt;
  });
  const claimableOrders = workOrders.orders.filter((order) =>
    isOrderFinished(order, readAt)
  ).length;
  return { ready, claimableOrders, readAt };
}

/**
 * The player's queue: the own buildings, plus the other players' buildings
 * the player has an order on, running or finished and not yet claimed
 * (their deed and plot read).
 */
export async function getRunningOrdersData(
  fresh = false
): Promise<RunningOrdersData> {
  const own = await getBuildingsPageData(fresh);
  const player = own.player;
  if (!player) return { ...own, otherDeeds: [] };
  if (fresh) deedCache.invalidate(`${player}:building-deed|`);
  const ownPlots = new Set(own.buildings.map((deed) => deed.plot_id));
  const otherPlotIds = [
    ...new Set(
      own.workOrders.orders
        .filter((order) => !ownPlots.has(order.plot_id))
        .map((order) => order.plot_id)
    ),
  ];
  const limit = pLimit(PLOT_CONCURRENCY);
  const [deeds, plots] = await Promise.all([
    Promise.all(
      otherPlotIds.map((plotId) =>
        limit(() =>
          deedCache(`${player}:building-deed|${plotId}`, () =>
            splBrowser.fetchDeed(plotId)
          ).catch(() => null)
        )
      )
    ),
    getBuildingPlots(player, otherPlotIds),
  ]);
  const errors = [own.error, unreadError(otherPlotIds, plots)].filter(
    (error): error is string => !!error
  );
  return {
    ...own,
    plots: { ...own.plots, ...plots },
    otherDeeds: deeds.filter((deed): deed is SplDeed => deed !== null),
    error: errors.length ? errors.join(" ") : undefined,
  };
}

/**
 * Buildings (own and rentable) that can make `quantity` × `itemSymbol`,
 * soonest done first, each with its plot read (queue and settings);
 * `regionUid` narrows it to one region.
 */
export async function getFindBuildingsData(
  query: { itemSymbol: string; quantity: number; regionUid?: string },
  fresh = false
): Promise<FindBuildingsData> {
  const player = sessionPlayer();
  if (!player) {
    return {
      player: null,
      candidates: [],
      plots: {},
      timeCrystalPp: 0,
      readAt: Date.now(),
      error: "Not authenticated",
    };
  }
  const key = `${player}:building-candidates|${query.itemSymbol}|${query.quantity}|${query.regionUid ?? ""}`;
  if (fresh) {
    candidatesCache.invalidate(key);
    buildingPlotCache.invalidate(`${player}:building-plot|`);
  }
  const result = await candidatesCache(key, () =>
    splBrowser.fetchBuildingCandidates({ player, ...query })
  );
  const plotIds = result.buildings.map((c) => c.plot_id);
  const plots = await getBuildingPlots(player, plotIds);
  return {
    player,
    candidates: result.buildings,
    plots,
    timeCrystalPp: result.time_crystal_value,
    readAt: Date.now(),
    error: unreadError(plotIds, plots),
  };
}

/**
 * The candidate list alone (no plot reads): buildings, own and rentable, that
 * can make `quantity` × `itemSymbol`, with SPL's queue estimate. Shares the
 * memo with {@link getFindBuildingsData}.
 */
export async function getBuildingCandidates(
  query: { itemSymbol: string; quantity: number },
  fresh = false
): Promise<SplBuildingCandidate[]> {
  const player = sessionPlayer();
  if (!player) throw new Error("Not authenticated");
  const key = `${player}:building-candidates|${query.itemSymbol}|${query.quantity}|`;
  if (fresh) candidatesCache.invalidate(key);
  const result = await candidatesCache(key, () =>
    splBrowser.fetchBuildingCandidates({ player, ...query })
  );
  return result.buildings;
}

/** One building's settings and queue, read live (right before placing). */
export async function getLiveBuildingPlot(
  plotId: number
): Promise<SplCurrentBuilding | null> {
  return (await splBrowser.fetchBuildingPlot(plotId)).current_building;
}

export interface OwnedResources {
  /** region uid → symbol → amount; missing = 0. */
  balances: Record<string, Record<string, number>>;
  /** Regions holding more than 0 of any returned symbol, by region number. */
  regions: RegionOption[];
}

async function loadOwnedResources(
  player: string,
  symbols: string[] | undefined,
  fresh: boolean
): Promise<OwnedResources> {
  let rows: SplOwnedResource[];
  if (symbols === undefined) {
    const key = `${player}:owned-resource|all`;
    if (fresh) ownedResourceCache.invalidate(key);
    rows = await ownedResourceCache(key, () =>
      splBrowser.fetchOwnedResource(player)
    );
  } else {
    rows = (
      await Promise.all(
        symbols.map((symbol) => {
          const key = `${player}:owned-resource|${symbol}`;
          if (fresh) ownedResourceCache.invalidate(key);
          return ownedResourceCache(key, () =>
            splBrowser.fetchOwnedResource(player, symbol)
          );
        })
      )
    ).flat();
  }
  const balances: OwnedResources["balances"] = {};
  const regions = new Map<string, RegionOption>();
  for (const row of rows) {
    (balances[row.region_uid] ??= {})[row.resource_symbol] = row.amount;
    if (row.amount > 0 && !regions.has(row.region_uid)) {
      regions.set(row.region_uid, {
        uid: row.region_uid,
        number: row.region_number,
        name: row.region_name,
      });
    }
  }
  return {
    balances,
    regions: [...regions.values()].sort((a, b) => a.number - b.number),
  };
}

/**
 * Where the player holds resources, across every region (not only the ones
 * they produce in). Pass symbols for targeted reads, or omit them to fetch all.
 */
export async function getOwnedResources(
  symbols?: string[],
  fresh = false
): Promise<OwnedResources> {
  const player = sessionPlayer();
  if (!player) throw new Error("Not authenticated");
  return loadOwnedResources(player, symbols, fresh);
}

/** Reads the owned resources endpoint for the dashboard's selected player. */
export async function getOwnedResourcesForPlayer(
  player: string,
  fresh = false
): Promise<OwnedResources> {
  const normalizedPlayer = player.trim().toLowerCase();
  if (!normalizedPlayer) throw new Error("Player is required");
  return loadOwnedResources(normalizedPlayer, undefined, fresh);
}

/** One page of the player's claimed work orders, last claimed first. */
export async function getWorkOrderHistory(
  page: { limit: number; offset: number },
  fresh = false
): Promise<SplWorkOrderHistory & { player: string }> {
  const player = sessionPlayer();
  if (!player) throw new Error("Not authenticated");
  const key = `${player}:wo-history|${page.offset}|${page.limit}`;
  if (fresh) historyCache.invalidate(`${player}:wo-history|`);
  const history = await historyCache(key, () =>
    splBrowser.fetchBuildingWorkOrderHistory(player, page)
  );
  return { ...history, player };
}

export interface WorkOrderClaim {
  /** Who signed the claiming tx. */
  claimer: string;
}

/**
 * Who claimed each tx (`claim_trx_id` of a history page), a few lookups at
 * a time. A settled tx never changes: each is looked up once per tab
 * (`lookupTxOutcome`). A tx that can't be read is left out.
 */
export async function getWorkOrderClaims(
  trxIds: string[]
): Promise<Record<string, WorkOrderClaim>> {
  const limit = pLimit(PLOT_CONCURRENCY);
  const entries = await Promise.all(
    [...new Set(trxIds)].map((trxId) =>
      limit(async () => {
        const outcome = await lookupTxOutcome(trxId).catch(() => null);
        if (outcome?.status !== "success" || !outcome.signer) return null;
        return [
          trxId,
          {
            claimer: outcome.signer,
          },
        ] as const;
      })
    )
  );
  return Object.fromEntries(entries.filter((entry) => entry !== null));
}
