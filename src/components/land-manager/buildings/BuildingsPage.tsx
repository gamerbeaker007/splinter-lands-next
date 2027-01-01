"use client";

import ConfigurePanel from "@/components/land-manager/production/ConfigurePanel";
import RegionResourceSummary from "@/components/land-manager/harvest/RegionResourceSummary";
import { useAsyncData } from "@/hooks/useAsyncData";
import {
  getWorkOrderHistorySeen,
  markWorkOrderHistorySeen,
} from "@/lib/backend/actions/land-manager/work-order-history-actions";
import { useProductionPlotActions } from "@/hooks/useProductionPlotActions";
import { useTxBroadcast } from "./useTxBroadcast";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import {
  type BuildingsPageData,
  type FindBuildingsData,
  getBuildingsPageData,
  getFindBuildingsData,
  getRunningOrdersData,
  getWorkOrderHistory,
  type RunningOrdersData,
} from "@/lib/frontend/land-buildings-data";
import {
  countUnreadOrders,
  seenMarkOf,
  UNREAD_COUNT_PAGE,
  type WorkOrderSeenMark,
} from "@/lib/shared/buildings/work-order-history";
import {
  affinities,
  type AffinityId,
} from "@/lib/shared/buildings/building-data";
import { minAllowedWorkOrderPp } from "@/lib/shared/buildings/building-staking-rules";
import { buildUpdateWorksiteOp } from "@/lib/shared/operations/opBuilders";
import {
  roundQty,
  workOrderQtyForNet,
} from "@/lib/shared/buildings/work-order-estimate";
import { TAX_RATE } from "@/lib/shared/statics";
import { useDerivedState } from "@/hooks/useSyncedState";
import {
  isMillItem,
  levelInfo,
  type WorkOrderCatalog,
} from "@/lib/shared/buildings/work-order-catalog";
import {
  findRegionOption,
  type RegionOption,
} from "@/lib/shared/regions/regionOptions";
import { Refresh as RefreshIcon } from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  ButtonGroup,
  CircularProgress,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import AffinityFilterToggle from "./AffinityFilterToggle";
import BuildingFilterToggle from "@/components/land/BuildingFilterToggle";
import BuildingTable, { type BuildingAction } from "./BuildingTable";
import BulkSettingsDialog from "./BulkSettingsDialog";
import ClaimWorkOrdersDialog from "./ClaimWorkOrdersDialog";
import ItemPicker from "./ItemPicker";
import PlayerBalanceItems from "./PlayerBalanceItems";
import PlaceWorkOrderLive from "./PlaceWorkOrderLive";
import RegionPicker from "./RegionPicker";
import SpeedUpWorkOrderDialog from "./SpeedUpWorkOrderDialog";
import SpeedUpConstructionDialog from "./SpeedUpConstructionDialog";
import TxStatus from "./TxStatus";
import WorkOrderHistory from "./WorkOrderHistory";
import MyQueueTable from "./MyQueueTable";
import {
  type BuildingRow,
  type BuildingSort,
  type BuildingSortKey,
  claimLines,
  countAffinities,
  filterAffinityRows,
  filterBuildingRegions,
  filterBuildingRows,
  myQueueOrders,
  type RowContext,
  rowFromCandidate,
  rowFromDeed,
  sortBuildingRows,
  toBuildingRow,
} from "./buildingRows";

/**
 * - `mine` (default): your buildings, with all owner actions.
 * - `all`: every building that can make the item you pick (yours and
 *   rentable ones), from SPL's candidate search.
 * - `queue`: every building where you have a work order, running or
 *   finished and not yet claimed (yours and other players').
 * - `history`: the work orders you claimed (`wo/history`), with a badge for
 *   the ones claimed since you last looked.
 */
type BuildingsTab = "mine" | "all" | "queue" | "history";
const TABS: BuildingsTab[] = ["mine", "all", "queue", "history"];

/** Everything the page is driven by; kept in the URL so a link reproduces it. */
interface ViewState {
  tab: BuildingsTab;
  /** Item search (`all`). */
  item: string | null;
  qty: number;
  region: RegionOption | null;
  /** Affinity filter on the found buildings (`all`); empty shows all. */
  affinity: AffinityId[];
  sort: BuildingSort | null;
}

