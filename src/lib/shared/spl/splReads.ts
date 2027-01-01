import type { PlayerTradeHubPosition } from "@/generated/prisma/client";
import { SPL_API, SPL_VAPI } from "@/lib/shared/config/spl-endpoints";
import type { SplGet } from "@/lib/shared/spl/splTransport";
import { parseTrxInfo } from "@/lib/shared/spl/trxLookupParser";
import type { SplDeedHarvestActionsResponse } from "@/types/deedHarvest";
import type { SplDeedProjectsResponse } from "@/types/deedProjects";
import type { SplBalance } from "@/types/spl/balance";
import type { SplBuildingPlot } from "@/types/spl/buildingConstruction";
import type {
  SplBuildingCandidates,
  SplBuildingWorkOrders,
  SplOwnedResource,
  SplWorkOrderHistory,
} from "@/types/spl/buildingWorkOrders";
import type { SplDeed, SplDeedsResponse } from "@/types/spl/deeds";
import type { SplInventory } from "@/types/spl/inventory";
import type {
  SplHarvestableResource,
  SplHarvestableResponse,
  SplOwnedDeedRegion,
  SplProductionOverview,
  SplProductionOverviewRegion,
  SplProductionOverviewRegionV2,
  SplProductionOverviewResponse,
  SplRegionOverviewData,
  SplRegionOverviewResponse,
} from "@/types/spl/landManager";
import type { SplLandPool, SplPlayerPoolPosition } from "@/types/spl/landPools";
import type { SplMarketListing } from "@/types/spl/marketListing";
import type { SplPlayerAuthorities } from "@/types/spl/playerAuthorities";
import type { TrxLookupOutcome } from "@/types/spl/trx";
import type { SplPlayerCardCollection } from "@/types/splPlayerCardDetails";
import type { SplTaxes } from "@/types/splTaxes";
import type { StakedAssets } from "@/types/stakedAssets";

/**
 * Every SPL read that both the server and the browser perform, written once
 * against a transport (see splTransport.ts). Pure: no logger, no cookies, no
 * Node APIs — so it bundles for the browser.
 *
 * Server: `splServerReads` (lib/backend/api/spl/spl-server-reads.ts).
 * Browser: `splBrowser` (lib/frontend/spl-browser-api.ts).
 *
 * JWT reads take the token explicitly; where it comes from is the caller's
 * business (the cookie on the server, the session store in the browser).
 */

// ── Shared types ─────────────────────────────────────────────────────────────

/** A single available (unstaked) stake item, with whatever metadata the API returns. */
export interface SplAvailableStakeItem {
  uid: string;
  name: string | null;
  rarity: string | null;
  boost: number | null;
}

/**
 * A group of stake items the player owns, as returned by the `/grouped`
 * endpoint. The `available` endpoint only returns bare UIDs, so this is the
 * only place that carries the human-readable `name` and `boost` per
 * `item_detail_id` — which is embedded in every UID (`I-<item_detail_id>-...`).
 */
export interface SplGroupedStakeItem {
  itemDetailId: number;
  name: string | null;
  itemCount: number;
  boost: number | null;
}

/**
 * A group of stake cards the player can assign to a plot, as returned by the
 * `/land/stake/cards/<type>/grouped` endpoint. Each Runi is its own group (its
 * `name` embeds the card uid), so the group identifies one assignable card; the
 * uid itself comes from `fetchAvailableStakeCards`.
 */
export interface SplGroupedStakeCard {
  cardDetailId: number;
  bcx: number;
  gold: boolean;
  foil: number;
  edition: number;
  name: string;
}

/** A single available (stakeable) card, with the uid the grouped endpoint omits. */
export interface SplAvailableStakeCard {
  uid: string;
  cardDetailId: number;
  bcx: number;
  foil: number;
  edition: number;
  name: string;
}

export interface MarketListingQuery {
  cardDetailId: number;
  foil: number;
  edition: number;
  /** "rent" → rental listings (adds rental_type); "sell" → for-sale listings. */
  type: "rent" | "sell";
  /** Rental period, only meaningful for type "rent". Defaults to "season". */
  rentalType?: "season" | "daily";
  /**
   * BY-CARD level filter (market_query_by_card): integer where 99 = max level,
   * 0 = all levels, any other N = that specific level. Omitted from the
   * request when undefined (returns all levels).
   *
   * NB: the GROUPED endpoints use a different convention:
   * (string "max" / integer / omit) — see the fetch Grouped functions.
   */
  level?: number;
}

const EMPTY_REGION_BALANCE: Record<string, number> = {
  GRAIN: 0,
  WOOD: 0,
  STONE: 0,
  IRON: 0,
  AURA: 0,
  RESEARCH: 0,
};

