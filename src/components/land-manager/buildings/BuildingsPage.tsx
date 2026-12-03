"use client";

import ConfigurePanel from "@/components/land-manager/production/ConfigurePanel";
import { useAsyncData } from "@/hooks/useAsyncData";
import { useProductionPlotActions } from "@/hooks/useProductionPlotActions";
import { useLandManagerContext } from "@/lib/frontend/context/LandManagerContext";
import { getBuildingsPageData } from "@/lib/frontend/land-buildings-data";
import type { WorkOrderCatalog } from "@/lib/shared/buildings/work-order-catalog";
import { levelInfo } from "@/lib/shared/buildings/work-order-catalog";
import { getLandManagerProductionLink } from "@/lib/utils/deedUtil";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import {
  Add as AddIcon,
  Refresh as RefreshIcon,
  Tune as TuneIcon,
} from "@mui/icons-material";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Collapse,
  IconButton,
  Link as MuiLink,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import BuildingBulkMenu from "./BuildingBulkMenu";
import BuildingFilterToggle from "./BuildingFilterToggle";
import BulkSettingsDialog from "./BulkSettingsDialog";
import PlaceWorkOrderDialog, { formatDuration } from "./PlaceWorkOrderDialog";
import { filterBuildingRows, toBuildingRow } from "./buildingRows";

