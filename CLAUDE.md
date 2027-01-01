@AGENTS.md

# splinter-lands-next

Next.js 16 (`cacheComponents`) app for Splinterlands land statistics and the Land Manager. Auth via Hive Keychain → SPL JWT. A separate worker process (`src/scripts`, `npm run worker`) fills the DB with region data.

## SPL data access — one path per data type

The data type decides the path, never the call site. Pick the row for any new SPL call; add a row if the data type isn't listed. Per-visitor server calls are what caused SPL rate limits (429) as users grew.

| Data type | Path | Accessor |
| --- | --- | --- |
| Per-player deeds `/land/deeds?status=collection`, staked assets per deed, deed taxes (own deeds), liquidity pools, pool positions | Browser (live, ~30-60 s per-player in-tab memo) | `lib/frontend/player-data.ts`, `land-data.ts`, `land-production-data.ts` |
| Balances, inventory, player details, card collection (token only when viewing yourself; inventory is owner-only on SPL, so it is skipped without that token) | Browser | same loaders → `splBrowser` |
| Stake items / cards (pickers, power cores) | Browser | `land-production-data.ts`, `land-data.ts` |
| JWT reads: region harvestable + region overview | Browser, token from `splSession` | `land-data.ts` (one region's DEC: `getRegionDEC`) |
| JWT production overview `/land/resources/production/overview` (up to ~55 s for the largest accounts) | Browser, 10 min memo warmed by the shell (alerts provider); broadcasts / Refresh invalidate it | `useProductionOverview` for display and as a plan's region list; `getProductionOverview({ fresh: true })` only where the overview's own numbers drive a broadcast (DEC power plan) |
| Owned regions `/land/deeds/owned/:player` (region pickers, `allRegions`) | Browser (60 s memo), loaded by `LandManagerContext` | `getOwnedLandManagerRegions` |
| Authorities `/players/authorities` (UI status) | Browser (5 min memo) | `getAuthorityStatus` |
| Card market listings `market_query_by_card` (rental/buy planning; SPL requires a token since 2026-12-31, any player's will do) | Browser (live), token from `splSession` | `land-production-data.ts` |
| Land pools `/land/liquidity/landpools` (action planning) | Browser (live) | `land-data.ts` `getLandPools` |
| Full pool list `/land/liquidity/pools` (wallet-level pools such as VOUCHER, which `landpools` omits) | Browser (live) | `land-data.ts` `getLandLiquidityPools` |
| Deed history (projects / reward actions) | Browser | `loadDeedHistory` |
| Building work orders `/land/buildings/wo/live` (orders the player *placed*, for claiming; no token) and per building `/land/buildings/plot/:id` (settings + full queue incl. renters' orders; `construction=1` for construction progress instead of queue) | Browser (15 s memo, 5 plot reads at a time) | `getBuildingsPageData` (`lib/frontend/land-buildings-data.ts`) |
| Work order history per plot `/land/buildings/wo/history?plot_id=` (public, any player; claimed orders only, all pages, 5 plots at a time), joined with the plot reads above for open and unclaimed orders | Browser (6 h memo; the page's Refresh reads live, a broadcast of that player or an order leaving the queue drops it) | `getPlayerWorkOrderHistory` (`lib/frontend/player-work-order-history-data.ts`); calculations in `lib/shared/buildings/player-work-order-history.ts` (rent is paid in the item, DEC amounts are at current prices) |
| Work order candidates `/land/buildings/candidate` (own + rentable buildings that can make an item, SPL's queue estimate), plus each candidate's plot read; other players' deeds `/land/deeds/:plotId` for your running orders (5 min memo) | Browser (live, 15 s memo) | `getFindBuildingsData` / `getRunningOrdersData` (`lib/frontend/land-buildings-data.ts`); the plot is re-read live before placing (`PlaceWorkOrderLive`); the Upgrade Calculator's market search reads the candidate list alone (`getBuildingCandidates`, same memo, no plot reads) |
| Owned resources `/land/resources/owned?player[&resource]` (every region holding resources, for work order input/output region lists and the all-region summary) | Browser (30 s memo, one read for all resources or one read per requested symbol) | `getOwnedResources` (`lib/frontend/land-buildings-data.ts`; omit symbols to fetch all) |
| Tx lookup (polling after broadcast, Today panel, authority polling) | Browser, settled ids recorded per tab | `waitForTransactions` / `lookupTxOutcome` (`settledTxOutcomes.ts`) |
| Chain status: Hive head + SPL `/last_block` (broadcast sequencing, lag warning) | Server cache (5 s, shared by every visitor) | `getChainStatusAction` (`chainStatusService`) |
| Hive tx inclusion `find_transaction` (between broadcast batches) | Browser (Hive nodes, already in CSP) | `findHiveTransaction` (`lib/frontend/hive-browser-api.ts`) |
| SPL login `/players/v2/login` | Browser; server verifies once (`establishSessionAction`) | `splLoginInBrowser` |
| Shared data: card details, settings, prices, grouped market, market landing, region/tract deed taxes | Server cache (NodeCache / `"use cache"` when it runs during prerender) | `cardService`, `settingsService`, `tokenService`, `marketService`, `regionService` |
| Building static data `/land/buildings/static` (construction costs, recipes, blueprints, discounts) | Server cache (NodeCache, 7 days; admin Clear Cache refreshes): fetched once, mapped once by `mapBuildingStatic` (`lib/shared/buildings/building-static.ts`, levels + recipes by symbol/biome; the Land Manager's `WorkOrderCatalog`), and the /buildings `BuildingCatalog` built on it (`mapBuildingCatalog`, adds names, construction costs, blueprints); passed as props | `buildingService` (`getWorkOrderCatalog` / `getBuildingCatalog`) |
| DB data (region overview, metrics, leaderboards) | Server | `lib/backend/api/internal/*` |
| On-behalf rent/purchase: authorities check, listings exist (`marketListingCheck`, no retries), posting keys (Hive), verify-on-throw (Hive `find_transaction`) | Server (must know the truth before/after signing with the service key) | `onBehalfService`, `splAuthorityService`, `hiveBroadcastService` |
| Support page: DEC/SPS + HIVE/HBD balances, validator votes | Browser | `lib/frontend/support-data.ts` |
| Donation recording (reads the amount off SPL / the Hive chain before a DB write), playground plot import | Server (one-off lookups; the server must verify itself) | `support-actions`, `plot-actions` |
| Worker (`src/scripts`) | Raw server fetch | `spl-land-api` / `spl-base-api` |

- **One implementation, two transports.** Every read that both sides perform lives once in `lib/shared/spl/splReads.ts` (`createSplReads(get)`), pure and browser-safe. The server binds it to axios (`spl-clients.ts` → `splServerReads`, re-exported from `spl-base-api` / `spl-land-api`); the browser binds it to `fetch` (`lib/frontend/spl-browser-api.ts` → `splBrowser`). Never copy a read into either side.
- **Land 2.0 deeds:** list worksite names come from `worksite_details`, not the deed. Single-deed reads have no joined details, and market pricing uses standalone deeds; identify their known worksites from `structure_type` via `getPlotWorksiteType`. A deed's `player` is required. SPL JSON timestamps are strings; database timestamps are `Date` objects.
- **Browser reads** go only through `splBrowser`. No server fallback: a visitor who can't reach SPL can't play either, so failures throw into the caller's error state. Browser SPL hosts must be in the CSP `connect-src` (`next.config.ts`); dev mode (`NEXT_PUBLIC_SPL_DEV_API=true`) switches both the base URLs and the CSP to mavs-sl.
- **Move data to the browser by who shares it**, not by call count. Per-player data costs the server O(visitors) → browser. Shared data costs O(1) per TTL → server cache.
- **Pure computation** the browser needs lives in `lib/shared` (no prisma, `logger.server`, `next/headers`, NodeCache). Server actions that mix in DB data take the player's already-fetched SPL data as an argument (small payloads only — never upload a card collection).
- **In-tab cache:** `createBrowserCache(ttl)` (`lib/frontend/browser-cache.ts`), keys start with `<player>:`. After a broadcast call `invalidatePlayerBrowserCaches(player)`; pre-broadcast plan reads pass `force`/`fresh`. The Land Manager shell warms Harvest ↔ Production in the background (`lib/frontend/land-manager-prefetch.ts`, 60 s memos); `triggerRefresh` and the pages' Refresh read live.
- **Deed collections:** `loadPlayerDeedCollection` shares in-flight reads between player and Land Manager views; forced reads start a new request. Each collection page has a 60-second timeout. Region-overview reads propagate failures instead of treating balances as zero.
- Endpoint paths come from `lib/shared/config/spl-endpoints.ts` (`SPL_API`, `SPL_VAPI`, `SPL_PRICES_API`) — never hardcode a path.
- **Retry:** server clients share `splRetryConfig()` (`spl-retry.ts`): 8 retries at 5s/10s/20s/30s/1m/2m/4m/8m50s, 503 not retried, `Retry-After` wins. The browser uses the first 3 steps of the same schedule (`lib/shared/spl/splRetrySchedule.ts`).

## Auth

- Login: Keychain signs `${username}${ts}` → browser calls SPL login → `establishSessionAction(username, jwt)` verifies the token upstream once, sets the `jwt_token` cookie and seeds the verification cache (30 min).
- **One token, one place:** the `jwt_token` cookie (`secure`, `sameSite: strict`, deliberately **not** httpOnly). The server reads it in `getAuthStatus`; the browser reads the same cookie (`lib/frontend/splSession.ts`) to set `Authorization: Bearer` on its SPL calls — like the SPL site does. httpOnly would add nothing: the browser needs the token anyway.
- **Trust comes from SPL, not the cookie.** `getAuthStatus` decodes `sub` and has SPL verify the token for that user (forged/unsigned/`alg:none` tokens get 401 — verified live 2026-10-16). Every server action that acts for a player takes the player from `getAuthStatus`, never from the client. Actions that receive a `player` argument (run logs) must call `requirePlayer(player)` (`lib/backend/auth/requirePlayer.ts`).
- **Alt accounts** live in `account_settings` (one row per main account, `alt_accounts` array; add future account settings as columns). Adding one needs an SPL login as the alt: `addAltAccountAction` verifies that token and drops it. Alt tokens are never stored, so every switch is a new Keychain signature that replaces the `jwt_token` cookie, followed by a full reload (`reloadForAccount`).
- **The cookie is shared by all tabs**, so after a switch another tab still shows the old account: `AccountChangedDialog` blocks it until it reloads, and service-signed actions pass the account they act for to `requireFreshPlayer(claimed)`, which refuses a mismatch.
- **An SPL token is not enough to spend.** Every op signed by the land-service account goes through `runOnBehalf` (`lib/backend/services/onBehalfService.ts`): fresh token check, the player's posting-key signature under exactly this action (`verifyOnBehalfApproval`; the browser signs with `signOnBehalf`, both build the message with `lib/shared/onBehalfApproval.ts`; one signature per action, single use, 5 min), SPL authority, live listing check. Never call `broadcastOpsAsService` from anywhere else.
- A server action is a public endpoint: anything serving admin data calls `requireAdmin()` itself, whatever page uses it.
- A 401 on a browser JWT read clears the cookie and AuthContext logs out. A server session whose cookie JS can't read (old httpOnly cookie) is ended on load so the user logs in once more.
- Residual risk is token *theft* via XSS (not forgery): the CSP (`next.config.ts`) is the defence — keep `connect-src` / `script-src` tight.

## Effects and state (`react-hooks/set-state-in-effect` is enforced)

Never call `setState` synchronously in an effect. Pick the replacement by what the effect did:

- **Load data** → `useAsyncData(key, loader(signal), { errorMessage, keepPreviousData })` (`hooks/useAsyncData.ts`): `key = null` disables, encode every loader input in `key`; derived `loading`, stale responses dropped, `refetch({ silent })`, `mutate(data)`. JWT sections read through the `lib/frontend/land-data.ts` loaders (session from `splSession`); components that need the session itself use `useSplSession`.
- **Reset state when an input changes** → `useSyncedState` / `useDerivedState` (`hooks/useSyncedState.ts`, editable copy of a prop), the handler that changes the input, or adjust state during render.
- **Read localStorage** → `useLocalStorageValue(key)` (`undefined` until hydrated, `null` when unset).

## Conventions

- **Daily history charts** never send the full history to the browser. Data stays stored per day; a server action takes a `ChartPeriod` (`lib/shared/chartPeriod.ts`: daily 90 / weekly 104 / monthly 36 / yearly 10 points) and serves a series derived from the raw cache with `createPeriodCache` (`api/internal/derived-cache.ts`, recomputed only when that cache reloads). Compute anything needing neighbouring days (deltas, rolling/cumulative values) on the daily rows first, then group with `bucketByPeriod` / `bucketBySymbol`: balances end-of-period, rates mean, flows sum. UI: `ChartPeriodToggle`.
- **Components and Storybook:** `components/ui` = generic (no Splinterlands knowledge), `components/land` = Splinterlands pieces used on more than one page, `components/<page>` = one page; move a component up once a second page imports it. Story titles come from the folder (`.storybook/main.ts`: UI / Land / Pages / Dev), so stories set no `title`; test harnesses and regression stories go in `src/dev`. Storybook fails to start on a story outside these folders.
- Run `npm run format:all` (Prettier → `eslint --fix` → `tsc --noEmit`) and `npm run test:node` after changes.
- Import alias `@/` for internal imports.
- Blockchain flows: batch ops (`MAX_OPS_PER_BROADCAST`), verify with SPL op ids (`BroadcastResult.opTxIds`, `<hiveTxId>-N`), never bare Hive ids.
- Multi-batch broadcasts go through `runSequencedBroadcast` (`lib/frontend/sequencedBroadcast.ts`): batch k+1 is sent once batch k is in a Hive block plus one block (`waitForInclusion`, `transaction_status_api`), then SPL's verdict on all ops is awaited once. Never a fixed delay: hived allows 5 custom ops per account per block, counted over the node's pending pool. SPL processes blocks in order, so order holds without waiting for SPL in between; a batch SPL rejects doesn't stop later ones. The result lists the confirmed ops (`confirmedOpTxIds`) and `error` names what failed or may still land; an unknown outcome is never re-sent automatically.
- On-behalf (service key) batches are sent one at a time across all requests (account lock in `hiveBroadcastService`), each waited on with the same `waitForInclusion`; a send that throws is resolved on the chain the same way, never via SPL.
- SPL timing estimates (run time, confirmation timeouts, poll pacing) come from `lib/shared/hive/splCatchUp.ts`; recalibrate its constants with `npm run spl:catchup`.
