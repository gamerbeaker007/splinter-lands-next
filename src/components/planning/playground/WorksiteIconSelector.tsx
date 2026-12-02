"use client";

import {
  DeedType,
  isPlannerWorksite,
  isPlannerWorksiteAllowed,
  PlotStatus,
  worksiteIconMap,
  WorksiteType,
  plannerWorksiteTypeOptions,
} from "@/types/planner";
import {
  Box,
  capitalize,
  ListItemIcon,
  MenuItem,
  Select,
  SelectChangeEvent,
  Tooltip,
  Typography,
} from "@mui/material";
import Image from "next/image";
import { COLUMN_WIDTHS } from "./util/gridConstants";

export type Props = {
  value: WorksiteType;
  deedType: DeedType;
  plotStatus: PlotStatus;
  /** Element of a magical plot. */
  magicType?: string | null;
  onChange: (tier: WorksiteType) => void;
};

export function WorksiteIconSelector({
  value,
  onChange,
  deedType,
  plotStatus,
  magicType,
}: Props) {
  const isAllowed = (worksite: WorksiteType) =>
    isPlannerWorksiteAllowed(worksite, deedType, plotStatus, magicType);

  const handleChange = (e: SelectChangeEvent<WorksiteType>) => {
    const newValue = e.target.value as WorksiteType;
    // Only allow changing to valid options
    if (isAllowed(newValue)) {
      onChange(newValue);
    }
  };

  // Icon renderer
  const renderIcon = (worksite: WorksiteType, size = 24) => (
    <Box
      sx={{
        position: "relative",
        width: size,
        height: size,
      }}
    >
      <Image
        src={worksiteIconMap[worksite]}
        alt={`${worksite} icon`}
        fill
        sizes={`${size}px`}
        style={{
          objectFit: "contain",
          objectPosition: "center",
          display: "block",
        }}
      />
    </Box>
  );

  return (
    <Box width={COLUMN_WIDTHS.MEDIUM_MINUS} flexShrink={0}>
      <Select<WorksiteType>
        value={value}
        onChange={handleChange}
        disabled={plotStatus === "kingdom"}
        renderValue={(val) => {
          const v = (val as WorksiteType) ?? value;
          return (
            <Tooltip title={capitalize(v)}>
              <Box sx={{ display: "flex", alignItems: "center" }}>
                {renderIcon(v, 40)}
              </Box>
            </Tooltip>
          );
        }}
        size="small"
        sx={{
          ".MuiOutlinedInput-notchedOutline": { border: "none" },
          width: "100%",
        }}
      >
        {!isPlannerWorksite(value) && (
          <MenuItem value={value} disabled>
            {value} (no longer supported)
          </MenuItem>
        )}
        {plannerWorksiteTypeOptions.map((v) => {
          const allowed = isAllowed(v);

          return (
            <MenuItem key={v} value={v} disabled={!allowed}>
              <ListItemIcon sx={{ minWidth: 28 }}>
                {renderIcon(v, 32)}
              </ListItemIcon>
              <Typography variant="body2" sx={{ flexGrow: 1 }} ml={1}>
                {capitalize(v)}
              </Typography>
            </MenuItem>
          );
        })}
      </Select>
    </Box>
  );
}
