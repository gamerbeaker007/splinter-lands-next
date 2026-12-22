import {
  buildingImageSrc,
  productionImages,
  resourceImages,
} from "@/lib/shared/buildings/building-data";
import { blueprintIconUrl } from "@/lib/shared/resourceIcons";
import { Box, Tooltip, Typography } from "@mui/material";

/** "Mill Blueprint (Level 2)" → 2. */
const blueprintLevel = (name: string) =>
  Number(/Blueprint \(Level (\d+)\)/.exec(name)?.[1] ?? 0) || null;

/** The image of a resource, item or blueprint by display name; null when none is known. */
export function resourceImage(name: string): string | null {
  const level = blueprintLevel(name);
  return (
    resourceImages[name] ??
    productionImages[name] ??
    (level ? blueprintIconUrl(level) : null)
  );
}

/** Only the icon, its name on hover (the name itself when there is no icon). */
export default function ResourceIcon({
  name,
  size = 24,
}: {
  name: string;
  size?: number;
}) {
  const image = resourceImage(name);
  if (!image) {
    return (
      <Typography variant="body2" component="span">
        {name}
      </Typography>
    );
  }
  return (
    <Tooltip title={name}>
      <Box
        component="img"
        src={buildingImageSrc(image)}
        alt={name}
        sx={{ width: size, height: size, objectFit: "contain", flexShrink: 0 }}
      />
    </Tooltip>
  );
}
