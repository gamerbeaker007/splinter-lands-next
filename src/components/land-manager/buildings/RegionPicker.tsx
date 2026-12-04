"use client";

import {
  matchRegionOptions,
  type RegionOption,
  regionOptionLabel,
} from "@/lib/shared/regions/regionOptions";
import { Autocomplete, TextField } from "@mui/material";

interface Props {
  regions: RegionOption[];
  value: RegionOption | null;
  onChange: (value: RegionOption | null) => void;
  label?: string;
  disabled?: boolean;
}

/**
 * One region out of all of them. Typing a bare number picks that region
 * number (`70` → region 70); other text matches the uid (`PR-PNW-4`) or name.
 */
export default function RegionPicker({
  regions,
  value,
  onChange,
  label = "Region",
  disabled,
}: Props) {
  return (
    <Autocomplete
      size="small"
      options={regions}
      value={value}
      disabled={disabled}
      onChange={(_, next) => onChange(next)}
      getOptionLabel={regionOptionLabel}
      isOptionEqualToValue={(a, b) => a.number === b.number}
      filterOptions={(options, state) =>
        matchRegionOptions(options, state.inputValue)
      }
      autoHighlight
      sx={{ minWidth: 240 }}
      renderInput={(params) => (
        <TextField {...params} label={label} placeholder="All regions" />
      )}
    />
  );
}
