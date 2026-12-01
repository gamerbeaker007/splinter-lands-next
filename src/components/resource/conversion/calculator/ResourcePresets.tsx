"use client";

import type { ResourcePreset } from "@/constants/conversion/presets";
import {
  affinities,
  buildingImageSrc,
  type AffinityId,
} from "@/lib/shared/buildings/building-data";
import { Clear } from "@mui/icons-material";
import { Box, IconButton, MenuItem, TextField, Tooltip } from "@mui/material";
import Typography from "@mui/material/Typography";

interface ResourcePresetsProps {
  presets: ResourcePreset[];
  affinity: AffinityId;
  onAffinityChange: (affinity: AffinityId) => void;
  onSelect: (preset: ResourcePreset) => void;
  onClear: () => void;
}

export function ResourcePresets({
  presets,
  affinity,
  onAffinityChange,
  onSelect,
  onClear,
}: ResourcePresetsProps) {
  return (
    <Box
      display="flex"
      gap={1}
      justifyContent="center"
      alignItems="center"
      flexWrap="wrap"
      mt={2}
    >
      <Typography variant="h5" mr={1}>
        Presets:
      </Typography>
      <Tooltip
        title="Plot affinity of every building in the recipe (as on the Production Flow page). It decides the food, stone and magical resource used."
        placement="top"
      >
        <TextField
          select
          size="small"
          label="Plot affinity"
          value={affinity}
          onChange={(event) =>
            onAffinityChange(event.target.value as AffinityId)
          }
          sx={{ minWidth: 180 }}
        >
          {affinities.map((entry) => (
            <MenuItem key={entry.id} value={entry.id}>
              {entry.name} · {entry.terrains}
            </MenuItem>
          ))}
        </TextField>
      </Tooltip>
      {presets.map((preset) => (
        <Tooltip
          key={preset.name}
          title={`${preset.name} (1 unit)`}
          placement="top"
        >
          <IconButton onClick={() => onSelect(preset)}>
            {preset.image ? (
              <Box
                component="img"
                src={buildingImageSrc(preset.image)}
                alt={preset.name}
                sx={{ width: 32, height: 32, objectFit: "contain" }}
              />
            ) : (
              <Typography variant="caption">{preset.name}</Typography>
            )}
          </IconButton>
        </Tooltip>
      ))}
      <Tooltip title="Clear" placement="top">
        <IconButton onClick={onClear}>
          <Clear sx={{ color: "error.main", fontSize: 32 }} />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