const SORT_KEYS: BuildingSortKey[] = [
  "name",
  "level",
  "plot",
  "owner",
  "queue",
  "free",
  "ready",
  "speed",
  "rent",
  "pp",
];

/** Known affinity ids from a comma-separated list. */
function parseAffinity(value: string | null): AffinityId[] {
  const ids = value?.split(",") ?? [];
  return affinities.map((a) => a.id).filter((id) => ids.includes(id));
}

/** A wanted quantity: fractional with 3 decimals, 1 when empty or invalid. */
function parseQty(value: string | null): number {
  const qty = roundQty(Number(value));
  return qty > 0 ? qty : 1;
}

function readView(params: URLSearchParams, regions: RegionOption[]): ViewState {
  const sortKey = params.get("sort") as BuildingSortKey | null;
  return {
    tab: TABS.includes(params.get("view") as BuildingsTab)
      ? (params.get("view") as BuildingsTab)
      : "mine",
    item: params.get("item"),
    qty: parseQty(params.get("qty")),
    region: findRegionOption(regions, params.get("region")),
    affinity: parseAffinity(params.get("affinity")),
    sort:
      sortKey && SORT_KEYS.includes(sortKey)
        ? { key: sortKey, dir: params.get("dir") === "asc" ? "asc" : "desc" }
        : null,
  };
}

function writeView(view: ViewState): string {
  const params = new URLSearchParams();
  if (view.tab !== "mine") params.set("view", view.tab);
  if (view.item) params.set("item", view.item);
  if (view.item || view.qty !== 1) params.set("qty", String(view.qty));
  if (view.region) params.set("region", String(view.region.number));
  if (view.affinity.length > 0) params.set("affinity", view.affinity.join(","));
  if (view.sort) {
    params.set("sort", view.sort.key);
    params.set("dir", view.sort.dir);
  }
  return params.toString();
}

/** `key`: the view it was loaded for (a load for another view is not shown). */
type Loaded = { key: string } & (
  | { kind: "own"; data: BuildingsPageData }
  | { kind: "running"; data: RunningOrdersData }
  | { kind: "find"; data: FindBuildingsData }
);

/**
 * Rows of whatever was loaded, before the region/type filters and sort. The
 * queue keeps only buildings with one of the player's orders unless
 * `allBuildings` (claiming needs every own building).
 */
function rowsOf(loaded: Loaded | null, allBuildings = false): BuildingRow[] {
  if (!loaded?.data.player) return [];
  const player = loaded.data.player;
  if (loaded.kind === "find") {
    const { candidates, plots, readAt, timeCrystalPp } = loaded.data;
    const context: RowContext = { player, nowMs: readAt, timeCrystalPp };
    return candidates.map((c) =>
      rowFromCandidate(c, plots[c.plot_id] ?? null, context)
    );
  }
  const { buildings, plots, constructions, readAt, workOrders } = loaded.data;
  const context: RowContext = {
    player,
    nowMs: readAt,
    timeCrystalPp: workOrders.time_crystal_value,
  };
  const own = buildings.map((deed) =>
    toBuildingRow(
      deed,
      plots[deed.plot_id] ?? null,
      context,
      constructions[deed.plot_id] ?? null
    )
  );
  if (loaded.kind === "own") return own;
  const others = loaded.data.otherDeeds.map((deed) =>
    rowFromDeed(deed, plots[deed.plot_id] ?? null, context)
  );
  const all = [...own, ...others];
  return allBuildings
    ? all
    : all.filter((row) => row.queue.some((order) => order.player === player));
}

type OpenDialog =
  | { kind: Exclude<BuildingAction, "activateConstruction">; row: BuildingRow }
  | { kind: "bulkSettings" | "claim" };

/**
 * The Buildings page: one table for the three views (`BuildingsTab`). The
 * bulk actions (settings on your buildings, claiming) are always there; the
 * filter bar follows the view, the building type filter only on yours.
 */
