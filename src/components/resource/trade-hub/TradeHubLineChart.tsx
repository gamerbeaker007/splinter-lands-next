import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { resourceChartColor } from "@/components/resource/resourceChartColor";
import { TRADE_HUB_BURN_PCT } from "@/lib/shared/statics";
import { Box } from "@mui/material";
import { ScatterData } from "plotly.js";
import React from "react";
import { TradeHubPoolPoint } from "@/lib/shared/tradeHubHistoryPeriod";

interface Props {
  data: TradeHubPoolPoint[];
  /** Period unit: day, week, month or year. */
  unit?: string;
}

const TradeHubLineChart: React.FC<Props> = ({ data, unit = "day" }) => {
  const resourceMap: Record<string, { x: string[]; y: number[] }> = {};

  data.forEach((entry) => {
    const date = entry.date;
    const resource = entry.token_symbol;
    // Stored per day by the worker at the burn rate of that day; summed per
    // period by the server.
    const burned = entry.burned;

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
            text:
              unit === "day"
                ? `24h DEC Burned (${TRADE_HUB_BURN_PCT}% of swap value)`
                : `DEC Burned per ${unit} (${TRADE_HUB_BURN_PCT}% of swap value)`,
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
