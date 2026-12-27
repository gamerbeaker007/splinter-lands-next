"use client";

import { FullscreenPlotWrapper } from "@/components/ui/graph/FullscreenPlotWrapper";
import { useAppTheme } from "@/lib/frontend/context/ThemeSetup";
import type { RentalSeries } from "@/lib/shared/buildings/player-work-order-history";
import type { ResourceGroupId } from "@/lib/shared/resourceGroups";
import {
  Alert,
  Box,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import type { Data, Layout } from "plotly.js";
import { useState } from "react";

const METRICS = {
  dec: { label: "DEC", axis: "Rental fees (DEC)", hover: "%{y:,.2f} DEC" },
  resources: {
    label: "Resources",
    axis: "Quantity produced",
    hover: "%{y:,.3~f} produced",
  },
  orders: { label: "Orders", axis: "Work orders", hover: "%{y:,d} orders" },
} as const;
type Metric = keyof typeof METRICS;

/** A category keeps its color whatever is filtered: [light, dark theme]. */
const GROUP_COLORS: Record<ResourceGroupId, [string, string]> = {
  base: ["#257de0", "#338ced"],
  magical: ["#f47230", "#e76624"],
  food: ["#00b894", "#00a888"],
  stone: ["#f2a600", "#d28e05"],
  refined: ["#ee7fac", "#e24d8b"],
  other: ["#008a17", "#0aac23"],
};

const DAY_MS = 86_400_000;

function layoutOf(
  title: string,
  axis: string,
  series: RentalSeries
): Partial<Layout> {
  return {
    title: { text: title },
    margin: { t: 50, l: 70, r: 20, b: 60 },
    xaxis: {
      type: "date",
      tickformat: "%b %-d",
      hoverformat: series.unit === "week" ? "Week of %b %-d, %Y" : "%b %-d, %Y",
      showgrid: false,
      // Few buckets: no ticks between the days.
      ...(series.unit === "day" && series.dates.length <= 10
        ? { dtick: DAY_MS, tick0: series.dates[0] }
        : {}),
    },
    yaxis: { title: { text: axis }, rangemode: "tozero" },
  };
}

export default function RentalCharts({
  series,
  priced,
}: {
  series: RentalSeries;
  priced: boolean;
}) {
  const { theme } = useAppTheme();
  const [metric, setMetric] = useState<Metric>("dec");
  const shade = theme === "light" ? 0 : 1;
  const accent = GROUP_COLORS.base[shade];
  const { label, axis, hover } = METRICS[metric];
  const per = `per ${series.unit}`;
  // One bar would fill the whole axis without a width.
  const width =
    series.dates.length === 1
      ? { width: DAY_MS * 0.3 * (series.unit === "week" ? 7 : 1) }
      : {};

  if (series.dates.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No finished rental orders in this selection.
      </Typography>
    );
  }

  const activity: Partial<Data>[] = series.groups.map((group) => ({
    type: "bar",
    name: group.label,
    x: series.dates,
    y: group[metric],
    marker: { color: GROUP_COLORS[group.id][shade] },
    hovertemplate: `${group.label}: ${hover}<extra></extra>`,
    ...width,
  }));

  return (
    <Stack gap={2}>
      {priced ? (
        <Box
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "1fr 1fr" },
          }}
        >
          <Box sx={{ height: 380, minWidth: 0 }}>
            <FullscreenPlotWrapper
              data={[
                {
                  type: "bar",
                  x: series.dates,
                  y: series.earnedDec,
                  marker: { color: accent },
                  hovertemplate: "%{x}<br>%{y:,.2f} DEC<extra></extra>",
                  ...width,
                },
              ]}
              layout={layoutOf(
                `Rental fees earned ${per}`,
                "DEC (current prices)",
                series
              )}
            />
          </Box>
          <Box sx={{ height: 380, minWidth: 0 }}>
            <FullscreenPlotWrapper
              data={[
                {
                  type: "scatter",
                  mode: "lines+markers",
                  x: series.dates,
                  y: series.cumulativeDec,
                  line: { color: accent, width: 2 },
                  marker: { size: 6 },
                  hovertemplate: "%{x}<br>%{y:,.2f} DEC<extra></extra>",
                },
              ]}
              layout={layoutOf(
                "Cumulative fees earned",
                "DEC (current prices)",
                series
              )}
            />
          </Box>
        </Box>
      ) : (
        <Alert severity="info">
          DEC charts need the Trade Hub prices, which are not available.
        </Alert>
      )}
      <Stack direction="row" gap={1.5} alignItems="center" flexWrap="wrap">
        <Typography variant="subtitle1">Rental activity by category</Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={metric}
          aria-label="Rental activity metric"
          onChange={(_, next: Metric | null) => next && setMetric(next)}
        >
          {(Object.keys(METRICS) as Metric[]).map((key) => (
            <ToggleButton key={key} value={key} sx={{ textTransform: "none" }}>
              {METRICS[key].label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>
      {(priced || metric !== "dec") && (
        <Box sx={{ height: 440, minWidth: 0 }}>
          <FullscreenPlotWrapper
            data={activity}
            layout={{
              ...layoutOf(`${label} ${per}`, axis, series),
              barmode: "stack",
              hovermode: "x unified",
              // The unified label is white by default, also under light text.
              hoverlabel:
                theme === "light"
                  ? { bgcolor: "#ffffff", font: { color: "#1a1a1a" } }
                  : { bgcolor: "#1e293b", font: { color: "#ffffff" } },
              showlegend: true,
              legend: { orientation: "h", y: -0.2 },
            }}
          />
        </Box>
      )}
    </Stack>
  );
}
