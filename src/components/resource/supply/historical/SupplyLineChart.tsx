import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { resourceChartColor } from "@/components/resource/resourceChartColor";
import {
  ResourceSupplyOverview,
  ResourceSupplyRow,
} from "@/types/resourceSupplyOverview";
import { Box } from "@mui/material";
import { ScatterData } from "plotly.js";
import React from "react";

export type SupplyLineField =
  | "total_supply"
  | "daily_production"
  | "implied_consume_7d"
  | "other_consume_7d";

const TITLES: Record<SupplyLineField, string> = {
  total_supply: "Total Supply (measured)",
  daily_production: "Daily Production (worksite estimate)",
  implied_consume_7d: "Total Consumption (7-day average)",
  other_consume_7d: "Other Consumption (7-day average)",
};

interface Props {
  data: ResourceSupplyOverview[];
  field: SupplyLineField;
  /** Log scale drops zero and negative points. */
  log?: boolean;
}

const SupplyLineChart: React.FC<Props> = ({ data, field, log = false }) => {
  const resourceMap: Record<string, { x: string[]; y: (number | null)[] }> = {};

  for (const entry of data) {
    for (const [resource, row] of Object.entries(entry.resource)) {
      const value = (row as ResourceSupplyRow)[field];
      const usable = value !== null && (!log || value > 0);
      if (!usable && !resourceMap[resource]) continue;
      resourceMap[resource] ??= { x: [], y: [] };
      resourceMap[resource].x.push(entry.date);
      resourceMap[resource].y.push(usable ? value : null);
    }
  }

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
          title: { text: TITLES[field] },
          legend: { font: { size: 10 }, orientation: "v" },
          xaxis: { title: { text: "Date" }, showgrid: false },
          yaxis: { title: { text: "Amount" }, type: log ? "log" : "linear" },
        }}
      />
    </Box>
  );
};

export default SupplyLineChart;