/** Stored resource balances for a region, from its production overview. */
export function regionBalanceFrom(
  data: SplRegionOverviewData | null
): Record<string, number> {
  if (!data) return { ...EMPTY_REGION_BALANCE };
  if (data.resource_balances) {
    return {
      ...EMPTY_REGION_BALANCE,
      ...Object.fromEntries(
        data.resource_balances.map(({ symbol, amount }) => [symbol, amount])
      ),
      GRAIN: data.grain?.regional_grain ?? 0,
      RESEARCH: data.research?.current ?? 0,
    };
  }
  return {
    GRAIN: data.grain?.regional_grain ?? 0,
    WOOD: data.wood ?? 0,
    STONE: data.stone ?? 0,
    IRON: data.iron ?? 0,
    AURA: data.aura ?? 0,
    RESEARCH: data.research?.current ?? 0,
  };
}

function normalizeProductionRegion(
  region: SplProductionOverviewRegionV2,
  player: string
): SplProductionOverviewRegion {
  const resource = (symbol: string) =>
    region.resources.find((entry) => entry.symbol === symbol);
  const fields = (symbol: string) => {
    const entry = resource(symbol);
    return {
      perHr: entry?.amount_per_hr ?? 0,
      pp: entry?.pp ?? 0,
      worksites: entry?.worksites ?? 0,
      ready: entry?.amount_ready ?? 0,
    };
  };
  const grain = fields("GRAIN");
  const wood = fields("WOOD");
  const stone = fields("STONE");
  const iron = fields("IRON");
  const sps = fields("SPS");
  const research = fields("RESEARCH");
  const aura = fields("AURA");
  return {
    ...region,
    player,
    name: region.region_name,
    grain_per_hr: grain.perHr,
    grain_pp: grain.pp,
    grain_worksites: grain.worksites,
    grain_ready: grain.ready,
    wood_per_hr: wood.perHr,
    wood_pp: wood.pp,
    wood_worksites: wood.worksites,
    wood_ready: wood.ready,
    stone_per_hr: stone.perHr,
    stone_pp: stone.pp,
    stone_worksites: stone.worksites,
    stone_ready: stone.ready,
    iron_per_hr: iron.perHr,
    iron_pp: iron.pp,
    iron_worksites: iron.worksites,
    iron_ready: iron.ready,
    sps_per_hr: sps.perHr,
    sps_pp: sps.pp,
    sps_worksites: sps.worksites,
    sps_ready: sps.ready,
    research_per_hr: research.perHr,
    research_pp: research.pp,
    research_worksites: research.worksites,
    research_ready: research.ready,
    aura_per_hr: aura.perHr,
    aura_pp: aura.pp,
    aura_worksites: aura.worksites,
    aura_ready: aura.ready,
  };
}

/** Map an internal foil rank to the market API's `foil` query value. */
function foilToApiValue(foil: number): number | string {
  if (foil === 1 || foil === 2) return "gold";
  if (foil === 3 || foil === 4) return "black";
  return foil; // 0 (regular) or any unmapped value
}

function assertValidPlayerId(player: string) {
  const USERNAME_REGEX = /^[a-z0-9_\-\.]{3,32}$/i;
  if (!USERNAME_REGEX.test(player)) {
    throw new Error("Invalid player identifier");
  }
}

const INVALID = "Invalid response from Splinterlands API";

/** Body of a vapi `{ data: ... }` envelope. */
function vapiData(body: unknown): unknown {
  return (body as { data?: unknown } | null)?.data;
}

/** Body of a vapi `{ status: "success", data }` envelope; throws otherwise. */
function vapiSuccessData(body: unknown, errorMessage = INVALID): unknown {
  if ((body as { status?: unknown } | null)?.status !== "success") {
    throw new Error(errorMessage);
  }
  return vapiData(body);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

const DEED_DETAIL_LISTS = [
  "building_details",
  "worksite_details",
  "staking_details",
] as const;

/**
 * Validate a `/land/deeds` list response (player, region or market): every
 * deed has a player, and every detail list is an array (null only when there
 * are no deeds, normalised to []).
 */
export function parseDeedsResponse(
  body: unknown,
  errorMessage = INVALID
): SplDeedsResponse {
  const data = vapiSuccessData(body, errorMessage);
  if (
    !isRecord(data) ||
    !Array.isArray(data.deeds) ||
    !data.deeds.every(
      (deed) => isRecord(deed) && typeof deed.player === "string"
    )
  ) {
    throw new Error(errorMessage);
  }
  const empty = data.deeds.length === 0;
  for (const key of DEED_DETAIL_LISTS) {
    if (!Array.isArray(data[key]) && !(empty && data[key] === null)) {
      throw new Error(errorMessage);
    }
  }
  return {
    deeds: data.deeds,
    building_details: data.building_details ?? [],
    worksite_details: data.worksite_details ?? [],
    staking_details: data.staking_details ?? [],
  } as SplDeedsResponse;
}

/** API-level error even on HTTP 200 (`{ error: "..." }`). */
function apiError(body: unknown): string | null {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: unknown }).error;
    return typeof error === "string" ? error : INVALID;
  }
  return null;
}

