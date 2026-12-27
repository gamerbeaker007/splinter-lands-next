"use client";

import BuildingFilterToggle from "@/components/land/BuildingFilterToggle";
import {
  DATE_RANGES,
  type DateRangeId,
} from "@/lib/shared/buildings/player-work-order-history";
import { formatPlotLabel } from "@/lib/shared/plotLabel";
import type { DeedComplete } from "@/types/deed";
import {
  Autocomplete,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { buildingLabel } from "./format";

interface Props {
  buildings: DeedComplete[];
  /** Building types that only occur in past orders. */
  pastTypes: ReadonlySet<string>;
  types: string[];
  onTypes: (types: string[]) => void;
  plotId: number | null;
  onPlot: (plotId: number | null) => void;
  range: DateRangeId;
  onRange: (range: DateRangeId) => void;
}

export default function WorkOrderFilters({
  buildings,
  pastTypes,
  types,
  onTypes,
  plotId,
  onPlot,
  range,
  onRange,
}: Props) {
  const counts: Record<string, number> = {};
  for (const deed of buildings) {
    const type = deed.buildingDetail!.building_type!;
    counts[type] = (counts[type] ?? 0) + 1;
  }
  const options = buildings.map((deed) => ({
    id: deed.plot_id,
    label: `${formatPlotLabel(deed)} · ${buildingLabel(
      deed.buildingDetail!.building_type,
      deed.buildingDetail!.building_level
    )} (#${deed.plot_id})`,
  }));
  // Opened by link: a plot without a building of this player.
  if (plotId !== null && !options.some((option) => option.id === plotId)) {
    options.unshift({ id: plotId, label: `Plot #${plotId}` });
  }
  const showAll = plotId === null && types.length === 0;

  return (
    <Stack gap={1.5}>
      <Stack direction="row" gap={0.5} flexWrap="wrap">
        <ToggleButton
          size="small"
          value="all"
          selected={showAll}
          onChange={() => onTypes([])}
          sx={{ textTransform: "none", px: 1, py: 0.25 }}
        >
          All buildings ({buildings.length})
        </ToggleButton>
        <BuildingFilterToggle
          value={types}
          counts={counts}
          alwaysShow={pastTypes}
          onChange={onTypes}
        />
      </Stack>
      <Stack direction="row" gap={1.5} flexWrap="wrap" alignItems="center">
        <Autocomplete
          size="small"
          options={options}
          value={options.find((option) => option.id === plotId) ?? null}
          onChange={(_, option) => onPlot(option?.id ?? null)}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          getOptionKey={(option) => option.id}
          renderInput={(params) => (
            <TextField {...params} label="Plot" placeholder="All plots" />
          )}
          sx={{ width: { xs: "100%", sm: 340 } }}
        />
        <ToggleButtonGroup
          size="small"
          exclusive
          value={range}
          aria-label="Date range (UTC days)"
          onChange={(_, next: DateRangeId | null) => next && onRange(next)}
          sx={{ flexWrap: "wrap" }}
        >
          {DATE_RANGES.map(({ id, label }) => (
            <ToggleButton key={id} value={id} sx={{ textTransform: "none" }}>
              {label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>
    </Stack>
  );
}
