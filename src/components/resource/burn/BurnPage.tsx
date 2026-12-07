"use client";

import { ChartPeriodToggle } from "@/components/ui/graph/ChartPeriodToggle";
import { useDailyBurnedBalances } from "@/hooks/useDailyBurnedBalances";
import { ChartPeriod, DEFAULT_CHART_PERIOD } from "@/lib/shared/chartPeriod";
import { Box, CircularProgress, Typography } from "@mui/material";
import BurnChart from "./BurnChart";
import BurnOverview from "./BurnOverview";
import { useState } from "react";

export default function BurnPage() {
  const [period, setPeriod] = useState<ChartPeriod>(DEFAULT_CHART_PERIOD);
  const { data, loading, error } = useDailyBurnedBalances(period);

  // Keep the page while another period loads; spin only on the first load.
  if (loading && !data) {
    return (
      <Box display="flex" justifyContent="center" p={4}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box mt={2}>
        <Typography variant="h6" color="error">
          Error loading burn data: {error.message}
        </Typography>
      </Box>
    );
  }

  if (!data || data.latest.length === 0) {
    return (
      <Box mt={2}>
        <Typography variant="h6" color="text.secondary">
          No burn data available
        </Typography>
      </Box>
    );
  }

  return (
    <Box mt={2} display={"flex"} flexDirection={"column"}>
      <BurnOverview latestData={data.latest} />
      <Box display="flex" justifyContent="flex-end" mt={2}>
        <ChartPeriodToggle value={period} onChange={setPeriod} />
      </Box>
      <BurnChart data={data.series} />
    </Box>
  );
}
