import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { TradeHubTotalPoint } from "@/lib/shared/tradeHubHistoryPeriod";
import { Box } from "@mui/material";
import { Data } from "plotly.js";
import React from "react";

interface Props {
  data: TradeHubTotalPoint[];
  /** Period unit: day, week, month or year. */
  unit?: string;
}

const TradeHubCumulativeBurnChart: React.FC<Props> = ({
  data,
  unit = "day",
}) => {
  const x = data.map((d) => d.date);
  const daily = unit === "day";

  const traces: Partial<Data>[] = [
    {
      x,
      y: data.map((d) => d.burned),
      type: "bar",
      name: daily ? "Daily DEC Burned" : `DEC Burned per ${unit}`,
      marker: { color: "purple" },
    },
    {
      x,
      y: data.map((d) => d.cumulative),
      type: "scatter",
      name: "Cumulative Burn",
      yaxis: "y2",
      mode: "lines",
      line: { dash: "dot", color: "lightgray" },
    },
    // 20-day averages only make sense next to daily bars.
    ...(daily
      ? ([
          {
            x,
            y: data.map((d) => d.sma20),
            type: "scatter",
            name: "SMA (20days)",
            mode: "lines",
            line: { color: "blue" },
          },
          {
            x,
            y: data.map((d) => d.ema20),
            type: "scatter",
            name: "EMA (20days)",
            mode: "lines",
            line: { color: "red" },
          },
        ] satisfies Partial<Data>[])
      : []),
  ];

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
            text: daily
              ? "Daily DEC Burn and Cumulative DEC Burn"
              : `DEC Burn per ${unit} and Cumulative DEC Burn`,
          },
          legend: {
            font: { size: 10 },
            orientation: "v",
          },
          xaxis: {
            title: { text: "Date" },
            showgrid: false,
          },
          yaxis: {
            title: { text: "Burned DEC" },
          },
          yaxis2: {
            title: { text: "Cumulative Burned DEC" },
            overlaying: "y",
            side: "right",
            showgrid: false,
            zeroline: false,
          },
        }}
      />
    </Box>
  );
};

export default TradeHubCumulativeBurnChart;
