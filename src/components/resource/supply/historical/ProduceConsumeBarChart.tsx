import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { resourceChartColor } from "@/components/resource/resourceChartColor";
import { ResourceSupplyOverview } from "@/types/resourceSupplyOverview";
import { Box } from "@mui/material";
import { Data } from "plotly.js";
import React from "react";

interface Props {
  data: ResourceSupplyOverview[];
  /** Period unit for the title: day, week, month or year. */
  unit?: string;
}

const ProduceConsumeBarChart: React.FC<Props> = ({ data, unit = "day" }) => {
  const resourceMap: Record<string, { x: string[]; y: number[] }> = {};

  data.forEach((entry) => {
    const date = entry.date;
    for (const [resource, values] of Object.entries(entry.resource)) {
      const value = values.net_change;
      if (value === null) continue;
      resourceMap[resource] ??= { x: [], y: [] };
      resourceMap[resource].x.push(date);
      resourceMap[resource].y.push(value);
    }
  });

  const traces: Partial<Data>[] = Object.entries(resourceMap).map(
    ([resource, val]) => ({
      x: val.x,
      y: val.y,
      type: "bar",
      name: resource,
      marker: { color: resourceChartColor(resource) },
      barmode: "group",
    })
  );

  return (
    <Box
      sx={{
        width: "100%",
        height: 500,
      }}
    >
      <FullscreenPlotWrapper
        data={traces}
        layout={{
          title: {
            text:
              unit === "day"
                ? "Net Daily Change (measured: today − yesterday)"
                : `Net Change per ${unit} (sum of daily changes)`,
          },
          legend: {
            font: {
              size: 10,
            },
            orientation: "v",
          },
          xaxis: {
            title: { text: "Date" },
            showgrid: false,
            // type: "category",
          },
          yaxis: {
            title: { text: "Change in supply" },
          },
        }}
      />
    </Box>
  );
};

export default ProduceConsumeBarChart;
