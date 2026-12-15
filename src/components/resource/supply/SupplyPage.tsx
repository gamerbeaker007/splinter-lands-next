"use client";

import { ResourceIconToggleGroup } from "@/components/resource/ResourceIconToggleGroup";
import { useAsyncData } from "@/hooks/useAsyncData";
import { ChartPeriodToggle } from "@/components/ui/graph/ChartPeriodToggle";
import {
  getRecentResourceSupply,
  getResourceSupplySeries,
} from "@/lib/backend/actions/resources/supply-actions";
import { ChartPeriod, DEFAULT_CHART_PERIOD } from "@/lib/shared/chartPeriod";
import { ResourceSupplyOverview } from "@/types/resourceSupplyOverview";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { useState } from "react";
import { DailyProduceConsumeOverview } from "./daily/DailyProductionConsumeOverview";
import { ProduceConsumeHistoricalOverview } from "./historical/ProduceConsumeHistoricalOverview";
import { SupplyConsumptionTable } from "./SupplyConsumptionTable";
import { SupplyMethodInfo } from "./SupplyMethodInfo";

export function SupplyPage() {
  const [period, setPeriod] = useState<ChartPeriod>(DEFAULT_CHART_PERIOD);
  const {
    data: historical,
    loading,
    error,
  } = useAsyncData("resource-supply-recent", () => getRecentResourceSupply(), {
    errorMessage: "Failed to load resource supply",
  });
  // Daily charts reuse the recent days; other periods load their own series.
  const { data: periodSeries, error: seriesError } = useAsyncData(
    period === "daily" ? null : `resource-supply-series:${period}`,
    () => getResourceSupplySeries(period),
    { errorMessage: "Failed to load resource supply history" }
  );
  const series = period === "daily" ? historical : periodSeries;
  const latest = historical?.at(-1);
  const [excluded, setExcluded] = useState<string[]>([]);
  const resources = Array.from(
    new Set([
      ...Object.keys(latest?.resource ?? {}),
      ...[...(historical ?? []), ...(series ?? [])].flatMap((entry) =>
        Object.keys(entry.resource)
      ),
    ])
  );
  const selected = resources.filter((resource) => !excluded.includes(resource));
  const selectedSet = new Set(selected);
  const filteredLatest = latest && filterResourceSupply(latest, selectedSet);
  const filteredHistory = historical?.map((entry) =>
    filterResourceSupply(entry, selectedSet)
  );
  const filteredSeries = series?.map((entry) =>
    filterResourceSupply(entry, selectedSet)
  );

  return (
    <Box mt={2} mb={4}>
      {resources.length > 0 && (
        <Stack alignItems="center" spacing={1} mb={3}>
          <Typography variant="h6">Resources</Typography>
          <Box display="flex" justifyContent="center" width="100%">
            <ResourceIconToggleGroup
              label="Supply resources"
              grouped
              options={resources.map((resource) => ({
                value: resource,
                resource,
                label: resource,
              }))}
              value={selected}
              onChange={(values) =>
                setExcluded(
                  resources.filter((resource) => !values.includes(resource))
                )
              }
            />
          </Box>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Typography variant="body2" color="text.secondary">
              {selected.length} of {resources.length} selected
            </Typography>
            <Button size="small" onClick={() => setExcluded([])}>
              Select all
            </Button>
            <Button size="small" onClick={() => setExcluded(resources)}>
              Clear
            </Button>
          </Stack>
        </Stack>
      )}
      <SupplyMethodInfo />
      {(error ?? seriesError) && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error ?? seriesError}
        </Alert>
      )}
      {resources.length === 0 && loading && (
        <Typography color="text.secondary">Loading resources...</Typography>
      )}
      {resources.length === 0 && !loading && !error && (
        <Typography color="text.secondary">
          No resource supply data available.
        </Typography>
      )}
      {resources.length > 0 && selected.length === 0 && (
        <Typography color="text.secondary">
          Select resources to view supply cards and charts.
        </Typography>
      )}
      {selected.length > 0 && (
        <>
          <DailyProduceConsumeOverview data={filteredLatest} />
          {filteredHistory && <SupplyConsumptionTable data={filteredHistory} />}
          <Box display="flex" justifyContent="flex-end" mt={4}>
            <ChartPeriodToggle value={period} onChange={setPeriod} />
          </Box>
          <ProduceConsumeHistoricalOverview
            data={filteredSeries}
            period={period}
          />
        </>
      )}
    </Box>
  );
}

export function filterResourceSupply(
  overview: ResourceSupplyOverview,
  selected: ReadonlySet<string>
): ResourceSupplyOverview {
  return {
    ...overview,
    resource: Object.fromEntries(
      Object.entries(overview.resource).filter(([resource]) =>
        selected.has(resource)
      )
    ),
  };
}
