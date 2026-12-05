"use client";

import ConfigurePanel from "@/components/land-manager/production/ConfigurePanel";
import RegionResourceSummary from "@/components/land-manager/harvest/RegionResourceSummary";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useProductionPlotActions } from "@/hooks/useProductionPlotActions";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import {
  type BuildingsPageData,
  type FindBuildingsData,
  getBuildingsPageData,
  getFindBuildingsData,
  getRunningOrdersData,
  type RunningOrdersData,
} from "@/lib/frontend/land-buildings-data";
import { minAllowedWorkOrderPp } from "@/lib/shared/buildings/building-staking-rules";
import {
  roundQty,
  workOrderQtyForNet,
} from "@/lib/shared/buildings/work-order-estimate";
import { TAX_RATE } from "@/lib/shared/statics";
import { useDerivedState } from "@/hooks/useSyncedState";
import {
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
import { useMemo, useRef, useState } from "react";
import BuildingFilterToggle from "./BuildingFilterToggle";
import BuildingTable, { type BuildingAction } from "./BuildingTable";
import BulkSettingsDialog from "./BulkSettingsDialog";
import ClaimWorkOrdersDialog from "./ClaimWorkOrdersDialog";
import ItemPicker from "./ItemPicker";
import PlaceWorkOrderLive from "./PlaceWorkOrderLive";
import RegionPicker from "./RegionPicker";
import SpeedUpWorkOrderDialog from "./SpeedUpWorkOrderDialog";
import {
  type BuildingRow,
  type BuildingSort,
  type BuildingSortKey,
  claimLines,
  filterBuildingRows,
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
 */
type BuildingsTab = "mine" | "all" | "queue";

/** Everything the page is driven by; kept in the URL so a link reproduces it. */
interface ViewState {
  tab: BuildingsTab;
  /** Item search (`all`). */
  item: string | null;
  qty: number;
  region: RegionOption | null;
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

/** A wanted quantity: fractional with 3 decimals, 1 when empty or invalid. */
function parseQty(value: string | null): number {
  const qty = roundQty(Number(value));
  return qty > 0 ? qty : 1;
}

function readView(params: URLSearchParams, regions: RegionOption[]): ViewState {
  const sortKey = params.get("sort") as BuildingSortKey | null;
  return {
    tab:
      params.get("view") === "all" || params.get("view") === "queue"
        ? (params.get("view") as BuildingsTab)
        : "mine",
    item: params.get("item"),
    qty: parseQty(params.get("qty")),
    region: findRegionOption(regions, params.get("region")),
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
  const { buildings, plots, readAt, workOrders } = loaded.data;
  const context: RowContext = {
    player,
    nowMs: readAt,
    timeCrystalPp: workOrders.time_crystal_value,
  };
  const own = buildings.map((deed) =>
    toBuildingRow(deed, plots[deed.plot_id] ?? null, context)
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
  | { kind: BuildingAction; row: BuildingRow }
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

  const loadKey = findMode
    ? view.item
      ? `buildings|find|${view.item}|${orderQty}|${view.region?.uid ?? ""}`
      : null
    : `buildings|${view.tab}`;
  // Refresh and the reload after an action read live (CLAUDE.md); a view
  // change or a remount may use the in-tab memo.
  const freshRef = useRef({ main: false, own: false });
  const takeFresh = (which: "main" | "own") => {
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
  // The item search has no own-building reads; the bulk actions (settings,
  // claiming) read them alongside (memoised, the same as "My buildings").
  const ownSource = useAsyncData<Loaded>(
    findMode ? "buildings|own-for-bulk" : null,
    async () => ({
      key: "buildings|own-for-bulk",
      kind: "own",
      data: await getBuildingsPageData(takeFresh("own")),
    }),
    { errorMessage: "Failed to load your buildings" }
  );
  const bulkData = findMode ? (ownSource.data ?? null) : data;

  const [selected, setSelected] = useState<string[]>([]);
  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const { auth, allRegions, config, refreshKey } = useLandManagerContext();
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
  const allRows = useMemo(
    () =>
      rowsOf(data ?? null).filter(
        (row) => !regionUid || row.regionUid === regionUid
      ),
    [data, regionUid]
  );
  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const row of allRows)
      result[row.shorthand] = (result[row.shorthand] ?? 0) + 1;
    return result;
  }, [allRows]);
  const sortKey = view.sort?.key;
  const sortDir = view.sort?.dir;
  // The building type filter belongs to "My buildings" only.
  const mineTab = view.tab === "mine";
  const rows = useMemo(
    () =>
      sortBuildingRows(
        filterBuildingRows(allRows, new Set(mineTab ? selected : [])),
        sortKey && sortDir ? { key: sortKey, dir: sortDir } : null
      ),
    [allRows, mineTab, selected, sortKey, sortDir]
  );
  // Settings change the player's own buildings in the region filter (on
  // "My buildings" also the type filter: exactly the rows shown).
  const bulkRows = rowsOf(bulkData, true);
  const ownRows =
    view.tab === "mine"
      ? rows
      : bulkRows.filter((row) => row.isOwn && inRegion(row));

  // Claiming is player-wide (never per building); it needs the own reads.
  const workOrders =
    bulkData && bulkData.kind !== "find" ? bulkData.data.workOrders : null;
  const toClaim =
    workOrders && player
      ? claimLines(workOrders.orders, bulkRows, player, nowMs)
      : [];
  const claimable = toClaim.length;
  const busy = !player || actions.busy;
  const readLive = (silent: boolean) => {
    freshRef.current = { main: true, own: findMode };
    void refetch({ silent });
    if (findMode) void ownSource.refetch({ silent });
  };
  const reload = () => readLive(true);

  return (
    <Stack spacing={2}>
      <RegionResourceSummary
        fixedAll
        regions={allRegions}
        enabledRegions={config.enabled_regions}
        refreshKey={refreshKey}
      />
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
        </ToggleButtonGroup>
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
        <Button
          size="small"
          startIcon={<RefreshIcon />}
          onClick={() => readLive(false)}
          disabled={loading || ownSource.loading || actions.busy}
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
              helperText={
                view.item && orderQty !== view.qty
                  ? `Order ≥ ${orderQty} (after tax)`
                  : undefined
              }
              value={qtyDraft}
              onChange={(e) => setQtyDraft(e.target.value)}
              onBlur={commitQty}
              onKeyDown={(e) => e.key === "Enter" && commitQty()}
              slotProps={{ htmlInput: { min: 0.001, step: 0.001 } }}
              sx={{ width: 120 }}
            />
          </>
        )}
        <RegionPicker
          regions={regions}
          value={view.region}
          onChange={(region) => setView({ region })}
        />
      </Stack>
      {view.tab === "mine" && (
        <BuildingFilterToggle
          value={selected}
          counts={counts}
          onChange={setSelected}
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
      {findMode && !view.item ? (
        <Typography variant="body2" color="text.secondary">
          Pick what to make to see every building that can do it: yours and
          other players&apos; buildings that are up for rent.
        </Typography>
      ) : loading && !data ? (
        <CircularProgress />
      ) : rows.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {findMode
            ? `No building can make ${view.qty} × ${view.item}${view.region ? ` in ${view.region.uid}` : ""} right now.`
            : view.tab === "queue"
              ? "You have no work orders."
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
          sort={view.sort}
          onSort={(sort) => setView({ sort })}
          busy={busy}
          onAction={(kind, row) => setDialog({ kind, row })}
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
