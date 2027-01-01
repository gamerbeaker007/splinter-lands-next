/**
 * Every Splinterlands API path the app calls, grouped by host. Paths are
 * relative to the host's base URL (`splApiConfig`) and carry no query string —
 * callers pass parameters themselves.
 *
 * The same constants are used by the server axios clients, the worker and the
 * browser (`lib/frontend/spl-browser-api.ts`). Which side calls an endpoint is
 * decided per data type in CLAUDE.md, not here. Search for a constant to find
 * every caller of that endpoint.
 */

const enc = encodeURIComponent;

/** `SPL_API_BASE` (api.splinterlands.com). */
export const SPL_API = {
  // Auth
  LOGIN: "/players/v2/login",
  /** JWT — used only to verify a token server-side. */
  PLAYER_BALANCE_HISTORY: "/players/balance_history",

  // Global / shared data
  SETTINGS: "/settings",
  LAST_BLOCK: "/last_block",
  CARD_DETAILS: "/cards/get_details",
  MARKET_FOR_SALE_GROUPED: "/market/for_sale_grouped",
  MARKET_FOR_RENT_GROUPED: "/market/for_rent_grouped",
  MARKET_QUERY_BY_CARD: "/market/market_query_by_card",
  TRANSACTION_LOOKUP: "/transactions/lookup",

  // Per player
  PLAYER_BALANCES: "/players/balances",
  PLAYER_INVENTORY: "/players/inventory",
  PLAYER_AUTHORITIES: "/players/authorities",
  CARDS_COLLECTION: (player: string) => `/cards/collection/${enc(player)}`,
} as const;

/** `SPL_VAPI_BASE` (vapi.splinterlands.com). */
export const SPL_VAPI = {
  // Deeds
  /** List data has separate worksite, building and staking detail arrays. */
  LAND_DEEDS: "/land/deeds",
  /** Player-owned regions, with the owned deed count for each region. */
  LAND_DEEDS_OWNED: (player: string) => `/land/deeds/owned/${enc(player)}`,
  /** A single raw deed, without detail rows; its worksite is in structure_type. */
  LAND_DEED: (plotId: number | string) => `/land/deeds/${enc(plotId)}`,
  LAND_STAKED_ASSETS: (deedUid: string) =>
    `/land/stake/deeds/${enc(deedUid)}/assets`,
  LAND_TAXES: (deedUid: string) => `/land/resources/taxes/${enc(deedUid)}`,
  LAND_DEED_PROJECTS: (deedUid: string) =>
    `/land/projects/deed/${enc(deedUid)}/list`,
  LAND_DEED_REWARD_ACTIONS: (deedUid: string) =>
    `/land/resources/rewardactions/${enc(deedUid)}`,

  // Stake items / cards
  LAND_STAKE_ITEMS_GROUPED: (stakeTypeUid: string) =>
    `/land/stake/items/${enc(stakeTypeUid)}/grouped`,
  LAND_STAKE_ITEMS_AVAILABLE: (stakeTypeUid: string) =>
    `/land/stake/items/${enc(stakeTypeUid)}/available`,
  LAND_STAKE_CARDS_GROUPED: (stakeTypeUid: string) =>
    `/land/stake/cards/${enc(stakeTypeUid)}/grouped`,
  LAND_STAKE_CARDS_AVAILABLE: (stakeTypeUid: string) =>
    `/land/stake/cards/${enc(stakeTypeUid)}/available`,

  // Liquidity
  LAND_LIQUIDITY_POOLS_ALL: (player: string) =>
    `/land/liquidity/pools/${enc(player)}/all-no-vesting`,
  /** Every LP position (`positions`) and, on newer SPL, the 30-day locked part (`vestings`). */
  LAND_LIQUIDITY_POOLS_WITH_VESTING: (player: string) =>
    `/land/liquidity/pools/${enc(player)}/all`,
  /** Full pool list, including wallet-level pools such as VOUCHER. */
  LAND_LIQUIDITY_POOLS: "/land/liquidity/pools",
  /** Regional land pools only; wallet-level pools such as VOUCHER are omitted. */
  LAND_LIQUIDITY_LANDPOOLS: "/land/liquidity/landpools",

  // Resources
  LAND_RESOURCE_SUPPLY: "/land/resources/supply",

  // JWT-authenticated production reads
  LAND_PRODUCTION_OVERVIEW: "/land/resources/production/overview",
  LAND_REGION_HARVESTABLE: "/land/resources/production/region/harvestable",
  LAND_REGION_OVERVIEW: "/land/resources/production/region/overview",

  // Market
  MARKET_LANDING: "/market/landing",

  // Static game data
  LAND_BUILDINGS_STATIC: "/land/buildings/static",

  // Building work orders (queue of a player's own and placed orders)
  LAND_BUILDING_WORK_ORDERS_LIVE: "/land/buildings/wo/live",
  /** `?player` (orders the player placed) or `?plot_id` (orders made on the plot), `[&limit&offset]`: claimed work orders, last claimed first. */
  LAND_BUILDING_WORK_ORDER_HISTORY: "/land/buildings/wo/history",
  /** Buildings (own and rentable) that can make an item, with SPL's queue estimate. */
  LAND_BUILDING_CANDIDATES: "/land/buildings/candidate",
  /** `?player[&resource]`: every region holding that resource, or all resources. */
  LAND_RESOURCES_OWNED: "/land/resources/owned",
  /** One plot's building: settings and the full queue (every player's orders). */
  LAND_BUILDING_PLOT: (plotId: number | string) =>
    `/land/buildings/plot/${enc(plotId)}`,
} as const;

/** prices.splinterlands.com. */
export const SPL_PRICES_API = {
  PRICES: "/prices",
} as const;
