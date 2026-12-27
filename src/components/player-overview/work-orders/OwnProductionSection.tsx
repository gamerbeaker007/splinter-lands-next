"use client";

import { resourceChartColor } from "@/components/resource/resourceChartColor";
import {
  ResourceLabel,
  resourceName,
} from "@/components/resource/ResourceLabel";
import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { formatNumber } from "@/lib/formatters";
import type { OwnProduction } from "@/lib/shared/buildings/player-work-order-history";
import { Box, Stack, Typography } from "@mui/material";

export default function OwnProductionSection({
  production,
}: {
  production: OwnProduction[];
}) {
  if (production.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No finished own work orders in this selection.
      </Typography>
    );
  }
  return (
    <Stack gap={2}>
      <Box sx={{ height: 380, minWidth: 0 }}>
        <FullscreenPlotWrapper
          data={[
            {
              type: "bar",
              x: production.map((row) => resourceName(row.symbol)),
              y: production.map((row) => row.quantity),
              customdata: production.map((row) => row.orders),
              marker: {
                color: production.map((row) => resourceChartColor(row.symbol)),
              },
              hovertemplate:
                "%{x}<br>%{y:,.3~f} produced<br>%{customdata} orders<extra></extra>",
            },
          ]}
          layout={{
            title: { text: "Own production per resource" },
            margin: { t: 50, l: 70, r: 20, b: 60 },
            // Up to three narrow bars instead of page-wide ones.
            bargap: production.length <= 3 ? 0.7 : 0.3,
            xaxis: { type: "category", showgrid: false, automargin: true },
            yaxis: { title: { text: "Quantity produced" } },
          }}
        />
      </Box>
      <Stack direction="row" flexWrap="wrap" columnGap={4} rowGap={1}>
        {production.map((row) => (
          <Stack key={row.symbol} direction="row" gap={1} alignItems="center">
            <ResourceLabel symbol={row.symbol} />
            <Typography variant="body2" fontWeight={600}>
              {formatNumber(row.quantity)}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}
