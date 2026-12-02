import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { ResourceHubMetrics } from "@/generated/prisma/client";
import { resourceChartColor } from "@/components/resource/resourceChartColor";
import { TRADE_HUB_BURN_PCT } from "@/lib/shared/statics";
import { Box } from "@mui/material";
import { ScatterData } from "plotly.js";
import React from "react";

interface Props {
  data: ResourceHubMetrics[];
}

const TradeHubLineChart: React.FC<Props> = ({ data }) => {
  const resourceMap: Record<string, { x: string[]; y: number[] }> = {};

  data.forEach((entry) => {
    const date = new Date(entry.date).toISOString().split("T")[0];
    const resource = entry.token_symbol;
    // Stored per day by the worker at the burn rate of that day.
    const burned = entry.burned_dec ?? 0;

    if (!resourceMap[resource]) {
      resourceMap[resource] = { x: [], y: [] };
    }
    resourceMap[resource].x.push(date);
    resourceMap[resource].y.push(burned);
  });

  const traces: Partial<ScatterData>[] = Object.entries(resourceMap).map(
    ([resource, val]) => ({
      x: val.x,
      y: val.y,
      type: "scatter",
      mode: "lines+markers",
      name: resource,
      line: { color: resourceChartColor(resource) },
    })
  );

  return (
    <Box sx={{ width: "100%", height: 500 }}>
      <FullscreenPlotWrapper
        data={traces}
        layout={{
          title: {
            text: `24h DEC Burned (${TRADE_HUB_BURN_PCT}% of swap value)`,
          },
          legend: { font: { size: 10 }, orientation: "v" },
          xaxis: { title: { text: "Date" }, showgrid: false },
          yaxis: { title: { text: "DEC burned" }, type: "linear" },
        }}
      />
    </Box>
  );
};

export default TradeHubLineChart;
