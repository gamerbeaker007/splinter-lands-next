"use client";

import { resourceName } from "@/components/resource/ResourceLabel";
import { usePlayerUrlParam } from "@/hooks/usePlayerUrlParam";
import { useTradeHubPrices } from "@/hooks/useTradeHubPrices";
import { usePlayerWorkOrderHistory } from "@/hooks/usePlayerWorkOrderHistory";
import { formatNumber } from "@/lib/formatters";
import { useFilters } from "@/lib/frontend/context/FilterContext";
import { isBuildingUnderConstruction } from "@/lib/shared/buildings/building-staking-rules";
import {
  buildPlayerWorkOrders,
  currentOrderStatus,
  DATE_RANGES,
  type DateRangeId,
  filterOrdersByBuilding,
  filterOrdersByRange,
  ownProduction,
  parsePlotId,
  rentalSeries,
  rentalTotals,
  rentByItem,
  topBuildings,
  topRenters,
  unpricedFees,
  playerWorkOrderHistoryHref,
} from "@/lib/shared/buildings/player-work-order-history";
import { formatPlotLabel } from "@/lib/shared/plotLabel";
import type { DeedComplete } from "@/types/deed";
import RefreshIcon from "@mui/icons-material/Refresh";
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Stack,
  Typography,
} from "@mui/material";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useMemo, useState } from "react";
import OwnProductionSection from "./OwnProductionSection";
import RentalCharts from "./RentalCharts";
import RentByItemTable from "./RentByItemTable";
import { buildingLabel } from "./format";
import TopEarnersTable from "./TopEarnersTable";
import WorkOrderFilters from "./WorkOrderFilters";
import WorkOrderKpiCards from "./WorkOrderKpiCards";
import WorkOrdersTable from "./WorkOrdersTable";

