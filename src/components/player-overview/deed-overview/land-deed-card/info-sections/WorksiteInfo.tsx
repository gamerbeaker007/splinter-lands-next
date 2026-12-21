import {
  affinityOfTerrain,
  buildingDefinitions,
  buildingImageSrc,
} from "@/lib/shared/buildings/building-data";
import { worksiteTypeMapping } from "@/lib/shared/statics";
import {
  land_default_off_icon_url_placeholder,
  land_under_construction_icon_url,
} from "@/lib/shared/statics_icon_urls";
import { resourceIconUrl } from "@/lib/shared/resourceIcons";
import { getPlotStatusIcon } from "@/lib/utils/deedUtil";
import { worksiteIconMap } from "@/types/planner";
import { CSSSize } from "@/types/cssSize";
import { Box, capitalize, Stack, Tooltip } from "@mui/material";
import React from "react";

type Props = {
  worksiteType: string;
  buildingType?: string | null;
  plotStatus?: string | null;
  magicType?: string | null;
  deedType?: string | null;
  pos?: { x?: CSSSize; y?: CSSSize; w?: CSSSize };
};

const tooltipSlotProps = {
  tooltip: { sx: { fontSize: "1.1rem", fontWeight: 700 } },
};
const imageSize = 80;
const iconSize = 22;

/** "KEEP" → "Keep"; other worksite names are already display names. */
const displayName = (name: string) =>
  name === name.toUpperCase() ? capitalize(name.toLowerCase()) : name;

function AttributeIcon({ src, title }: { src: string; title: string }) {
  return (
    <Tooltip title={title} slotProps={tooltipSlotProps}>
      <Box
        component="img"
        src={src}
        alt={title}
        sx={{ width: iconSize, height: iconSize, objectFit: "contain" }}
      />
    </Tooltip>
  );
}

export const WorksiteInfo: React.FC<Props> = ({
  worksiteType,
  buildingType,
  plotStatus,
  magicType,
  deedType,
  pos = { x: "0px", y: "0px", w: "auto" },
}) => {
  const { x, y, w } = pos;

  const building = buildingDefinitions.find(
    (item) => item.shorthand === buildingType
  );
  const worksiteImage = building
    ? buildingImageSrc(building.image)
    : (worksiteIconMap[worksiteType] ??
      worksiteTypeMapping[worksiteType] ??
      land_under_construction_icon_url);
  const name = building?.name ?? displayName(worksiteType);

  const status = plotStatus?.toLowerCase() || null;
  const element =
    status === "magical" && magicType ? magicType.toLowerCase() : null;
  const affinity = affinityOfTerrain(deedType);

  const sideMenuIcon = (iconName: string) =>
    land_default_off_icon_url_placeholder.replace("__NAME__", iconName);

  return (
    <Box
      sx={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        textAlign: "left",
      }}
    >
      <Box borderRadius={1} bgcolor="rgba(70, 71, 70, 0.9)" minHeight={115}>
        <Stack width={110} alignItems="center" pt={0.5} spacing={0.5}>
          <Tooltip title={name} slotProps={tooltipSlotProps}>
            <Box
              role="img"
              aria-label={name}
              sx={{
                width: imageSize,
                height: imageSize,
                backgroundImage: `url(${worksiteImage})`,
                backgroundSize: "95%",
                backgroundRepeat: "no-repeat",
                backgroundPosition: "center center",
              }}
            />
          </Tooltip>
          <Stack direction="row" spacing={0.75} alignItems="center">
            {status && (
              <AttributeIcon
                src={getPlotStatusIcon(status)}
                title={`Plot status: ${capitalize(status)}`}
              />
            )}
            {element && (
              <AttributeIcon
                src={sideMenuIcon(element)}
                title={`Magic element: ${capitalize(element)}`}
              />
            )}
            {affinity && (
              <>
                <AttributeIcon
                  src={resourceIconUrl(affinity.foodSymbol)}
                  title={`${affinity.name} affinity food: ${affinity.food}`}
                />
                <AttributeIcon
                  src={resourceIconUrl(affinity.stoneSymbol)}
                  title={`${affinity.name} affinity stone: ${affinity.stone}`}
                />
              </>
            )}
          </Stack>
        </Stack>
      </Box>
    </Box>
  );
};
