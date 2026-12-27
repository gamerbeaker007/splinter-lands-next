import { formatNumber } from "@/lib/formatters";
import { buildingDefinitions } from "@/lib/shared/buildings/building-data";

const nameByShorthand = new Map<string, string>(
  buildingDefinitions.map((b) => [b.shorthand, b.name])
);

/** "Mill L2"; a type the app doesn't know keeps SPL's name. */
export function buildingLabel(type: string | null, level: number | null) {
  if (!type) return "Unknown";
  const name = nameByShorthand.get(type) ?? type;
  return level ? `${name} L${level}` : name;
}

export const formatDec = (dec: number) =>
  `${formatNumber(dec, { maximumFractionDigits: 2 })} DEC`;
