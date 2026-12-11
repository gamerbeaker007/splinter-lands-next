"use client";

import { resourceIconSrc } from "@/lib/shared/resourceIcons";
import { formatCompactNumber } from "@/lib/formatters";
import { building_in_box_icon_url } from "@/lib/shared/statics_icon_urls";
import {
  BUILDINGS_ACTIVITY_KEY,
  RegionActiveSummary,
} from "@/types/regionActiveSummary";
import { Avatar, Box, Card, CardContent, Typography } from "@mui/material";

type Props = {
  resource: string;
  summary: RegionActiveSummary;
};

export function ResourceActiveSummaryCard({ resource, summary }: Props) {
  const isBuildings = resource === BUILDINGS_ACTIVITY_KEY;
  const iconUrl = isBuildings
    ? building_in_box_icon_url
    : resourceIconSrc(resource) || "";

  const resourceName = isBuildings
    ? "Buildings"
    : resource === ""
      ? "Unknown Resource"
      : resource;

  return (
    <Card
      variant="outlined"
      sx={{
        position: "relative",
        width: 250,
        height: 210,
        overflow: "hidden",
        borderRadius: "50px 0px 50px 0px", // top-left and bottom-right rounded more
      }}
    >
      {/* Background Image Overlay */}
      <Box
        sx={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          backgroundImage: `url(${iconUrl})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          opacity: 0.08,
          zIndex: 0,
        }}
      />

      <CardContent>
        <Box display="flex" alignItems="center" mb={2}>
          <Avatar
            src={iconUrl}
            alt={resourceName}
            sx={{ width: 35, height: 35, mr: 1 }}
          />
          <Typography variant="h6">{resourceName}</Typography>
        </Box>

        {/* Deeds Active */}
        <Box mb={1}>
          <Box display="flex" justifyContent="space-between">
            <Typography variant="body2" noWrap>
              <strong>Deeds active</strong>
            </Typography>
            <Typography
              variant="body2"
              noWrap
              sx={{
                fontFamily: "monospace",
                fontWeight: "bold",
                color: "success.main",
              }}
            >
              {summary.totalActiveDeeds}
            </Typography>
          </Box>
          <Typography variant="caption" color="text.secondary">
            active no worksite type: {summary.activeEmpty} <br /> is
            construction: {summary.totalConstruction}
          </Typography>
          <Typography variant="caption" color="text.secondary"></Typography>
        </Box>

        {/* Boosted PP */}
        <Box mb={1}>
          <Box display="flex" justifyContent="space-between">
            <Typography variant="body2">
              <strong>Boosted PP</strong>
            </Typography>
            <Typography
              variant="body2"
              sx={{
                fontFamily: "monospace",
                fontWeight: "bold",
                color: "success.main",
              }}
            >
              {formatCompactNumber(summary.productionPoints.boostedPP, {
                maximumFractionDigits: 2,
              })}
            </Typography>
          </Box>
          <Typography variant="caption" color="text.secondary">
            Base PP:{" "}
            {formatCompactNumber(summary.productionPoints.basePP, {
              maximumFractionDigits: 2,
            })}
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
}
