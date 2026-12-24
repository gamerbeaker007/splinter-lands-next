"use client";

import {
  affinities,
  type AffinityId,
} from "@/lib/shared/buildings/building-data";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { Box, ToggleButton, ToggleButtonGroup } from "@mui/material";

interface Props {
  /** Selected affinities; empty means every building is shown. */
  value: AffinityId[];
  /** Listed buildings per affinity; affinities without any are hidden. */
  counts: Partial<Record<AffinityId, number>>;
  onChange: (value: AffinityId[]) => void;
}

/** Multi-select affinity filter over the affinities in the listed buildings. */
export default function AffinityFilterToggle({
  value,
  counts,
  onChange,
}: Props) {
  // A selected affinity stays visible without buildings, so it can be undone.
  const options = affinities.filter(
    (a) => (counts[a.id] ?? 0) > 0 || value.includes(a.id)
  );
  if (options.length === 0) return null;
  return (
    <ToggleButtonGroup
      size="small"
      value={value}
      aria-label="Filter affinity"
      onChange={(_, next: AffinityId[]) => onChange(next)}
      sx={{ flexWrap: "wrap", gap: 0.5 }}
    >
      {options.map((affinity) => (
        <ToggleButton
          key={affinity.id}
          value={affinity.id}
          title={affinity.terrains}
          sx={{ gap: 0.5, textTransform: "none", px: 1, py: 0.25 }}
        >
          <Box
            component="img"
            src={resourceIconUrl(affinity.foodSymbol)}
            alt=""
            aria-hidden="true"
            sx={{ width: 20, height: 20, objectFit: "contain" }}
          />
          {affinity.name} ({counts[affinity.id] ?? 0})
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