const DEFAULT_DEED_LIMIT = 100;
const MAX_PAGES = 100; // 10,000 records with the default limit
const CARD_COLLECTION_TIMEOUT_MS = 5 * 60_000;
const DEED_COLLECTION_TIMEOUT_MS = 2 * 60_000;
/** Takes ~55 s for the largest accounts (azircon, 2026-12), past the 60 s default. */
const PRODUCTION_OVERVIEW_TIMEOUT_MS = 3 * 60_000;

export function createSplReads(get: SplGet) {
  // ── api: per player ────────────────────────────────────────────────────────

  /** The token, when given, adds cards only the owner may see (e.g. unbound). */
  async function fetchPlayerCardCollection(
    player: string,
    token?: string | null
  ): Promise<SplPlayerCardCollection[]> {
    assertValidPlayerId(player);
    const data = await get("api", SPL_API.CARDS_COLLECTION(player), {
      token,
      timeoutMs: CARD_COLLECTION_TIMEOUT_MS,
    });
    if (!data || typeof data !== "object" || apiError(data)) {
      throw new Error(apiError(data) ?? INVALID);
    }
    return (data as { cards: SplPlayerCardCollection[] }).cards;
  }

  /** `filterTypes` keeps only tokens starting with one of the prefixes. */
  async function fetchPlayerBalances(
    player: string,
    filterTypes: string[] = []
  ): Promise<SplBalance[]> {
    const data = await get("api", SPL_API.PLAYER_BALANCES, {
      params: { players: player },
    });
    if (!Array.isArray(data)) throw new Error(apiError(data) ?? INVALID);
    const balances = data as SplBalance[];
    if (filterTypes.length === 0) return balances;
    return balances.filter((entry) =>
      filterTypes.some((filter) => entry.token.startsWith(filter))
    );
  }

  async function fetchDecBalance(player: string): Promise<number> {
    const balances = await fetchPlayerBalances(player, ["DEC"]);
    const dec = balances.find((b) => b.token === "DEC" || b.token === "dec");
    return Number(dec?.balance ?? 0);
  }

  /**
   * Owner-only: SPL answers 401 "Missing username or token" without the
   * player's own JWT (public until late 2026).
   */
  async function fetchPlayerInventory(
    player: string,
    token: string
  ): Promise<SplInventory[]> {
    const data = await get("api", SPL_API.PLAYER_INVENTORY, {
      params: { username: player },
      token,
    });
    if (!Array.isArray(data)) throw new Error(apiError(data) ?? INVALID);
    return data as SplInventory[];
  }

  /**
   * The accounts each player granted rental/delegation/purchase authority to
   * via SPL Account Security.
   */
  async function fetchPlayerAuthorities(
    players: string[]
  ): Promise<SplPlayerAuthorities[]> {
    if (players.length === 0) return [];
    const data = await get("api", SPL_API.PLAYER_AUTHORITIES, {
      params: { players: players.join(",") },
    });
    if (!Array.isArray(data)) throw new Error(INVALID);
    return data as SplPlayerAuthorities[];
  }

  // ── api: market ────────────────────────────────────────────────────────────

  /**
   * Market listings for a single (card_detail_id, foil, edition) from
   * `market/market_query_by_card`, for either renting or buying. Caller still
   * does season/PP/price filtering. foil mapping: 0 → 0, 1|2 → "gold", 3|4 → "black".
   *
   * SPL requires a login for this read (announced 2026-12-31). Any player's
   * token will do; the argument is required so no caller forgets it.
   */
  async function fetchMarketListingsByCard(
    {
      cardDetailId,
      foil,
      edition,
      type,
      rentalType = "season",
      level,
    }: MarketListingQuery,
    token: string | undefined
  ): Promise<SplMarketListing[]> {
    const params: Record<string, string | number> = {
      card_detail_id: cardDetailId,
      foil: foilToApiValue(foil),
      edition,
      type,
      sort: "low_price_bcx",
    };
    if (type === "rent") params.rental_type = rentalType;
    if (level !== undefined) params.level = level;

    const data = await get("api", SPL_API.MARKET_QUERY_BY_CARD, {
      params,
      token,
    });
    const items: unknown = Array.isArray(data)
      ? data
      : Array.isArray((data as { data?: unknown[] } | null)?.data)
        ? (data as { data: unknown[] }).data
        : null;
    if (!Array.isArray(items)) {
      throw new Error(
        `${INVALID} (market_query_by_card cdid=${cardDetailId} foil=${foil} ed=${edition})`
      );
    }
    // Filter out listings whose foil doesn't match the requested foil.
    return (items as SplMarketListing[]).filter((l) => l.foil === foil);
  }

  // ── api: transactions ──────────────────────────────────────────────────────

  /**
   * Looks a transaction up by id. Network/HTTP errors are treated as
   * "pending" so polling can retry.
   */
  async function fetchTransactionLookup(
    trxId: string,
    signal?: AbortSignal
  ): Promise<TrxLookupOutcome> {
    try {
      const data = await get("api", SPL_API.TRANSACTION_LOOKUP, {
        params: { trx_id: trxId },
        signal,
      });
      return parseTrxInfo(
        (data as { trx_info?: Parameters<typeof parseTrxInfo>[0] } | null)
          ?.trx_info
      );
    } catch {
      return { status: "pending" };
    }
  }

  /**
   * The last Hive block SPL has processed (`/last_block`, a few bytes).
   * SPL serves it from several backends that disagree by a few blocks.
   */
  async function fetchLastBlock(): Promise<number> {
    const data = (await get("api", SPL_API.LAST_BLOCK)) as {
      last_block?: unknown;
    } | null;
    if (!Number.isSafeInteger(data?.last_block)) throw new Error(INVALID);
    return data!.last_block as number;
  }

  // ── vapi: deeds ────────────────────────────────────────────────────────────

  async function fetchRegionDataPlayer(
    player: string
  ): Promise<SplDeedsResponse> {
    const result: SplDeedsResponse = {
      deeds: [],
      building_details: [],
      worksite_details: [],
      staking_details: [],
    };
    let offset: number | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      const body = await get("vapi", SPL_VAPI.LAND_DEEDS, {
        params: {
          player,
          status: "collection",
          ...(offset === undefined ? {} : { offset }),
        },
        timeoutMs: DEED_COLLECTION_TIMEOUT_MS,
      });
      const data = parseDeedsResponse(body);
      result.deeds.push(...data.deeds);
      result.building_details.push(...data.building_details);
      result.worksite_details.push(...data.worksite_details);
      result.staking_details.push(...data.staking_details);

      const raw = vapiSuccessData(body);
      if (!isRecord(raw) || typeof raw.has_more !== "boolean") {
        throw new Error(
          "Invalid player deed collection pagination from Splinterlands API"
        );
      }
      if (!raw.has_more) return result;
      if (
        typeof raw.next_cursor !== "number" ||
        !Number.isSafeInteger(raw.next_cursor) ||
        raw.next_cursor <= (offset ?? 0)
      ) {
        throw new Error(
          "Invalid player deed collection cursor from Splinterlands API"
        );
      }
      offset = raw.next_cursor;
    }
    throw new Error("Player deed collection exceeded the pagination limit");
  }

  async function fetchBuildingWorkOrders(
    player: string
  ): Promise<SplBuildingWorkOrders> {
    const data = vapiData(
      await get("vapi", SPL_VAPI.LAND_BUILDING_WORK_ORDERS_LIVE, {
        params: { player },
      })
    ) as Partial<SplBuildingWorkOrders> | undefined;
    if (!data) throw new Error(INVALID);
    return {
      completed_count: data.completed_count ?? 0,
      active_count: data.active_count ?? 0,
      pending_count: data.pending_count ?? 0,
      total_count: data.total_count ?? 0,
      time_crystal_value: data.time_crystal_value ?? 0,
      orders: Array.isArray(data.orders) ? data.orders : [],
    };
  }

  async function readWorkOrderHistory(
    params: { player: string } | { plot_id: number },
    page: { limit: number; offset: number }
  ): Promise<SplWorkOrderHistory> {
    const data = vapiData(
      await get("vapi", SPL_VAPI.LAND_BUILDING_WORK_ORDER_HISTORY, {
        params: { ...params, limit: page.limit, offset: page.offset },
      })
    ) as Partial<SplWorkOrderHistory> | null | undefined;
    if (!data) throw new Error(INVALID);
    const orders = Array.isArray(data.orders) ? data.orders : [];
    return { total_count: data.total_count ?? orders.length, orders };
  }

  /** One page of the player's claimed work orders, last claimed first. */
  const fetchBuildingWorkOrderHistory = (
    player: string,
    page: { limit: number; offset: number }
  ) => readWorkOrderHistory({ player }, page);

  /**
   * One page of the claimed work orders made on a plot, whoever placed them
   * and whichever building stood there (public, no token).
   */
  const fetchPlotWorkOrderHistory = (
    plotId: number,
    page: { limit: number; offset: number }
  ) => readWorkOrderHistory({ plot_id: plotId }, page);

  /**
   * One raw SPL deed by plot id. Null when SPL doesn't know the plot.
   */
  async function fetchDeed(plotId: number): Promise<SplDeed | null> {
    const data = vapiSuccessData(await get("vapi", SPL_VAPI.LAND_DEED(plotId)));
    if (data == null) return null;
    if (
      !isRecord(data) ||
      typeof data.deed_uid !== "string" ||
      typeof data.player !== "string" ||
      data.plot_id !== plotId
    ) {
      throw new Error(INVALID);
    }
    return data as SplDeed;
  }

  /**
   * Every region where the player owns deeds, with the plot count per region.
   * A player without land comes back as a success with `data: null`.
   */
  async function fetchOwnedDeedRegions(
    player: string
  ): Promise<SplOwnedDeedRegion[]> {
    const data = vapiSuccessData(
      await get("vapi", SPL_VAPI.LAND_DEEDS_OWNED(player))
    );
    if (data === null) return [];
    if (!Array.isArray(data)) throw new Error(INVALID);
    return data.map((region) => {
      if (
        !isRecord(region) ||
        typeof region.uid !== "string" ||
        typeof region.count !== "number" ||
        !Number.isSafeInteger(region.count) ||
        region.count < 0
      ) {
        throw new Error(INVALID);
      }
      return { uid: region.uid, count: region.count };
    });
  }

  /** Every region where the player holds `resource`, or all resources if omitted. */
  async function fetchOwnedResource(
    player: string,
    resource?: string
  ): Promise<SplOwnedResource[]> {
    const data = vapiData(
      await get("vapi", SPL_VAPI.LAND_RESOURCES_OWNED, {
        params: resource === undefined ? { player } : { player, resource },
      })
    );
    return Array.isArray(data) ? (data as SplOwnedResource[]) : [];
  }

  /**
   * Buildings that can make `quantity` × `itemSymbol` for `player`, soonest
   * done first. Booleans go as `1` (SPL ignores `true`); `affinity` is left
   * out (unclear, it nulls the result).
   */
  async function fetchBuildingCandidates(query: {
    player: string;
    itemSymbol: string;
    quantity: number;
    regionUid?: string;
    mineOnly?: boolean;
    othersOnly?: boolean;
  }): Promise<SplBuildingCandidates> {
    const params: Record<string, string | number> = {
      player: query.player,
      item_symbol: query.itemSymbol,
      quantity: query.quantity,
      sort_by_soonest: 1,
    };
    if (query.regionUid) params.region_uid = query.regionUid;
    if (query.mineOnly) params.is_mine_only = 1;
    if (query.othersOnly) params.is_others_only = 1;
    const data = vapiData(
      await get("vapi", SPL_VAPI.LAND_BUILDING_CANDIDATES, { params })
    ) as Partial<SplBuildingCandidates> | null | undefined;
    // An item no building makes comes back as `data: null`.
    return {
      total_candidates: data?.total_candidates ?? 0,
      time_crystal_value: data?.time_crystal_value ?? 0,
      buildings: Array.isArray(data?.buildings) ? data.buildings : [],
    };
  }

  async function fetchBuildingPlot(
    plotId: number,
    construction = false
  ): Promise<SplBuildingPlot> {
    const data = vapiData(
      await get(
        "vapi",
        SPL_VAPI.LAND_BUILDING_PLOT(plotId),
        construction ? { params: { construction: 1 } } : undefined
      )
    ) as Partial<SplBuildingPlot> | undefined;
    if (!data) throw new Error(INVALID);
    const current = data.current_building ?? null;
    return {
      construction: data.construction ?? null,
      current_building: current && {
        ...current,
        specializations: Array.isArray(current.specializations)
          ? current.specializations
          : [],
        work_orders: Array.isArray(current.work_orders)
          ? current.work_orders
          : [],
      },
    };
  }

  async function fetchStakedAssets(deedUid: string): Promise<StakedAssets> {
    const data = vapiData(
      await get("vapi", SPL_VAPI.LAND_STAKED_ASSETS(deedUid))
    ) as Partial<StakedAssets> | undefined;
    if (!data) throw new Error(INVALID);
    return { cards: data.cards || [], items: data.items || [] };
  }

  async function fetchTaxes(deedUid: string): Promise<SplTaxes> {
    const data = vapiData(await get("vapi", SPL_VAPI.LAND_TAXES(deedUid)));
    if (!data) throw new Error(INVALID);
    return data as SplTaxes;
  }

  /**
   * One page of deed projects (internal: callers use fetchAllDeedProjects). For a deed uid it does not know the API still
   * answers `success` with a scalar `data` (`-1`); that is normalised to an
   * empty page so callers can always iterate.
   */
  async function fetchDeedProjects(
    deedUid: string,
    limit: number = DEFAULT_DEED_LIMIT,
    offset: number = 0
  ): Promise<SplDeedProjectsResponse> {
    const body = (await get("vapi", SPL_VAPI.LAND_DEED_PROJECTS(deedUid), {
      params: { limit, offset },
    })) as SplDeedProjectsResponse | null;
    if (body?.status !== "success") throw new Error(INVALID);
    return { ...body, data: Array.isArray(body.data) ? body.data : [] };
  }

  /** See fetchDeedProjects: an unknown deed uid comes back with `data: null`. */
  async function fetchDeedHarvestActions(
    deedUid: string,
    limit: number = DEFAULT_DEED_LIMIT,
    offset: number = 0
  ): Promise<SplDeedHarvestActionsResponse> {
    const body = (await get(
      "vapi",
      SPL_VAPI.LAND_DEED_REWARD_ACTIONS(deedUid),
      { params: { limit, offset } }
    )) as SplDeedHarvestActionsResponse | null;
    if (body?.status !== "success") throw new Error(INVALID);
    return { ...body, data: Array.isArray(body.data) ? body.data : [] };
  }

  /** Pages by the last record id until a short page (or MAX_PAGES). */
  async function fetchAllPages<T extends { id: number }>(
    fetchPage: (offset: number) => Promise<{ data: T[] }>,
    limit: number
  ): Promise<{ status: "success"; data: T[] }> {
    const all: T[] = [];
    let offset = 0;
    for (let page = 0; page < MAX_PAGES; page++) {
      const { data } = await fetchPage(offset);
      all.push(...data);
      if (data.length < limit || data.length === 0) break;
      offset = data[data.length - 1].id;
    }
    return { status: "success", data: all };
  }

  function fetchAllDeedProjects(
    deedUid: string,
    limit: number = DEFAULT_DEED_LIMIT
  ): Promise<SplDeedProjectsResponse> {
    return fetchAllPages(
      (offset) => fetchDeedProjects(deedUid, limit, offset),
      limit
    );
  }

  function fetchAllDeedHarvestActions(
    deedUid: string,
    limit: number = DEFAULT_DEED_LIMIT
  ): Promise<SplDeedHarvestActionsResponse> {
    return fetchAllPages(
      (offset) => fetchDeedHarvestActions(deedUid, limit, offset),
      limit
    );
  }

  // ── vapi: stake items / cards ──────────────────────────────────────────────

  async function fetchGroupedStakeItems(
    player: string,
    stakeTypeUid: string,
    offset = 0,
    limit = 100
  ): Promise<SplGroupedStakeItem[]> {
    const data = vapiData(
      await get("vapi", SPL_VAPI.LAND_STAKE_ITEMS_GROUPED(stakeTypeUid), {
        params: {
          deedUid: '""',
          player,
          offset,
          limit,
          order_by: 1,
          order_by_asc: 0,
        },
      })
    ) as {
      items?: {
        item_detail_id: number;
        name?: string;
        item_count?: number;
        boost?: string | number;
      }[];
    } | null;
    return (data?.items ?? []).map((i) => ({
      itemDetailId: i.item_detail_id,
      name: i.name ?? null,
      itemCount: i.item_count ?? 0,
      boost: i.boost === undefined || i.boost === null ? null : Number(i.boost),
    }));
  }

  /**
   * Available (unstaked) items of one land stake item type (e.g. "STK-LND-TOT"
   * totems, "STK-LND-TTL" titles, "STK-LND-PCR" power cores). Paginate via `offset`.
   */
  async function fetchAvailableStakeItems(
    player: string,
    stakeTypeUid: string,
    offset = 0,
    limit = 100
  ): Promise<SplAvailableStakeItem[]> {
    const data = vapiData(
      await get("vapi", SPL_VAPI.LAND_STAKE_ITEMS_AVAILABLE(stakeTypeUid), {
        params: { deedUid: '""', player, offset, limit },
      })
    ) as {
      ids?: { uid: string; name?: string; rarity?: string; boost?: number }[];
    } | null;
    return (data?.ids ?? []).map((i) => ({
      uid: i.uid,
      name: i.name ?? null,
      rarity: i.rarity ?? null,
      boost: i.boost ?? null,
    }));
  }

  /** Number of unstaked Power Core items owned by `player`. */
  async function fetchPowerCoreCount(player: string): Promise<number> {
    const groups = await fetchGroupedStakeItems(player, "STK-LND-PCR");
    return groups.find((g) => g.name === "Power Core")?.itemCount ?? 0;
  }

  /** One page of available Power Core UIDs for `player`. */
  async function fetchPowerCoreAvailableIds(
    player: string,
    offset = 0,
    limit = 100
  ): Promise<string[]> {
    const items = await fetchAvailableStakeItems(
      player,
      "STK-LND-PCR",
      offset,
      limit
    );
    return items.map((i) => i.uid);
  }

  /**
   * Assignable groups of a land stake card type the player can stake on
   * `deedUid` (e.g. "STK-LND-RUNI"), including cards delegated to the player.
   */
  async function fetchGroupedStakeCards(
    player: string,
    stakeTypeUid: string,
    deedUid: string,
    offset = 0,
    limit = 100
  ): Promise<SplGroupedStakeCard[]> {
    const data = vapiData(
      await get("vapi", SPL_VAPI.LAND_STAKE_CARDS_GROUPED(stakeTypeUid), {
        params: {
          deedUid,
          player,
          offset,
          limit,
          order_by: 1,
          order_by_asc: 0,
          delegated: true,
          land_card_abilities: false,
        },
      })
    ) as {
      cards?: {
        card_detail_id: number;
        bcx: number;
        gold?: boolean;
        foil?: number;
        edition: number;
        name: string;
      }[];
    } | null;
    return (data?.cards ?? []).map((c) => ({
      cardDetailId: c.card_detail_id,
      bcx: c.bcx,
      gold: c.gold ?? false,
      foil: c.foil ?? 0,
      edition: c.edition,
      name: c.name,
    }));
  }

  /**
   * Individual stakeable card uids for one group from fetchGroupedStakeCards.
   * The endpoint filters by the group's attributes, so pass them verbatim.
   */
  async function fetchAvailableStakeCards(
    player: string,
    stakeTypeUid: string,
    deedUid: string,
    group: {
      cardDetailId: number;
      bcx: number;
      gold: boolean;
      edition: number;
      name: string;
    },
    offset = 0,
    limit = 100
  ): Promise<SplAvailableStakeCard[]> {
    const data = vapiData(
      await get("vapi", SPL_VAPI.LAND_STAKE_CARDS_AVAILABLE(stakeTypeUid), {
        params: {
          deedUid,
          player,
          offset,
          limit,
          card_detail_id: group.cardDetailId,
          bcx: group.bcx,
          gold: group.gold,
          edition: group.edition,
          name: group.name,
        },
      })
    ) as {
      ids?: {
        uid: string;
        card_detail_id: number;
        bcx: number;
        foil?: number;
        edition: number;
        name: string;
      }[];
    } | null;
    return (data?.ids ?? []).map((c) => ({
      uid: c.uid,
      cardDetailId: c.card_detail_id,
      bcx: c.bcx,
      foil: c.foil ?? 0,
      edition: c.edition,
      name: c.name,
    }));
  }

  // ── vapi: liquidity ────────────────────────────────────────────────────────

  async function fetchPlayerPoolInfo(
    player: string
  ): Promise<PlayerTradeHubPosition[]> {
    const data = vapiData(
      await get("vapi", SPL_VAPI.LAND_LIQUIDITY_POOLS_ALL(player))
    ) as { all: { positions: PlayerTradeHubPosition[] } } | undefined;
    if (!data) throw new Error(INVALID);

    return data.all.positions
      .filter((pos) => pos.token !== "DEC-VOUCHER")
      .map(
        (pos) =>
          ({
            player,
            token: pos.token,
            balance: pos.balance,
            total_fees_earned_dec: pos.total_fees_earned_dec,
            total_fees_earned_resource: pos.total_fees_earned_resource,
            fees_earned_dec_1: pos.fees_earned_dec_1,
            fees_earned_resource_1: pos.fees_earned_resource_1,
            fees_earned_dec_30: pos.fees_earned_dec_30,
            fees_earned_resource_30: pos.fees_earned_resource_30,
            share_percentage: 0,
          }) as PlayerTradeHubPosition
      );
  }

  /**
   * The player's LP position in every pool, keyed by resource symbol, in one
   * read. `positions` holds `DEC-<RESOURCE>` (total LP shares); `vestings`
   * holds `VESTING-<RESOURCE>` (shares still inside the 30-day lock) where SPL
   * sends it (QA does, production has no vesting yet, so 0).
   */
  async function fetchPlayerPoolPositions(
    player: string
  ): Promise<Record<string, SplPlayerPoolPosition>> {
    const data = vapiData(
      await get("vapi", SPL_VAPI.LAND_LIQUIDITY_POOLS_WITH_VESTING(player))
    ) as {
      all?: {
        positions?: { token: string; balance: number | string | null }[];
        vestings?: { token: string; balance: number | string | null }[];
      };
    } | null;
    if (!data?.all) throw new Error(INVALID);
    const out: Record<string, SplPlayerPoolPosition> = {};
    const entry = (symbol: string) =>
      (out[symbol] ??= { symbol, shares: 0, vestingShares: 0 });
    for (const { token, balance } of data.all.positions ?? []) {
      if (!token.startsWith("DEC-")) continue;
      entry(token.slice(4)).shares = Number(balance ?? 0) || 0;
    }
    for (const { token, balance } of data.all.vestings ?? []) {
      if (!token.startsWith("VESTING-")) continue;
      entry(token.slice(8)).vestingShares = Number(balance ?? 0) || 0;
    }
    return out;
  }

  async function fetchLandResourcesPools(): Promise<SplLandPool[]> {
    const data = vapiData(await get("vapi", SPL_VAPI.LAND_LIQUIDITY_LANDPOOLS));
    if (!Array.isArray(data)) throw new Error(INVALID);
    return data as SplLandPool[];
  }

  async function fetchLandLiquidityPools(): Promise<SplLandPool[]> {
    const data = vapiData(await get("vapi", SPL_VAPI.LAND_LIQUIDITY_POOLS));
    if (!Array.isArray(data)) throw new Error(INVALID);
    return data as SplLandPool[];
  }

  // ── vapi: JWT production reads ─────────────────────────────────────────────

  async function fetchProductionOverview(
    player: string,
    token: string
  ): Promise<SplProductionOverview> {
    const response = (await get("vapi", SPL_VAPI.LAND_PRODUCTION_OVERVIEW, {
      params: { player },
      token,
      timeoutMs: PRODUCTION_OVERVIEW_TIMEOUT_MS,
    })) as SplProductionOverviewResponse | null;
    if (!response?.data) throw new Error(INVALID);
    const regions = response.data.regions;
    if (!regions) throw new Error(INVALID);
    return {
      regions: Array.isArray(regions)
        ? regions.map((region) => normalizeProductionRegion(region, player))
        : (regions.items ?? []),
      totalDecStaked: response.data.dark_energy?.total_dec_staked ?? 0,
    };
  }

  async function fetchSplHarvestableResources(
    player: string,
    regionUid: string,
    token: string
  ): Promise<SplHarvestableResource[]> {
    const response = (await get("vapi", SPL_VAPI.LAND_REGION_HARVESTABLE, {
      params: { player, region_uid: regionUid },
      token,
    })) as SplHarvestableResponse | null;
    if (!response?.data) throw new Error(INVALID);
    return Array.isArray(response.data) ? response.data : [];
  }

  /**
   * The full region production overview: stored balances, the per-plot worksite
   * rows (including `grain_req_per_hour`) and the region's `resource_recipes`.
   */
  async function fetchRegionOverview(
    player: string,
    regionUid: string,
    token: string
  ): Promise<SplRegionOverviewData> {
    const body = (await get("vapi", SPL_VAPI.LAND_REGION_OVERVIEW, {
      params: { player, region_uid: regionUid },
      token,
    })) as SplRegionOverviewResponse | null;
    if (body?.status !== "success" || !body.data) {
      throw new Error(
        `Failed to load region overview for ${regionUid}: ${INVALID}`
      );
    }
    return body.data;
  }

  return {
    fetchPlayerCardCollection,
    fetchPlayerBalances,
    fetchDecBalance,
    fetchPlayerInventory,
    fetchPlayerAuthorities,
    fetchMarketListingsByCard,
    fetchTransactionLookup,
    fetchLastBlock,
    fetchRegionDataPlayer,
    fetchBuildingWorkOrders,
    fetchBuildingWorkOrderHistory,
    fetchPlotWorkOrderHistory,
    fetchBuildingPlot,
    fetchBuildingCandidates,
    fetchOwnedDeedRegions,
    fetchOwnedResource,
    fetchDeed,
    fetchStakedAssets,
    fetchTaxes,
    fetchAllDeedProjects,
    fetchAllDeedHarvestActions,
    fetchGroupedStakeItems,
    fetchAvailableStakeItems,
    fetchPowerCoreCount,
    fetchPowerCoreAvailableIds,
    fetchGroupedStakeCards,
    fetchAvailableStakeCards,
    fetchPlayerPoolInfo,
    fetchPlayerPoolPositions,
    fetchLandResourcesPools,
    fetchLandLiquidityPools,
    fetchProductionOverview,
    fetchSplHarvestableResources,
    fetchRegionOverview,
  };
}
