"use client";

import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { BURN_TOKENS } from "@/lib/shared/historySeries";
import { BurnCardsDataPoint } from "@/types/burn";
import { Box } from "@mui/material";

interface BurnChartProps {
  data: BurnCardsDataPoint[];
}

export default function BurnChart({ data }: BurnChartProps) {
  // Dates arrive as YYYY-MM-DD, sorted by the server.
  const uniqueDates = Array.from(new Set(data.map((d) => d.date))).sort();

  const traces: Partial<Plotly.Data>[] = BURN_TOKENS.map((token) => {
    // Balances are negative (tokens paid out); plot them as positive.
    const dataMap = new Map(
      data
        .filter((d) => d.token === token)
        .map((d) => [d.date, d.balance * -1 || 0])
    );

    // For each unique date, get the value or null if missing
    const yValues = uniqueDates.map((date) => dataMap.get(date) ?? null);

    return {
      x: uniqueDates,
      y: yValues,
      name: token,
      type: "scatter",
      mode: "lines+markers",
      connectgaps: false, // Don't connect gaps where data is missing
    };
  });

  const layout: Partial<Plotly.Layout> = {
    title: { text: "Daily Burned Cards For Tokens" },
    xaxis: {
      title: { text: "Date" },
    },
    yaxis: {
      title: { text: "Amount" },
    },
    hovermode: "x unified",
  };

  return (
    <Box mt={3} height={600}>
      <FullscreenPlotWrapper data={traces} layout={layout} />
    </Box>
  );
}
