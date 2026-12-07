"use client";

import SummaryTile from "@/components/ui/region/SummaryTile";
import { land_under_construction_icon_url } from "@/lib/shared/statics_icon_urls";
import {
  worksiteIconMap,
  worksiteTypeOptions,
} from "@/types/planner/primitives";
import { Box } from "@mui/material";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";

type WorksiteTypeTileProps = {
  data: Record<string, number>;
  incompatiblePlotDefinitions?: number;
};

const orderedKeys = [...worksiteTypeOptions, "Construction", "unknown"];

export default function WorksiteTypeTile({
  data,
  incompatiblePlotDefinitions,
}: WorksiteTypeTileProps) {
  return (
    <Paper elevation={3} sx={{ p: 2, borderRadius: 3 }}>
      <Typography variant="h6" fontWeight="bold" gutterBottom>
        Worksite Types:
      </Typography>

      <Box display="flex" flexWrap="wrap" gap={1}>
        {Object.entries(data ?? {})
          .sort(([a], [b]) => orderedKeys.indexOf(a) - orderedKeys.indexOf(b))
          .map(([type, count]) => {
            const imageUrl =
              worksiteIconMap[type] ?? land_under_construction_icon_url;

            return (
              <SummaryTile
                key={type}
                type={type === "" ? "Unknown" : type}
                imageUrl={imageUrl}
                count={Number(count)}
              />
            );
          })}
      </Box>
      {incompatiblePlotDefinitions !== undefined && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Incompatible plot definitions: {incompatiblePlotDefinitions}. The
          deed&apos;s resource is a terrain resource (grain, wood, stone, ore)
          its land stats don&apos;t allow, a Land 1.75 leftover.
        </Typography>
      )}
    </Paper>
  );
}
