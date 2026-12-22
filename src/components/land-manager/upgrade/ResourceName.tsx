import BuildingImageLabel from "@/components/buildings/BuildingImageLabel";
import { Typography } from "@mui/material";
import { resourceImage } from "./ResourceIcon";

/** A resource, item or blueprint name with its icon (as the /buildings pages draw them). */
export default function ResourceName({ name }: { name: string }) {
  const image = resourceImage(name);
  return image ? (
    <BuildingImageLabel image={image} label={name} size={24} />
  ) : (
    <Typography variant="body2">{name}</Typography>
  );
}
