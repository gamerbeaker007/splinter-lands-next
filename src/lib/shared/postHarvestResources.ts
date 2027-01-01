import { REGIONAL_RESOURCES } from "@/lib/shared/statics";
import { RESOURCE_GROUPS } from "@/lib/shared/resourceGroups";

/** Harvestable regional resources plus refined products supported by Land. */
export const POST_HARVEST_RESOURCES = [
  ...REGIONAL_RESOURCES,
  ...RESOURCE_GROUPS.find((group) => group.id === "refined")!.symbols,
];
