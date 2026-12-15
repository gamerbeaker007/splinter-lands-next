"use client";

import { ResourceSupplyOverview } from "@/types/resourceSupplyOverview";
import { groupResources } from "@/lib/shared/resourceGroups";
import { Box, Typography } from "@mui/material";
import { ResourceCard } from "./ResrouceCard";

export function DailyProduceConsumeOverview({
  data,
}: {
  data: ResourceSupplyOverview | undefined;
}) {
  if (!data) return null;
  if (Object.keys(data.resource).length === 0) {
    return (
      <Typography color="text.secondary">
        No current data for the selected resources.
      </Typography>
    );
  }

  return (
    <Box>
      {groupResources(Object.keys(data.resource)).map((group) => (
        <Box key={group.id} mb={3}>
          <Typography variant="h6" gutterBottom>
            {group.label}
          </Typography>
          <Box display="flex" flexWrap="wrap" gap={2}>
            {group.symbols.map((resourceName) => (
              <ResourceCard
                key={resourceName}
                resourceName={resourceName}
                row={data.resource[resourceName]}
              />
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
