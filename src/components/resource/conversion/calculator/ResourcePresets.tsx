"use client";

import BlueprintPicker, {
  type BlueprintPickerBuilding,
} from "@/components/buildings/BlueprintPicker";
import type { ResourcePreset } from "@/constants/conversion/presets";
import {
  buildingDefinitions,
  buildingImageSrc,
} from "@/lib/shared/buildings/building-data";
import { Clear } from "@mui/icons-material";
import { Box, IconButton, Tooltip } from "@mui/material";
import Typography from "@mui/material/Typography";

interface ResourcePresetsProps {
  presets: ResourcePreset[];
  /** Name of the applied preset, highlighted. */
  active: string | null;
  onSelect: (preset: ResourcePreset) => void;
  onClear: () => void;
}

const ICON_SIZE = 32;

/** Blueprint presets as picker options: by the building they construct. */
function blueprintBuildings(
  blueprints: ResourcePreset[]
): BlueprintPickerBuilding[] {
  return buildingDefinitions.flatMap((building) => {
    const levels = blueprints
      .filter((preset) => preset.blueprint?.building === building.id)
      .map((preset) => ({ level: preset.blueprint!.level }));
    return levels.length > 0
      ? [
          {
            key: building.id,
            name: building.name,
            image: building.image,
            levels,
          },
        ]
      : [];
  });
}

function PresetButton({
  preset,
  active,
  onSelect,
}: {
  preset: ResourcePreset;
  active: boolean;
  onSelect: (preset: ResourcePreset) => void;
}) {
  return (
    <Tooltip title={`${preset.name} (1 unit)`} placement="top">
      <IconButton
        onClick={() => onSelect(preset)}
        aria-label={preset.name}
        aria-pressed={active}
        sx={{
          borderRadius: 1,
          border: 2,
          borderColor: active ? "primary.main" : "transparent",
          bgcolor: active ? "action.selected" : undefined,
        }}
      >
        {preset.image ? (
          <Box
            component="img"
            src={buildingImageSrc(preset.image)}
            alt=""
            sx={{ width: ICON_SIZE, height: ICON_SIZE, objectFit: "contain" }}
          />
        ) : (
          <Typography variant="caption">{preset.name}</Typography>
        )}
      </IconButton>
    </Tooltip>
  );
}

/**
 * Presets grouped by the building that makes them, wrapping left to right.
 * Blueprints are picked by the building they construct and its level.
 */
export function ResourcePresets({
  presets,
  active,
  onSelect,
  onClear,
}: ResourcePresetsProps) {
  const activeBlueprint =
    presets.find((preset) => preset.name === active)?.blueprint ?? null;
  const groups = buildingDefinitions
    .map((building) => {
      const own = presets.filter((preset) => preset.building === building.id);
      return {
        building,
        items: own.filter((preset) => !preset.blueprint),
        blueprints: own.filter((preset) => preset.blueprint),
      };
    })
    .filter((group) => group.items.length + group.blueprints.length > 0);

  return (
    <Box>
      <Box display="flex" alignItems="center" gap={1} mb={1}>
        <Typography variant="subtitle1" fontWeight="bold">
          Presets
        </Typography>
        <Tooltip title="Clear" placement="top">
          <IconButton size="small" onClick={onClear} aria-label="Clear">
            <Clear sx={{ color: "error.main" }} />
          </IconButton>
        </Tooltip>
      </Box>
      <Box display="flex" flexWrap="wrap" gap={1.5} alignItems="stretch">
        {groups.map(({ building, items, blueprints }) => (
          <Box
            key={building.id}
            sx={{
              border: 1,
              borderColor: "divider",
              borderRadius: 2,
              px: 1,
              py: 0.75,
            }}
          >
            <Box display="flex" alignItems="center" gap={0.5} mb={0.5}>
              <Box
                component="img"
                src={buildingImageSrc(building.image)}
                alt=""
                sx={{ width: 20, height: 20, objectFit: "contain" }}
              />
              <Typography variant="caption" color="text.secondary">
                {building.name}
              </Typography>
            </Box>
            <Box display="flex" flexWrap="wrap" alignItems="center" gap={1}>
              <Box display="flex" flexWrap="wrap">
                {items.map((preset) => (
                  <PresetButton
                    key={preset.name}
                    preset={preset}
                    active={preset.name === active}
                    onSelect={onSelect}
                  />
                ))}
              </Box>
              {blueprints.length > 0 && (
                <BlueprintPicker
                  buildings={blueprintBuildings(blueprints)}
                  value={activeBlueprint}
                  onSelect={(choice) => {
                    const preset = blueprints.find(
                      (entry) =>
                        entry.blueprint?.building === choice.building &&
                        entry.blueprint.level === choice.level
                    );
                    if (preset) onSelect(preset);
                  }}
                />
              )}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
