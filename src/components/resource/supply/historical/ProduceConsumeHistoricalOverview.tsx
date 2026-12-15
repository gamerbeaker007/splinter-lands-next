"use client";

import { ChartPeriod, PERIOD_UNITS } from "@/lib/shared/chartPeriod";
import { ResourceSupplyOverview } from "@/types/resourceSupplyOverview";
import { Box, Typography, useMediaQuery, useTheme } from "@mui/material";
import ProduceConsumeBarChart from "./ProduceConsumeBarChart";
import SupplyLineChart from "./SupplyLineChart";

export function ProduceConsumeHistoricalOverview({
  data: historicalResourcesSupply,
  period,
}: {
  data: ResourceSupplyOverview[] | undefined;
  period: ChartPeriod;
}) {
  const unit = PERIOD_UNITS[period];
  const theme = useTheme();
  const isSmallScreen = useMediaQuery(theme.breakpoints.down("md"));

  if (
    historicalResourcesSupply &&
    !historicalResourcesSupply.some(
      (entry) => Object.keys(entry.resource).length > 0
    )
  ) {
    return (
      <Typography color="text.secondary" mt={2}>
        No historical data for the selected resources.
      </Typography>
    );
  }

  return (
    <>
      {historicalResourcesSupply && (
        <>
          <Box minHeight={700} mt={2}>
            {/* Top section: Resource Factor */}
            <Box marginBottom={3}>
              <Typography variant="h5" gutterBottom>
                Total Supply (regions + trade hub)
              </Typography>
              {period !== "daily" && (
                <Typography variant="body2" color="text.secondary" mb={1}>
                  Supply at the end of each {unit}; production and consumption
                  are the mean per day over the {unit}.
                </Typography>
              )}

              <SupplyLineChart
                data={historicalResourcesSupply}
                field="total_supply"
                log
              />
            </Box>

            {/* Bottom section: Two side-by-side charts */}
            <Typography variant="h5" gutterBottom>
              Production vs Consumption
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={1}>
              Production is the worksite estimate. Total consumption is derived
              from the supply balance (yesterday + production − today) and
              includes buildings and worker orders; only worksite resources and
              ORE as a whole have it.
            </Typography>
            <Box
              display="flex"
              flexDirection={isSmallScreen ? "column" : "row"}
              gap={1}
            >
              <Box flex={1}>
                <SupplyLineChart
                  data={historicalResourcesSupply}
                  field="implied_consume_7d"
                />
              </Box>
              <Box flex={1}>
                <SupplyLineChart
                  data={historicalResourcesSupply}
                  field="daily_production"
                  log
                />
              </Box>
            </Box>
          </Box>

          <Box minHeight={700} mt={2}>
            {/* Top section: Resource Factor */}
            <Box marginBottom={3}>
              <Typography variant="h5" gutterBottom>
                Net Change per {unit}
              </Typography>
              <Typography variant="body2" color="text.secondary" mb={1}>
                Measured change in total supply between two daily snapshots
                {period !== "daily" && `, summed over the ${unit}`}.
              </Typography>

              <ProduceConsumeBarChart
                data={historicalResourcesSupply}
                unit={unit}
              />
            </Box>
          </Box>
        </>
      )}
    </>
  );
}
