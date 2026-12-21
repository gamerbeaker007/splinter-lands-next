"use client";

import SummaryTile from "@/components/region-overview/summary/SummaryTile";
import {
  buildingDefinitions,
  buildingImageSrc,
} from "@/lib/shared/buildings/building-data";
import { land_under_construction_icon_url } from "@/lib/shared/statics_icon_urls";
import { Box, Paper, Typography } from "@mui/material";

export default function BuildingTypeTile({
  data,
}: {
  data: Record<string, number>;
}) {
  const buildings = Object.entries(data).sort(([a], [b]) => a.localeCompare(b));

  return (
    <Paper elevation={3} sx={{ p: 2, borderRadius: 3 }}>
      <Typography variant="h6" fontWeight="bold" gutterBottom>
        Building Types:
      </Typography>
      {buildings.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No buildings
        </Typography>
      ) : (
        <Box display="flex" flexWrap="wrap" gap={1}>
          {buildings.map(([type, count]) => {
            const definition = buildingDefinitions.find(
              (building) => building.shorthand === type
            );
            return (
              <SummaryTile
                key={type}
                type={definition?.name ?? type}
                imageUrl={
                  definition
                    ? buildingImageSrc(definition.image)
                    : land_under_construction_icon_url
                }
                count={count}
              />
            );
          })}
        </Box>
      )}
    </Paper>
  );
}
