"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import {
  ResourceChartFilter,
  useResourceChartSelection,
} from "@/components/resource/ResourceChartFilter";
import { ChartPeriodToggle } from "@/components/ui/graph/ChartPeriodToggle";
import { getTradeHubPriceSeries } from "@/lib/backend/actions/resources/trade-hub-actions";
import { ChartPeriod, DEFAULT_CHART_PERIOD } from "@/lib/shared/chartPeriod";
import { REGIONAL_RESOURCES } from "@/lib/shared/statics";
import { Box, Typography, useMediaQuery, useTheme } from "@mui/material";
import { useState } from "react";
import { ResourceFactorChart } from "./ResourceFactorChart";
import { ResourcePriceChart } from "./ResourcePriceChart";

export function ResourceFactorSection() {
  const theme = useTheme();
  const isSmallScreen = useMediaQuery(theme.breakpoints.down("md"));

  const [period, setPeriod] = useState<ChartPeriod>(DEFAULT_CHART_PERIOD);
  const { data: tradeHubMetrics } = useAsyncData(
    `trade-hub-prices:${period}`,
    () => getTradeHubPriceSeries(period),
    { errorMessage: "Failed to load trade hub data" }
  );
  const { symbols, selected, setSelection, filteredData } =
    useResourceChartSelection(tradeHubMetrics, REGIONAL_RESOURCES);

  return (
    <Box minHeight={500} mt={2} mb={4}>
      {/* Top section: Resource Factor */}
      <Box marginBottom={6}>
        <Typography variant="h5" gutterBottom>
          Resource Factor Graph
        </Typography>
        <Typography variant="body1">
          This chart compares market prices with the relative worksite mint
          rates in the official whitepaper.
        </Typography>
        <Typography variant="body2">
          <strong>Grain:</strong> 0.02
          <br />
          <strong>Wood:</strong> 0.005 — <em>1 Wood = 4 Grain</em>
          <br />
          <strong>Stone:</strong> 0.002 — <em>1 Stone = 10 Grain</em>
          <br />
          <strong>Magical resources:</strong> 0.001 —{" "}
          <em>1 resource = 20 Grain</em>
          <br />
          <strong>Essence and Trifoil:</strong> 0.0001 —{" "}
          <em>1 resource = 200 Grain</em>
          <br />
          <strong>Ore:</strong> 0.0005 total ore per PP per hour. Ore is a
          random mixture, so an individual ore production factor is unavailable.
        </Typography>
        <Box display="flex" justifyContent="flex-end" mt={2}>
          <ChartPeriodToggle value={period} onChange={setPeriod} />
        </Box>
        <Box marginTop={2}>
          {tradeHubMetrics ? (
            <ResourceFactorChart data={tradeHubMetrics} />
          ) : null}
        </Box>
      </Box>

      {tradeHubMetrics && symbols.length > 0 && (
        <>
          <Typography variant="h6">Resources for price graphs</Typography>
          <ResourceChartFilter
            symbols={symbols}
            selected={selected}
            onChange={setSelection}
            limitTags={4}
          />
        </>
      )}
      {tradeHubMetrics && selected.length === 0 && (
        <Typography color="text.secondary">
          Select resources to compare in the price graphs.
        </Typography>
      )}
      {/* Bottom section: Two side-by-side charts */}
      <Box
        display="flex"
        flexDirection={isSmallScreen ? "column" : "row"}
        gap={4}
      >
        <Box flex={1}>
          <Typography variant="h5" gutterBottom>
            Resource per 1000 DEC
          </Typography>
          <Typography variant="body2">
            Shows how many resources you can acquire by spending 1000 DEC (~$1
            USD).
          </Typography>
          {filteredData && selected.length > 0 ? (
            <ResourcePriceChart data={filteredData} mode="dec" logY={true} />
          ) : null}
        </Box>

        <Box flex={1}>
          <Typography variant="h5" gutterBottom>
            Cost per 1000 Resources
          </Typography>
          <Typography variant="body2">
            Shows the DEC cost to acquire 1000 units of each resource.
          </Typography>
          {filteredData && selected.length > 0 ? (
            <ResourcePriceChart
              data={filteredData}
              mode="resource"
              logY={true}
            />
          ) : null}
        </Box>
      </Box>
    </Box>
  );
}
