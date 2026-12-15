"use client";

import {
  CHART_PERIODS,
  ChartPeriod,
  PERIOD_CAPS,
  PERIOD_LABELS,
  PERIOD_UNITS,
} from "@/lib/shared/chartPeriod";
import { ToggleButton, ToggleButtonGroup, Tooltip } from "@mui/material";

export function ChartPeriodToggle({
  value,
  onChange,
}: {
  value: ChartPeriod;
  onChange: (period: ChartPeriod) => void;
}) {
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={value}
      onChange={(_, next: ChartPeriod | null) => next && onChange(next)}
      aria-label="Chart period"
    >
      {CHART_PERIODS.map((period) => (
        <Tooltip
          key={period}
          describeChild
          title={`Last ${PERIOD_CAPS[period]} ${PERIOD_UNITS[period]}s`}
        >
          <ToggleButton value={period}>{PERIOD_LABELS[period]}</ToggleButton>
        </Tooltip>
      ))}
    </ToggleButtonGroup>
  );
}
