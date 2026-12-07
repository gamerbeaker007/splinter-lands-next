import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { resourceChartColor } from "@/components/resource/resourceChartColor";
import { Box } from "@mui/material";
import { ScatterData } from "plotly.js";
import React from "react";
import { TradeHubPoolPoint } from "@/lib/shared/tradeHubHistoryPeriod";

interface Props {
  data: TradeHubPoolPoint[];
}

const TradeHubQuantityHistoryChart: React.FC<Props> = ({ data }) => {
  const grouped: Record<
    string,
    { x: string[]; resourceY: number[]; decY: number[] }
  > = {};

  data.forEach((entry) => {
    const symbol = entry.token_symbol;
    const date = entry.date;
    if (!grouped[symbol]) {
      grouped[symbol] = { x: [], resourceY: [], decY: [] };
    }
    grouped[symbol].x.push(date);
    grouped[symbol].resourceY.push(entry.resource_quantity);
    grouped[symbol].decY.push(entry.dec_quantity);
  });

  const traces: Partial<ScatterData>[] = Object.entries(grouped).flatMap(
    ([symbol, val]) => {
      const color = resourceChartColor(symbol);
      return [
        {
          x: val.x,
          y: val.resourceY,
          type: "scatter" as const,
          mode: "lines" as const,
          name: symbol,
          legendgroup: symbol,
          yaxis: "y1",
          line: { color },
        },
        {
          x: val.x,
          y: val.decY,
          type: "scatter" as const,
          mode: "lines" as const,
          name: `${symbol} DEC`,
          legendgroup: symbol,
          yaxis: "y2",
          line: { color, dash: "dash" as const },
          showlegend: true,
        },
      ];
    }
  );

  return (
    <Box sx={{ width: "100%", height: 500 }}>
      <FullscreenPlotWrapper
        data={traces}
        layout={{
          title: { text: "Pool quantities over time" },
          legend: { font: { size: 10 }, orientation: "v" },
          xaxis: { title: { text: "Date" }, showgrid: false },
          yaxis: { title: { text: "Resource quantity" } },
          yaxis2: {
            title: { text: "DEC quantity" },
            overlaying: "y",
            side: "right",
          },
        }}
      />
    </Box>
  );
};

export default TradeHubQuantityHistoryChart;
