import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { resourceChartColor } from "@/components/resource/resourceChartColor";
import { Box } from "@mui/material";
import { ScatterData } from "plotly.js";
import React from "react";
import {
  TradeHubPoolPoint,
  TradeHubTotalPoint,
} from "@/lib/shared/tradeHubHistoryPeriod";

interface Props {
  /** Every pool; only the selected ones are drawn. */
  pools: TradeHubPoolPoint[];
  /** All-pool totals, independent of the selection. */
  totals: TradeHubTotalPoint[];
  selectedSymbols: string[];
}

const TradeHubVolumeChart: React.FC<Props> = ({
  pools,
  totals,
  selectedSymbols,
}) => {
  const selected = new Set(selectedSymbols);
  const resourceMap: Record<
    string,
    { x: string[]; resourceVolumeY: number[]; decVolumeY: number[] }
  > = {};

  for (const pool of pools) {
    if (!selected.has(pool.token_symbol)) continue;
    const entry = (resourceMap[pool.token_symbol] ??= {
      x: [],
      resourceVolumeY: [],
      decVolumeY: [],
    });
    entry.x.push(pool.date);
    entry.resourceVolumeY.push(pool.resource_volume);
    entry.decVolumeY.push(pool.dec_volume);
  }

  const traces: Partial<ScatterData>[] = [
    ...Object.entries(resourceMap).flatMap(([symbol, val]) => {
      const color = resourceChartColor(symbol);
      return [
        {
          x: val.x,
          y: val.resourceVolumeY,
          type: "scatter" as const,
          mode: "lines" as const,
          name: symbol,
          legendgroup: symbol,
          yaxis: "y1",
          line: { color },
        },
        {
          x: val.x,
          y: val.decVolumeY,
          type: "scatter" as const,
          mode: "lines" as const,
          name: `${symbol} DEC vol`,
          legendgroup: symbol,
          yaxis: "y2",
          line: { color, dash: "dash" as const },
          showlegend: true,
        },
      ];
    }),
    {
      x: totals.map((t) => t.date),
      y: totals.map((t) => t.dec_volume),
      type: "scatter" as const,
      mode: "lines" as const,
      name: "Total DEC volume (all pools)",
      yaxis: "y2",
      line: { color: "#9c27b0", width: 2 },
      showlegend: true,
    },
  ];

  return (
    <Box sx={{ width: "100%", height: 500 }}>
      <FullscreenPlotWrapper
        data={traces}
        layout={{
          title: { text: "24h Trade Volume" },
          legend: { font: { size: 10 }, orientation: "v" },
          xaxis: { title: { text: "Date" }, showgrid: false },
          yaxis: { title: { text: "Resource volume (24h)" } },
          yaxis2: {
            title: { text: "DEC volume (24h)" },
            overlaying: "y",
            side: "right",
          },
        }}
      />
    </Box>
  );
};

export default TradeHubVolumeChart;
