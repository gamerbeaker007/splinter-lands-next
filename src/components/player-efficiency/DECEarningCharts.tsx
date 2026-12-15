"use client";

import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { RESOURCE_COLOR_MAP } from "@/lib/shared/statics";
import { compareResources } from "@/lib/shared/worksiteResource";
import { PlayerProductionSummaryEnriched } from "@/types/PlayerProductionSummaryEnriched";
import { Box } from "@mui/material";

type Props = {
  data: PlayerProductionSummaryEnriched[];
  currentPlayer?: string;
};

export default function DECEarningCharts({ data, currentPlayer }: Props) {
  const sorted = [...data]
    .filter(
      (d) => typeof d.total_dec === "number" && Number.isFinite(d.total_dec)
    )
    .sort((a, b) => (b.total_dec ?? 0) - (a.total_dec ?? 0));

  const players = sorted.map((d) => d.player);

  const traces: Partial<Plotly.Data>[] = [];

  // The nightly worker stores DEC per individual ore (each ore mine split at
  // its base PP); the mixed ORE total has no DEC value (null), so it is
  // skipped. Only resources with a value get a legend entry.
  const resourceSet = new Set<string>();
  for (const row of sorted) {
    if (
      row.dec_resources &&
      typeof row.dec_resources === "object" &&
      !Array.isArray(row.dec_resources)
    ) {
      Object.entries(row.dec_resources).forEach(([resource, value]) => {
        if (typeof value === "number" && value !== 0) resourceSet.add(resource);
      });
    }
  }
  const resources = [...resourceSet].sort(compareResources);

  for (const res of resources) {
    const positive: number[] = [];
    const negative: number[] = [];

    for (const d of sorted) {
      const breakdown = d.dec_resources;
      const val =
        breakdown && typeof breakdown === "object" && !Array.isArray(breakdown)
          ? breakdown[res]
          : undefined;
      positive.push(typeof val === "number" && val > 0 ? val : 0);
      negative.push(typeof val === "number" && val < 0 ? val : 0);
    }

    traces.push({
      type: "bar",
      x: players,
      y: positive,
      name: res,
      legendgroup: res,
      marker: { color: RESOURCE_COLOR_MAP[res] },
      showlegend: true,
    });

    traces.push({
      type: "bar",
      x: players,
      y: negative,
      name: res,
      legendgroup: res,
      marker: { color: RESOURCE_COLOR_MAP[res] },
      showlegend: false,
    });
  }

  return (
    <Box display={"flex"} flexWrap={"wrap"} gap={2}>
      <Box
        sx={{
          width: "100%",
          height: 500,
        }}
      >
        <FullscreenPlotWrapper
          data={traces}
          layout={{
            barmode: "relative",
            title: {
              text: "Hourly Earning From Land Resources (converted to DEC)",
            },
            xaxis: {
              title: { text: "Player" },
              tickangle: -45,
              automargin: true,
              showgrid: false,
            },
            yaxis: {
              title: { text: "Hourly DEC" },
            },
            shapes: getCurrentPlayerShape(players, currentPlayer),
          }}
        />
      </Box>
      <Box
        sx={{
          width: "100%",
          height: 500,
        }}
      >
        <FullscreenPlotWrapper
          data={[
            {
              type: "bar",
              x: players,
              y: sorted.map((d) => d.total_dec ?? 0),
              name: "Total DEC",
              hoverinfo: "x+y",
            },
          ]}
          layout={{
            barmode: "relative",
            title: { text: "Total DEC earning)" },
            xaxis: {
              title: { text: "Player" },
              tickangle: -45,
              automargin: true,
              showgrid: false,
            },
            yaxis: {
              title: { text: "Hourly DEC" },
            },
            shapes: getCurrentPlayerShape(players, currentPlayer),
          }}
        />
      </Box>
    </Box>
  );
}

const getCurrentPlayerShape = (
  players: string[],
  currentPlayer?: string
): Partial<Plotly.Shape>[] => {
  if (!currentPlayer) return [];

  const index = players.indexOf(currentPlayer);
  if (index === -1) return [];

  return [
    {
      type: "line",
      x0: currentPlayer,
      x1: currentPlayer,
      yref: "paper",
      y0: 0,
      y1: 1,
      line: {
        color: "red",
        width: 2,
        dash: "dashdot",
      },
    },
  ];
};
