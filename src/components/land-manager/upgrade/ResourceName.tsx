import BuildingImageLabel from "@/components/buildings/BuildingImageLabel";
import {
  productionImages,
  resourceImages,
} from "@/lib/shared/buildings/building-data";
import { blueprintIconUrl } from "@/lib/shared/resourceIcons";
import { Typography } from "@mui/material";

/** "Mill Blueprint (Level 2)" → 2. */
const blueprintLevel = (name: string) =>
  Number(/Blueprint \(Level (\d+)\)/.exec(name)?.[1] ?? 0) || null;

/** A resource, item or blueprint name with its icon (as the /buildings pages draw them). */
export default function ResourceName({ name }: { name: string }) {
  const level = blueprintLevel(name);
  const image =
    resourceImages[name] ??
    productionImages[name] ??
    (level ? blueprintIconUrl(level) : null);
  return image ? (
    <BuildingImageLabel image={image} label={name} size={24} />
  ) : (
    <Typography variant="body2">{name}</Typography>
  );
}
