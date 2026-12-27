"use client";

import {
  buildingDefinitions,
  buildingImageSrc,
} from "@/lib/shared/buildings/building-data";
import { Box, ToggleButton, ToggleButtonGroup } from "@mui/material";

interface Props {
  /** Selected building shorthands; empty means every building is shown. */
  value: string[];
  /** Plots per building shorthand; types the player has none of are hidden. */
  counts: Record<string, number>;
  onChange: (value: string[]) => void;
  /** Types offered even without a plot (they only occur in past data). */
  alwaysShow?: ReadonlySet<string>;
}

/** Multi-select building type filter: none or all pressed shows everything. */
export default function BuildingFilterToggle({
  value,
  counts,
  onChange,
  alwaysShow,
}: Props) {
  const options = buildingDefinitions.filter(
    (b) => (counts[b.shorthand] ?? 0) > 0 || alwaysShow?.has(b.shorthand)
  );
  return (
    <ToggleButtonGroup
      size="small"
      value={value}
      aria-label="Filter buildings"
      onChange={(_, next: string[]) => onChange(next)}
      sx={{ flexWrap: "wrap", gap: 0.5 }}
    >
      {options.map((building) => (
        <ToggleButton
          key={building.shorthand}
          value={building.shorthand}
          sx={{ gap: 0.75, textTransform: "none", px: 1, py: 0.25 }}
        >
          <Box
            component="img"
            src={buildingImageSrc(building.image)}
            alt=""
            aria-hidden="true"
            sx={{ width: 24, height: 24, objectFit: "contain" }}
          />
          {building.name} ({counts[building.shorthand] ?? 0})
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
