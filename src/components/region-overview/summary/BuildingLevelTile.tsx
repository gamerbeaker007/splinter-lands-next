"use client";

import { formatInt } from "@/lib/formatters";
import {
  buildingDefinitions,
  buildingImageSrc,
} from "@/lib/shared/buildings/building-data";
import { land_under_construction_icon_url } from "@/lib/shared/statics_icon_urls";
import { Box, Paper, Stack, Typography } from "@mui/material";

const LEVELS = [1, 2, 3, 4, 5];

/** Every building type with its plots per level, types without plots included. */
export default function BuildingLevelTile({
  data,
}: {
  /** Building shorthand → level → plots; level 0 = SPL sent no level. */
  data: Record<string, Record<number, number>>;
}) {
  const known = new Set<string>(buildingDefinitions.map((b) => b.shorthand));
  const buildings = [
    ...buildingDefinitions.map((b) => ({
      type: b.shorthand as string,
      name: b.name as string,
      image: buildingImageSrc(b.image),
    })),
    ...Object.keys(data)
      .filter((type) => !known.has(type))
      .sort()
      .map((type) => ({
        type,
        name: type,
        image: land_under_construction_icon_url,
      })),
  ];

  return (
    <Paper elevation={3} sx={{ p: 2, borderRadius: 3 }}>
      <Typography variant="h6" fontWeight="bold" gutterBottom>
        Building Types:
      </Typography>
      <Box display="flex" flexWrap="wrap" gap={1}>
        {buildings.map(({ type, name, image }) => {
          const counts = data[type] ?? {};
          const lines = LEVELS.map((level) => ({
            label: `L${level}`,
            count: counts[level] ?? 0,
          }));
          // Keep the plots that fit no line above visible.
          const rest = Object.entries(counts)
            .filter(([level]) => !LEVELS.includes(Number(level)))
            .reduce((sum, [, count]) => sum + count, 0);
          if (rest > 0) lines.push({ label: "No level", count: rest });
          return (
            <Paper key={type} elevation={2} sx={{ p: 1, borderRadius: 2 }}>
              <Stack direction="row" gap={1.5} alignItems="center">
                <Stack alignItems="center" sx={{ width: 80 }}>
                  <Box
                    component="img"
                    src={image}
                    alt=""
                    aria-hidden="true"
                    sx={{ width: 48, height: 48, objectFit: "contain" }}
                  />
                  <Typography
                    variant="body2"
                    fontWeight="bold"
                    fontSize={12}
                    align="center"
                  >
                    {name}
                  </Typography>
                </Stack>
                <Box>
                  {lines.map(({ label, count }) => (
                    <Typography
                      key={label}
                      variant="body2"
                      fontSize={12}
                      color={count > 0 ? "text.primary" : "text.secondary"}
                    >
                      {`${label}: ${formatInt(count)}`}
                    </Typography>
                  ))}
                </Box>
              </Stack>
            </Paper>
          );
        })}
      </Box>
    </Paper>
  );
}
