"use client";

import { getResourceIconUrl } from "@/components/ui/resource/Resource";
import { Resource } from "@/constants/resource/resource";
import {
  land_default_off_icon_url_placeholder,
  land_hammer_icon_url,
} from "@/lib/shared/statics_icon_urls";
import { worksiteIconMap, WorksiteType } from "@/types/planner";
import { Box, Tooltip } from "@mui/material";
import Image from "next/image";

function IconBox({
  src,
  alt,
  size,
}: {
  src: string;
  alt: string;
  size: number;
}) {
  return (
    <Box
      sx={{ position: "relative", width: size, height: size, flexShrink: 0 }}
    >
      <Image
        src={src}
        alt={alt}
        fill
        sizes={`${size}px`}
        style={{ objectFit: "contain", objectPosition: "center" }}
      />
    </Box>
  );
}

export function WorksiteIcon({
  worksite,
  size = 32,
}: {
  worksite: WorksiteType;
  size?: number;
}) {
  return (
    <Tooltip title={worksite}>
      <span>
        <IconBox
          src={worksiteIconMap[worksite] ?? land_hammer_icon_url}
          alt={`${worksite} icon`}
          size={size}
        />
      </span>
    </Tooltip>
  );
}

export function ResourceIcon({
  resource,
  size = 18,
}: {
  resource: string;
  size?: number;
}) {
  return (
    <Tooltip title={resource}>
      <span>
        <IconBox
          src={getResourceIconUrl(resource as Resource)}
          alt={resource}
          size={size}
        />
      </span>
    </Tooltip>
  );
}

const capitalize = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1);

/**
 * A deed attribute as SPL's land icon (the planner's deed editor uses the same
 * set): rarity, terrain, plot status or magic element, with its name on hover.
 */
export function DeedAttributeIcon({
  kind,
  value,
  size = 28,
}: {
  kind: string;
  value: string;
  size?: number;
}) {
  const name = value.toLowerCase();
  return (
    <Tooltip title={`${kind}: ${capitalize(name)}`}>
      <span>
        <IconBox
          src={land_default_off_icon_url_placeholder.replace("__NAME__", name)}
          alt={`${kind} ${name}`}
          size={size}
        />
      </span>
    </Tooltip>
  );
}
