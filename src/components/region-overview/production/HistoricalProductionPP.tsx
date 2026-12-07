"use client";

import { useAsyncData } from "@/hooks/useAsyncData";
import { ChartPeriodToggle } from "@/components/ui/graph/ChartPeriodToggle";
import { getHarvestPPSeries } from "@/lib/backend/actions/resources/metrics-actions";
import { ChartPeriod, DEFAULT_CHART_PERIOD } from "@/lib/shared/chartPeriod";
import { Skeleton, Typography } from "@mui/material";
import Box from "@mui/material/Box";
import { useState } from "react";
import ResourcePPLineChart from "./ResourcePPLineChart";

export function HistoricalProductionPP() {
  const [period, setPeriod] = useState<ChartPeriod>(DEFAULT_CHART_PERIOD);
  const { data, loading } = useAsyncData(
    `harvest-pp:${period}`,
    () => getHarvestPPSeries(period),
    { errorMessage: "Failed to load resource metrics" }
  );

  return (
    <Box mt={4}>
      <Typography variant="h4" mb={2}>
        Historical Boosted PP
      </Typography>
      <Box display="flex" justifyContent="flex-end" mb={1}>
        <ChartPeriodToggle value={period} onChange={setPeriod} />
      </Box>

      {loading && !data ? (
        <Skeleton variant="rectangular" width="100%" height={300} />
      ) : (
        data && <ResourcePPLineChart data={data} />
      )}
    </Box>
  );
}