export default function BuildingsPage({
  catalog,
  regions,
}: {
  catalog: WorkOrderCatalog;
  regions: RegionOption[];
}) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const view = readView(new URLSearchParams(searchParams.toString()), regions);
  const setView = (patch: Partial<ViewState>) => {
    const qs = writeView({ ...view, ...patch });
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };
  const findMode = view.tab === "all";
  const historyMode = view.tab === "history";
  /**
   * The item search reads the own buildings alongside for the bulk actions.
   * The history doesn't: it has no bulk actions, and the own reads cost a
   * plot read per building.
   */
  const ownAlongside = findMode;

  // The quantity is committed on blur/Enter, not per keystroke (one SPL read each).
  // Follows the URL too (back/forward, an opened link).
  const [qtyDraft, setQtyDraft] = useDerivedState(view.qty, String);
  const commitQty = () => {
    const qty = parseQty(qtyDraft);
    setQtyDraft(String(qty));
    if (qty !== view.qty) setView({ qty });
  };

  // "You want" is what you receive; the order itself also covers the fees.
  // Search with the smallest order that can deliver it (your own building,
  // same region: tax only), so no building is listed that refuses even that.
  const orderQty = workOrderQtyForNet({
    taxRate: TAX_RATE,
    rentRate: 0,
    differentRegion: false,
    net: view.qty,
  });

  const loadKey = historyMode
    ? null
    : findMode
      ? view.item
        ? `buildings|find|${view.item}|${orderQty}|${view.region?.uid ?? ""}`
        : null
      : `buildings|${view.tab}`;
  // Refresh and the reload after an action read live (CLAUDE.md); a view
  // change or a remount may use the in-tab memo.
  const freshRef = useRef({ main: false, own: false, history: false });
  const takeFresh = (which: "main" | "own" | "history") => {
    const fresh = freshRef.current[which];
    freshRef.current[which] = false;
    return fresh;
  };
  const {
    data: loaded,
    loading,
    error,
    refetch,
  } = useAsyncData<Loaded>(
    loadKey,
    async () => {
      const key = loadKey ?? "";
      const fresh = takeFresh("main");
      if (findMode) {
        return {
          key,
          kind: "find",
          data: await getFindBuildingsData(
            {
              itemSymbol: view.item ?? "",
              quantity: orderQty,
              regionUid: view.region?.uid,
            },
            fresh
          ),
        };
      }
      return view.tab === "queue"
        ? { key, kind: "running", data: await getRunningOrdersData(fresh) }
        : { key, kind: "own", data: await getBuildingsPageData(fresh) };
    },
    { errorMessage: "Failed to load buildings" }
  );

  // The previous view's data stays around while the next one loads; it must
  // not be drawn with the new view's filters (it flickered the wrong table).
  const data = loaded?.key === loadKey ? loaded : null;
  // The item search and the history have no own-building reads; the bulk
  // actions (settings, claiming) read them alongside (memoised, the same as
  // "My buildings").
  const ownSource = useAsyncData<Loaded>(
    ownAlongside ? "buildings|own-for-bulk" : null,
    async () => ({
      key: "buildings|own-for-bulk",
      kind: "own",
      data: await getBuildingsPageData(takeFresh("own")),
    }),
    { errorMessage: "Failed to load your buildings" }
  );
  const bulkData = ownAlongside ? (ownSource.data ?? null) : data;

  const [selected, setSelected] = useState<string[]>([]);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const {
    auth,
    allRegions,
    config,
    refreshKey: shellRefreshKey,
  } = useLandManagerContext();
  // Refresh and actions here re-read the resource and item cards only; the
  // shell's `triggerRefresh` would also re-read the slow production overview.
  const [resourceRefresh, setResourceRefresh] = useState(0);
  const refreshKey = shellRefreshKey + resourceRefresh;

  // History badge: claimed orders newer than the player's seen mark (DB),
  // counted on the first history page. Read on every view.
  const username = auth.username?.toLowerCase() ?? null;
  const unread = useAsyncData(
    username ? `buildings|history-unread|${username}` : null,
    async () => {
      const fresh = takeFresh("history");
      const [seen, first] = await Promise.all([
        getWorkOrderHistorySeen(),
        getWorkOrderHistory({ limit: UNREAD_COUNT_PAGE, offset: 0 }, fresh),
      ]);
      return { seen, newest: seenMarkOf(first.orders), orders: first.orders };
    },
    {
      errorMessage: "Failed to load the work order history",
      keepPreviousData: true,
    }
  );
  const unreadCount = unread.data
    ? countUnreadOrders(unread.data.orders, unread.data.seen)
    : 0;
  // What was unread when the history was opened stays marked "New" while it
  // is open (the mark itself moves on at once).
  const [newSince, setNewSince] = useState<{
    mark: WorkOrderSeenMark | null;
  } | null>(null);
  // Leaving the history (tab, back button) ends that: nothing is new any more.
  if (!historyMode && newSince) setNewSince(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const unreadData = unread.data;
  const mutateUnread = unread.mutate;
  useEffect(() => {
    if (!historyMode || !unreadData?.newest || unreadCount === 0) return;
    const before = unreadData.seen;
    void markWorkOrderHistorySeen(unreadData.newest)
      .then((stored) => {
        setNewSince((current) => current ?? { mark: before });
        mutateUnread({ ...unreadData, seen: stored });
      })
      .catch(() => {
        // Not marked: the badge stays and is tried again on the next read.
      });
  }, [historyMode, unreadData, unreadCount, mutateUnread]);

  const actions = useProductionPlotActions({
    username: auth.username ?? "",
    onSuccess: () => {
      freshRef.current.main = true;
      void refetch({ silent: true });
    },
  });

  const player = data?.data.player ?? bulkData?.data.player ?? null;
  const nowMs = data?.data.readAt ?? bulkData?.data.readAt ?? 0;
  const regionUid = view.region?.uid;
  const inRegion = (row: BuildingRow) =>
    !regionUid || row.regionUid === regionUid;
  const allRows = useMemo(() => {
    const mainRows = rowsOf(data ?? null);
    const constructionRows = findMode
      ? rowsOf(ownSource.data ?? null).filter(
          (row) =>
            row.constructionState !== null &&
            !mainRows.some((candidate) => candidate.plotId === row.plotId)
        )
      : [];
    return [...mainRows, ...constructionRows].filter(
      (row) => !regionUid || row.regionUid === regionUid
    );
  }, [data, findMode, ownSource.data, regionUid]);
  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const row of allRows)
      result[row.shorthand] = (result[row.shorthand] ?? 0) + 1;
    return result;
  }, [allRows]);
  const sortKey = view.sort?.key;
  const sortDir = view.sort?.dir;
  // Mills use Grain on every terrain, so affinity says nothing about food.
  const showAffinity =
    findMode && !!view.item && !isMillItem(catalog, view.item);
  const affinityCounts = useMemo(() => countAffinities(allRows), [allRows]);
  // As a string: `view` is rebuilt every render.
  const affinityKey = showAffinity ? view.affinity.join(",") : "";
  // The building type filter belongs to "My buildings" only, the affinity
  // filter to "All buildings".
  const mineTab = view.tab === "mine";
  const regionOptions =
    mineTab && data?.kind === "own"
      ? filterBuildingRegions(regions, data.data.buildings)
      : mineTab
        ? []
        : regions;
  const rows = useMemo(
    () =>
      sortBuildingRows(
        filterAffinityRows(
          filterBuildingRows(allRows, new Set(mineTab ? selected : [])),
          parseAffinity(affinityKey)
        ),
        sortKey && sortDir ? { key: sortKey, dir: sortDir } : null
      ),
    [allRows, mineTab, selected, affinityKey, sortKey, sortDir]
  );
  const queueOrders = useMemo(
    () => (player ? myQueueOrders(rows, player) : []),
    [rows, player]
  );
  // Settings change the player's own buildings in the region filter (on
  // "My buildings" also the type filter: exactly the rows shown).
  const bulkRows = rowsOf(bulkData, true);
  const ownRows =
    view.tab === "mine"
      ? rows.filter((row) => row.constructionState === null)
      : bulkRows.filter(
          (row) => row.isOwn && inRegion(row) && row.constructionState === null
        );

  // Claiming is player-wide (never per building); it needs the own reads.
  const workOrders =
    bulkData && bulkData.kind !== "find" ? bulkData.data.workOrders : null;
  const toClaim =
    workOrders && player
      ? claimLines(workOrders.orders, bulkRows, player, nowMs)
      : [];
  const claimable = toClaim.length;
  const readLive = (silent: boolean) => {
    freshRef.current = { main: !historyMode, own: ownAlongside, history: true };
    if (!historyMode) void refetch({ silent });
    if (ownAlongside) void ownSource.refetch({ silent });
    void unread.refetch({ silent: true });
    setResourceRefresh((n) => n + 1);
    if (historyMode) setHistoryRefresh((n) => n + 1);
  };
  const reload = () => readLive(true);
  const activationTx = useTxBroadcast(player ?? "", reload);
  const busy = !player || actions.busy || activationTx.busy;

  return (
    <Stack spacing={2}>
      <RegionResourceSummary
        fixedAll
        regions={allRegions}
        enabledRegions={config.enabled_regions}
        refreshKey={refreshKey}
      >
        {username && (
          <PlayerBalanceItems
            catalog={catalog}
            username={username}
            refreshKey={refreshKey}
          />
        )}
      </RegionResourceSummary>
      <Stack direction="row" gap={1.5} flexWrap="wrap" alignItems="center">
        <ToggleButtonGroup
          exclusive
          size="small"
          color="primary"
          value={view.tab}
          onChange={(_, tab: BuildingsTab | null) => tab && setView({ tab })}
        >
          <ToggleButton value="mine">My buildings</ToggleButton>
          <ToggleButton value="all">All buildings</ToggleButton>
          <ToggleButton value="queue">My queue</ToggleButton>
          <ToggleButton value="history" title="Work order history">
            History
            {unreadCount > 0 && (
              <Box
                component="span"
                aria-label={`${unreadCount} new`}
                sx={{
                  ml: 0.75,
                  px: 0.75,
                  minWidth: 20,
                  lineHeight: "20px",
                  borderRadius: 10,
                  bgcolor: "error.main",
                  color: "error.contrastText",
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                {unreadCount >= UNREAD_COUNT_PAGE
                  ? `${UNREAD_COUNT_PAGE - 1}+`
                  : unreadCount}
              </Box>
            )}
          </ToggleButton>
        </ToggleButtonGroup>
        {!historyMode && (
          <ButtonGroup variant="outlined" size="small">
            <Button
              disabled={busy || ownRows.length === 0}
              onClick={() => setDialog({ kind: "bulkSettings" })}
            >
              Change settings ({ownRows.length})
            </Button>
            <Button
              disabled={busy || claimable === 0}
              onClick={() => setDialog({ kind: "claim" })}
            >
              Claim finished work orders{claimable > 0 ? ` (${claimable})` : ""}
            </Button>
          </ButtonGroup>
        )}
        <Button
          size="small"
          startIcon={<RefreshIcon />}
          onClick={() => readLive(false)}
          disabled={
            loading || ownSource.loading || unread.loading || actions.busy
          }
        >
          Refresh
        </Button>
      </Stack>
      <Stack direction="row" gap={1.5} flexWrap="wrap" alignItems="flex-start">
        {findMode && (
          <>
            <ItemPicker
              catalog={catalog}
              value={view.item}
              onChange={(item) => setView({ item })}
            />
            <TextField
              size="small"
              type="number"
              label="You want"
              value={qtyDraft}
              onChange={(e) => setQtyDraft(e.target.value)}
              onBlur={commitQty}
              onKeyDown={(e) => e.key === "Enter" && commitQty()}
              slotProps={{ htmlInput: { min: 0.001, step: 0.001 } }}
              sx={{ width: 120 }}
            />
            {view.item && orderQty !== view.qty && (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ alignSelf: "center" }}
              >
                Order ≥ {orderQty} (after tax)
              </Typography>
            )}
          </>
        )}
        {!historyMode && (
          <RegionPicker
            regions={regionOptions}
            value={view.region}
            onChange={(region) => setView({ region })}
          />
        )}
      </Stack>
      {view.tab === "mine" && (
        <BuildingFilterToggle
          value={selected}
          counts={counts}
          onChange={setSelected}
        />
      )}
      {showAffinity && data && (
        <AffinityFilterToggle
          value={view.affinity}
          counts={affinityCounts}
          onChange={(affinity) => setView({ affinity })}
        />
      )}
      {actions.error && (
        <Alert severity="error" onClose={actions.clearError}>
          {actions.error}
        </Alert>
      )}
      {(error || data?.data.error || ownSource.error) && (
        <Alert severity="error">
          {error ?? data?.data.error ?? ownSource.error}
        </Alert>
      )}
      {historyMode ? (
        username &&
        (unread.data || unread.error) && (
          <WorkOrderHistory
            key={historyRefresh}
            player={username}
            regions={regions}
            newSince={newSince ? newSince.mark : (unread.data?.seen ?? null)}
            fresh={historyRefresh > 0}
          />
        )
      ) : findMode && !view.item ? (
        <Typography variant="body2" color="text.secondary">
          Pick what to make to see every building that can do it: yours and
          other players&apos; buildings that are up for rent.
        </Typography>
      ) : loading && !data ? (
        <CircularProgress />
      ) : view.tab === "queue" ? (
        queueOrders.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            You have no work orders.
          </Typography>
        ) : (
          <MyQueueTable orders={queueOrders} />
        )
      ) : rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {findMode && allRows.length > 0
            ? "No buildings with the selected affinity."
            : findMode
              ? `No building can make ${view.qty} × ${view.item}${view.region ? ` in ${view.region.uid}` : ""} right now.`
              : "No buildings."}
        </Typography>
      ) : (
        <BuildingTable
          rows={rows}
          catalog={catalog}
          nowMs={nowMs}
          player={player}
          showOwnership={view.tab !== "mine"}
          showReady={findMode}
          showConstruction={rows.some((row) => row.constructionState !== null)}
          sort={view.sort}
          onSort={(sort) => setView({ sort })}
          busy={busy}
          onAction={(kind, row) => {
            if (kind === "activateConstruction") {
              const deed = row.deed;
              const projectId =
                deed?.stakingDetail?.active_land_project_id ?? null;
              if (!player || !deed || projectId === null) return;
              void activationTx.run([
                buildUpdateWorksiteOp(
                  player,
                  deed.region_uid,
                  deed.deed_uid,
                  projectId
                ),
              ]);
              return;
            }
            setDialog({ kind, row });
          }}
          renderConfigure={(row) =>
            row.deed && (
              <ConfigurePanel
                building
                deed={row.deed}
                username={auth.username ?? ""}
                spsRatio={0}
                prices={null}
                actions={actions}
                maxWorkers={
                  levelInfo(catalog[row.shorthand], row.level)?.workerSlots
                }
                basePpCap={
                  levelInfo(catalog[row.shorthand], row.level)?.basePpCap
                }
                workOrderPp={
                  row.settings
                    ? {
                        current: row.settings.work_order_pp,
                        minAllowed: minAllowedWorkOrderPp(
                          row.queue,
                          row.owner,
                          nowMs
                        ),
                      }
                    : undefined
                }
                onSaved={reload}
              />
            )
          }
        />
      )}

      {player && (
        <TxStatus tx={activationTx} successText="Building activated." />
      )}
      {player && dialog?.kind === "place" && (
        <PlaceWorkOrderLive
          row={dialog.row}
          player={player}
          catalog={catalog}
          presetSymbol={findMode ? (view.item ?? undefined) : undefined}
          presetQty={findMode ? view.qty : undefined}
          presetSourceRegionUid={view.region?.uid}
          onClose={() => setDialog(null)}
          onPlaced={reload}
        />
      )}
      {player && dialog?.kind === "speedUp" && (
        <SpeedUpWorkOrderDialog
          row={dialog.row}
          player={player}
          onClose={() => setDialog(null)}
          onDone={reload}
        />
      )}
      {player && dialog?.kind === "speedUpConstruction" && (
        <SpeedUpConstructionDialog
          row={dialog.row}
          player={player}
          onClose={() => setDialog(null)}
          onDone={reload}
        />
      )}
      {player && dialog?.kind === "settings" && (
        <BulkSettingsDialog
          player={player}
          buildings={[dialog.row]}
          title={`${dialog.row.name} L${dialog.row.level} (plot ${dialog.row.plotId})`}
          onClose={() => setDialog(null)}
          onDone={reload}
        />
      )}
      {player && dialog?.kind === "bulkSettings" && (
        <BulkSettingsDialog
          player={player}
          buildings={ownRows}
          onClose={() => setDialog(null)}
          onDone={reload}
        />
      )}
      {player && dialog?.kind === "claim" && (
        <ClaimWorkOrdersDialog
          player={player}
          lines={toClaim}
          regions={regions}
          onClose={() => setDialog(null)}
          onDone={reload}
        />
      )}
    </Stack>
  );
}
