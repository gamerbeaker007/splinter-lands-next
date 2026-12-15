"use client";
import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { resourceChartColor } from "@/components/resource/resourceChartColor";
import { Box } from "@mui/material";
import { Layout, ScatterData } from "plotly.js";
import React from "react";
import { WORKSITE_MINT_RATES } from "@/lib/shared/statics";
import { TradeHubPricePoint } from "@/lib/shared/tradeHubPricePeriod";

interface Props {
  data: TradeHubPricePoint[];
}

export const ResourceFactorChart: React.FC<Props> = ({ data }) => {
  const filteredData = data
    .filter(
      (d): d is TradeHubPricePoint & { factor: number } =>
        d.token_symbol !== "GRAIN" &&
        d.token_symbol !== "ORE" &&
        Object.hasOwn(WORKSITE_MINT_RATES, d.token_symbol) &&
        typeof d.factor === "number" &&
        Number.isFinite(d.factor)
    )
    .map((d) => ({
      ...d,
      factor: parseFloat(d.factor.toFixed(2)),
    }));

  const symbols = Object.keys(WORKSITE_MINT_RATES).filter(
    (symbol) =>
      symbol !== "GRAIN" &&
      symbol !== "ORE" &&
      filteredData.some((d) => d.token_symbol === symbol)
  );

  // DEC/USD is the same for every pool: one point per date.
  const decUsd = new Map(data.map((d) => [d.date, d.dec_usd_value * 1000]));

  const traces: Partial<ScatterData>[] = symbols.map((symbol) => {
    const symbolData = filteredData.filter((d) => d.token_symbol === symbol);
    return {
      x: symbolData.map((d) => d.date),
      y: symbolData.map((d) => d.factor),
      mode: "lines+markers",
      type: "scatter",
      name: symbol,
      line: { color: resourceChartColor(symbol) },
      marker: { size: 6 },
      hovertemplate: `<b>%{x}</b><br>${symbol} factor: %{y}<extra></extra>`,
    };
  });

  const layout: Partial<Layout> = {
    title: { text: "Grain factor" },
    xaxis: { title: { text: "Date" }, showgrid: false },
    yaxis: {
      type: "linear",
      title: { text: "Factor" },
    },
    // 🔁 Add secondary y-axis for dec_usd_value
    yaxis2: {
      title: { text: "DEC/USD (1000x)", font: { color: "purple" } },
      overlaying: "y",
      side: "right",
      showgrid: false,
      tickfont: { color: "purple" },
    },
    legend: { orientation: "h" },
  };

  return (
    <Box
      sx={{
        width: "100%",
        height: 600,
      }}
    >
      <FullscreenPlotWrapper
        data={[
          ...traces,
          {
            type: "scatter",
            x: [...decUsd.keys()],
            y: [...decUsd.values()],
            mode: "lines",
            name: "DEC/USD",
            line: { color: "purple", width: 1, dash: "dash" },
            yaxis: "y2",
            hovertemplate: `<b>%{x}</b><br>DEC/USD: %{y}<extra></extra>`,
          } as Partial<ScatterData>,
          {
            type: "scatter",
            x: [data[0]?.date, data.at(-1)?.date],
            y: [1, 1],
            mode: "lines",
            line: { dash: "dash", color: "gray" },
            name: "1.00 (Grain baseline)",
            hoverinfo: "skip",
          } as Partial<ScatterData>,
        ]}
        layout={layout}
      />
    </Box>
  );
};