/** `?player=&plot_id=`: the work orders on a player's buildings, or on one. */
export default function PlayerWorkOrderHistoryPage() {
  const player = usePlayerUrlParam();
  const plotId = parsePlotId(useSearchParams().get("plot_id"));
  if (!player) {
    return (
      <Typography variant="h6" textAlign="center" sx={{ p: 4 }}>
        Please select a player to view work orders
      </Typography>
    );
  }
  return <Overview key={player} player={player} plotId={plotId} />;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section">
      <Typography variant="h5" sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

function Overview({
  player,
  plotId,
}: {
  player: string;
  plotId: number | null;
}) {
  const router = useRouter();
  const { setFilters } = useFilters();
  const [types, setTypes] = useState<string[]>([]);
  const [range, setRange] = useState<DateRangeId>("30d");
  const { data, loading, progress, error, refreshing, refresh } =
    usePlayerWorkOrderHistory(player, plotId);
  const {
    prices,
    loading: pricesLoading,
    error: pricesError,
  } = useTradeHubPrices();

  const setPlot = (next: number | null) => {
    if (next !== null) setTypes([]);
    router.replace(playerWorkOrderHistoryHref(player, next ?? undefined), {
      scroll: false,
    });
  };
  const changeTypes = (next: string[]) => {
    setTypes(next);
    if (plotId !== null) setPlot(null);
  };
  const openDeed = (deed: DeedComplete) =>
    setFilters({
      filter_regions: [deed.region_number!],
      filter_tracts: [deed.tract_number!],
      filter_plots: [deed.plot_number!],
    });

  const allOrders = useMemo(
    () =>
      data
        ? buildPlayerWorkOrders({
            player,
            histories: Object.values(data.histories).map(
              (history) => history?.orders ?? []
            ),
            plots: data.plots,
            prices,
            nowMs: data.readAt,
          })
        : [],
    [data, player, prices]
  );
  const pastTypes = useMemo(
    () => new Set(allOrders.flatMap((order) => order.buildingType ?? [])),
    [allOrders]
  );
  const deedByPlot = useMemo(
    () => new Map(data?.buildings.map((deed) => [deed.plot_id, deed])),
    [data]
  );
  const scoped = useMemo(
    () => filterOrdersByBuilding(allOrders, plotId, types),
    [allOrders, plotId, types]
  );
  const stats = useMemo(() => {
    const inRange = filterOrdersByRange(scoped, range, data?.readAt ?? 0);
    return {
      orders: inRange,
      current: currentOrderStatus(scoped),
      totals: rentalTotals(inRange),
      renters: topRenters(inRange),
      itemRent: rentByItem(inRange),
      topBuildings: topBuildings(inRange),
      series: rentalSeries(inRange),
      production: ownProduction(inRange),
      unpriced: unpricedFees(inRange),
    };
  }, [scoped, range, data?.readAt]);

  if (!data) {
    return error && !loading ? (
      <Alert
        severity="error"
        action={
          <Button color="inherit" onClick={refresh} disabled={refreshing}>
            Retry
          </Button>
        }
      >
        {error}
      </Alert>
    ) : (
      <Box>
        <Typography>
          {progress
            ? `Loading work orders: ${progress.done} of ${progress.total} plots`
            : "Loading buildings..."}
        </Typography>
        <LinearProgress
          variant={progress ? "determinate" : "indeterminate"}
          value={progress ? (progress.done / progress.total) * 100 : undefined}
          sx={{ mt: 1 }}
        />
      </Box>
    );
  }

  const buildings = data.buildings.filter(
    (deed) =>
      (plotId === null || deed.plot_id === plotId) &&
      (types.length === 0 ||
        types.includes(deed.buildingDetail!.building_type!))
  );
  const finished = buildings.filter(
    (deed) => !isBuildingUnderConstruction(deed)
  );
  const failed = data.failedPlotIds.filter(
    (id) => plotId === null || id === plotId
  );
  const fetchedAt = Object.entries(data.histories).flatMap(([id, history]) =>
    history && (plotId === null || Number(id) === plotId)
      ? [history.fetchedAt]
      : []
  );
  const priced = prices !== null;

  return (
    <Stack gap={4}>
      <Stack gap={2}>
        <Stack
          direction="row"
          gap={2}
          flexWrap="wrap"
          alignItems="center"
          justifyContent="space-between"
        >
          <Typography variant="h4">Work Order History</Typography>
          <Stack direction="row" gap={1.5} flexWrap="wrap" alignItems="center">
            {fetchedAt.length > 0 && (
              <Typography variant="body2" color="text.secondary">
                Last refreshed{" "}
                {new Date(Math.min(...fetchedAt)).toLocaleString(undefined, {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </Typography>
            )}
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={refresh}
              loading={refreshing}
              loadingPosition="start"
            >
              Refresh Work Orders
            </Button>
          </Stack>
        </Stack>
        <WorkOrderFilters
          buildings={data.buildings}
          pastTypes={pastTypes}
          types={types}
          onTypes={changeTypes}
          plotId={plotId}
          onPlot={setPlot}
          range={range}
          onRange={setRange}
        />
        <Typography variant="caption" color="text.secondary">
          Rent is paid in the item an order makes. DEC amounts value it at
          today&apos;s Trade Hub price, so they move with the market. Orders
          count on the day (UTC) they finished.
        </Typography>
        {error && <Alert severity="error">{error}</Alert>}
        {pricesError && (
          <Alert severity="error">
            {pricesError} DEC amounts are not shown.
          </Alert>
        )}
        {failed.length > 0 && (
          <Alert severity="warning">
            Could not read all work orders of {failed.length} plot
            {failed.length === 1 ? "" : "s"} (
            {failed
              .slice(0, 10)
              .map((id) => `#${id}`)
              .join(", ")}
            {failed.length > 10 ? ", ..." : ""}). Totals may be incomplete or
            older for these; use Refresh Work Orders to try again.
          </Alert>
        )}
        {plotId !== null && buildings.length === 0 && (
          <Alert severity="info">
            {player} has no building on plot #{plotId} now. Only past orders
            made while it was theirs are shown.
          </Alert>
        )}
        {priced && stats.unpriced.length > 0 && (
          <Alert severity="info">
            Not in the DEC totals, because these items have no DEC price:{" "}
            {stats.unpriced
              .map(
                ({ symbol, quantity }) =>
                  `${formatNumber(quantity)} ${resourceName(symbol)}`
              )
              .join(", ")}
            .
          </Alert>
        )}
      </Stack>

      {plotId === null && data.buildings.length === 0 ? (
        <Typography>{player} has no buildings.</Typography>
      ) : (
        <>
          <WorkOrderKpiCards
            buildings={buildings.length}
            underConstruction={buildings.length - finished.length}
            listed={
              finished.filter((deed) => data.plots[deed.plot_id]?.is_rentable)
                .length
            }
            unread={finished.filter((deed) => !data.plots[deed.plot_id]).length}
            current={stats.current}
            totals={stats.totals}
            rangeLabel={DATE_RANGES.find((r) => r.id === range)!.label}
            priced={priced}
          />
          <Section title="Rental history">
            {pricesLoading && !priced ? (
              <LinearProgress />
            ) : (
              <RentalCharts series={stats.series} priced={priced} />
            )}
          </Section>
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: 4,
              // Next to each other while both fit, else below each other.
              "& > *": { flex: "1 1 560px", minWidth: 0 },
            }}
          >
            <Section title="Top 10 renters">
              <TopEarnersTable
                nameLabel="Player"
                rows={stats.renters.map((row) => ({
                  ...row,
                  name: row.renter,
                }))}
                priced={priced}
              />
            </Section>
            <Section title="Rent breakdown by item">
              <RentByItemTable items={stats.itemRent} priced={priced} />
            </Section>
            <Section title="Top 10 buildings">
              <TopEarnersTable
                nameLabel="Building"
                rows={stats.topBuildings.map((row) => {
                  const deed = deedByPlot.get(row.plotId);
                  return {
                    ...row,
                    name: `${buildingLabel(row.buildingType, null)} · ${
                      deed ? formatPlotLabel(deed) : `#${row.plotId}`
                    }`,
                  };
                })}
                priced={priced}
              />
            </Section>
          </Box>
          <Section title="Own produced resources">
            <OwnProductionSection production={stats.production} />
          </Section>
          <Section title="Work orders">
            <WorkOrdersTable
              orders={stats.orders}
              deedByPlot={deedByPlot}
              onOpenDeed={openDeed}
            />
          </Section>
        </>
      )}
    </Stack>
  );
}