export default function BuildingsPage({
  catalog,
}: {
  catalog: WorkOrderCatalog;
}) {
  const { data, loading, error, refetch } = useAsyncData(
    "buildings-page",
    () => getBuildingsPageData(),
    { errorMessage: "Failed to load buildings" }
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [orderRowPlot, setOrderRowPlot] = useState<number | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const { auth } = useLandManagerContext();
  const actions = useProductionPlotActions({
    username: auth.username ?? "",
    onSuccess: () => refetch({ silent: true }),
  });
  const toggleConfigure = (uid: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(uid)) next.add(uid);
      return next;
    });

  const [nowMs] = useState(() => Date.now());
  const rows = useMemo(
    () =>
      (data?.buildings ?? []).map((deed) =>
        toBuildingRow(deed, data?.workOrders.orders ?? [], nowMs)
      ),
    [data, nowMs]
  );
  const counts = useMemo(() => {
    const result: Record<string, number> = {};
    for (const row of rows)
      result[row.shorthand] = (result[row.shorthand] ?? 0) + 1;
    return result;
  }, [rows]);
  const filtered = useMemo(
    () => filterBuildingRows(rows, new Set(selected)),
    [rows, selected]
  );
  const orderRow = rows.find((r) => r.plotId === orderRowPlot);
  const player = data?.player ?? null;

  return (
    <Stack spacing={2}>
      <Stack
        direction="row"
        spacing={1}
        sx={{ width: "100%", maxWidth: 200, alignItems: "stretch" }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <BuildingBulkMenu
            filteredCount={filtered.length}
            disabled={!player || actions.busy}
            onOpenSettings={() => setBulkOpen(true)}
          />
        </Box>
      </Stack>
      <BuildingFilterToggle
        value={selected}
        counts={counts}
        onChange={setSelected}
      />
      <Stack direction="row" alignItems="center" gap={1}>
        <Button
          size="small"
          startIcon={<RefreshIcon />}
          onClick={() => refetch()}
          disabled={loading || actions.busy}
        >
          Refresh
        </Button>
      </Stack>
      {actions.error && (
        <Alert severity="error" onClose={actions.clearError}>
          {actions.error}
        </Alert>
      )}
      {(error || data?.error) && (
        <Alert severity="error">{error ?? data?.error}</Alert>
      )}
      {loading && !data ? (
        <CircularProgress />
      ) : (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell />
              <TableCell>Building</TableCell>
              <TableCell>Level</TableCell>
              <TableCell>Plot</TableCell>
              <TableCell>Work orders</TableCell>
              <TableCell>Finished in</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((row) => {
              const max = levelInfo(
                catalog[row.shorthand],
                row.level
              )?.maxQueueSize;
              const hours =
                row.queueEndsAtMs === null
                  ? null
                  : Math.max(0, (row.queueEndsAtMs - nowMs) / 3_600_000);
              return (
                <Fragment key={row.plotId}>
                  <TableRow
                    hover
                    sx={{ cursor: "pointer" }}
                    onClick={(event) => {
                      if (
                        (event.target as HTMLElement).closest(
                          "button, a, input, [role=button]"
                        )
                      )
                        return;
                      toggleConfigure(row.deed.deed_uid);
                    }}
                  >
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      <Tooltip title="Configure plot">
                        <IconButton
                          size="small"
                          color={
                            expanded.has(row.deed.deed_uid)
                              ? "primary"
                              : "default"
                          }
                          aria-label={`Configure ${row.name} ${row.plotId}`}
                          onClick={() => toggleConfigure(row.deed.deed_uid)}
                        >
                          <TuneIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1} alignItems="center">
                        {row.image && (
                          <Box
                            component="img"
                            src={row.image}
                            alt=""
                            sx={{ width: 28, height: 28, objectFit: "contain" }}
                          />
                        )}
                        <Typography variant="body2">{row.name}</Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>{row.level}</TableCell>
                    <TableCell>
                      <MuiLink
                        component={Link}
                        href={getLandManagerProductionLink(
                          row.regionNumber,
                          row.tractNumber,
                          row.plotNumber
                        )}
                      >
                        {row.regionUid} · {row.plotId}
                      </MuiLink>
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.75} alignItems="center">
                        {row.openOrders.map((order) => {
                          const remainingHours = Math.max(
                            0,
                            (new Date(order.end_date).getTime() - nowMs) /
                              3_600_000
                          );
                          return (
                            <Tooltip
                              key={order.work_order_id}
                              title={`${order.item_symbol} × ${order.total_quantity} · ${formatDuration(remainingHours)} left`}
                            >
                              <Box
                                component="img"
                                src={resourceIconUrl(order.item_symbol)}
                                alt={order.item_symbol}
                                sx={{
                                  width: 40,
                                  height: 40,
                                  objectFit: "contain",
                                  p: 0.5,
                                  border: 1,
                                  borderColor: "divider",
                                  borderRadius: 1,
                                  bgcolor: "background.default",
                                  opacity: order.status === 2 ? 1 : 0.5,
                                }}
                              />
                            </Tooltip>
                          );
                        })}
                        {max !== undefined && row.openOrders.length < max && (
                          <Tooltip title="Add work order">
                            <IconButton
                              size="small"
                              aria-label={`Add work order on ${row.name} ${row.plotId}`}
                              onClick={() => setOrderRowPlot(row.plotId)}
                              sx={{
                                width: 40,
                                height: 40,
                                border: 1,
                                borderColor: "divider",
                                borderRadius: 1,
                                bgcolor: "background.default",
                              }}
                            >
                              <AddIcon />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Typography variant="caption" color="text.secondary">
                          {row.openOrders.length}
                          {max ? ` / ${max}` : ""}
                        </Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      {hours === null ? "idle" : formatDuration(hours)}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell colSpan={6} sx={{ py: 0, border: 0 }}>
                      <Collapse
                        in={expanded.has(row.deed.deed_uid)}
                        unmountOnExit
                      >
                        <ConfigurePanel
                          building
                          deed={row.deed}
                          username={auth.username ?? ""}
                          spsRatio={0}
                          prices={null}
                          actions={actions}
                          maxWorkers={
                            levelInfo(catalog[row.shorthand], row.level)
                              ?.workerSlots
                          }
                          onSaved={() => refetch({ silent: true })}
                        />
                      </Collapse>
                    </TableCell>
                  </TableRow>
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      )}
      {orderRow && player && data && (
        <PlaceWorkOrderDialog
          row={orderRow}
          player={player}
          catalog={catalog}
          orders={data.workOrders.orders}
          timeCrystalPp={data.workOrders.time_crystal_value}
          onClose={() => setOrderRowPlot(null)}
          onPlaced={() => refetch({ silent: true })}
        />
      )}
      {bulkOpen && player && (
        <BulkSettingsDialog
          player={player}
          plotIds={filtered.map((r) => r.plotId)}
          onClose={() => setBulkOpen(false)}
          onDone={() => refetch({ silent: true })}
        />
      )}
    </Stack>
  );
}
