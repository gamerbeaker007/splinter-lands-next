"use client";

import { useSyncedState } from "@/hooks/useSyncedState";
import { buildingImageSrc } from "@/lib/shared/buildings/building-data";
import { blueprintIconUrl } from "@/lib/shared/resourceIcons";
import { Box, MenuItem, Stack, TextField } from "@mui/material";
import BuildingImageLabel from "./BuildingImageLabel";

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
 * (dropdown). Choosing a building only shows its levels. `value` is the
 * selected blueprint, if any.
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
        <TextField
          select
          size="small"
          label="Level"
          value={selectedLevel ?? ""}
          disabled={disabled || !building}
          onChange={(event) => {
            if (building) {
              onSelect({
                building: building.key,
                level: Number(event.target.value),
              });
            }
          }}
          sx={{ minWidth: 160 }}
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              renderValue: () =>
                selectedLevel === null ? (
                  "Choose level"
                ) : (
                  <BuildingImageLabel
                    image={blueprintIconUrl(selectedLevel)}
                    label={`Level ${selectedLevel}`}
                    size={28}
                  />
                ),
            },
          }}
        >
          {(building?.levels ?? []).map(({ level, disabledReason }) => (
            <MenuItem
              key={level}
              value={level}
              disabled={Boolean(disabledReason)}
            >
              <BuildingImageLabel
                image={blueprintIconUrl(level)}
                label={`Level ${level}`}
                size={28}
              />
            </MenuItem>
          ))}
        </TextField>
      </Stack>
    </Stack>
  );
}
