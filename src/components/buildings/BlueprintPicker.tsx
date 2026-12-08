"use client";

import { useSyncedState } from "@/hooks/useSyncedState";
import { buildingImageSrc } from "@/lib/shared/buildings/building-data";
import {
  Box,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";

export interface BlueprintPickerBuilding {
  /** Identifies the building in `value` / `onSelect` (app id or shorthand). */
  key: string;
  name: string;
  /** Building image file (`buildingImageSrc`). */
  image: string;
  /** Levels with a blueprint; `disabledReason` greys the level out. */
  levels: { level: number; disabledReason?: string | null }[];
}

export interface BlueprintPickerValue {
  building: string;
  level: number;
}

const ICON_SIZE = 24;

function BuildingIcon({ image }: { image: string }) {
  return (
    <Box
      component="img"
      src={buildingImageSrc(image)}
      alt=""
      aria-hidden="true"
      sx={{ width: ICON_SIZE, height: ICON_SIZE, objectFit: "contain" }}
    />
  );
}

/**
 * Pick a blueprint by the building it constructs (dropdown) and the level
 * (toggle buttons). Choosing a building only shows its levels; clicking a
 * level selects the blueprint. `value` is the selected blueprint, if any.
 */
export default function BlueprintPicker({
  buildings,
  value,
  onSelect,
  disabled = false,
  label = "Blueprint for",
}: {
  buildings: BlueprintPickerBuilding[];
  value: BlueprintPickerValue | null;
  onSelect: (selected: BlueprintPickerValue) => void;
  disabled?: boolean;
  label?: string;
}) {
  // The dropdown follows the selected blueprint, but can be moved on its own.
  const [buildingKey, setBuildingKey] = useSyncedState(
    value?.building ?? buildings[0]?.key ?? ""
  );
  const building = buildings.find((entry) => entry.key === buildingKey);
  const selectedLevel =
    value && value.building === buildingKey ? value.level : null;
  // Disabled buttons show no tooltip, so the reasons are listed below.
  const locked = (building?.levels ?? []).filter(
    (entry) => entry.disabledReason
  );

  return (
    <Stack spacing={0.5}>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
        <TextField
          select
          size="small"
          label={label}
          value={building ? buildingKey : ""}
          disabled={disabled}
          onChange={(event) => setBuildingKey(event.target.value)}
          sx={{ minWidth: 200 }}
          slotProps={{
            select: {
              renderValue: () =>
                building && (
                  <Stack direction="row" spacing={1} alignItems="center">
                    <BuildingIcon image={building.image} />
                    <span>{building.name}</span>
                  </Stack>
                ),
            },
          }}
        >
          {buildings.map((entry) => (
            <MenuItem key={entry.key} value={entry.key} sx={{ gap: 1 }}>
              <BuildingIcon image={entry.image} />
              {entry.name}
            </MenuItem>
          ))}
        </TextField>
        <ToggleButtonGroup
          exclusive
          size="small"
          aria-label={`${building?.name ?? "Blueprint"} level`}
          value={selectedLevel}
          disabled={disabled || !building}
          onChange={(_, level: number | null) => {
            if (building && level !== null) {
              onSelect({ building: building.key, level });
            }
          }}
        >
          {(building?.levels ?? []).map(({ level, disabledReason }) => (
            <ToggleButton
              key={level}
              value={level}
              disabled={Boolean(disabledReason)}
              aria-label={`Level ${level}`}
              sx={{ minWidth: 40 }}
            >
              L{level}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>
      {locked.length > 0 && (
        <Typography variant="caption" color="text.secondary">
          {locked
            .map((entry) => `L${entry.level}: ${entry.disabledReason}`)
            .join(" · ")}
        </Typography>
      )}
    </Stack>
  );
}
