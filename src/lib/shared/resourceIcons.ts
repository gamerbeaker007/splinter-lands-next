import {
  buildingImageSrc,
  productionImages,
  resourceImages,
  splSymbolNames,
} from "@/lib/shared/buildings/building-data";
import { RESOURCE_ICON_MAP } from "@/lib/shared/statics";
import { land_hammer_icon_url } from "@/lib/shared/statics_icon_urls";

export function blueprintIconUrl(level: number): string {
  return `https://d36mxiodymuqjm.cloudfront.net/website/icons/img_blueprint_lvl-${level}_250.webp`;
}

/**
 * Icon of a resource symbol: the resource icon set, else the building image
 * set (refined bars, planks, elemental stones and foods).
 */
export function resourceIconSrc(symbol: string): string | undefined {
  if (RESOURCE_ICON_MAP[symbol]) return RESOURCE_ICON_MAP[symbol];
  const blueprintLevel = /\.L(\d+)$/.exec(symbol)?.[1];
  if (blueprintLevel) {
    return blueprintIconUrl(Number(blueprintLevel));
  }
  const name = splSymbolNames[symbol];
  const image = name ? (productionImages[name] ?? resourceImages[name]) : null;
  return image ? buildingImageSrc(image) : undefined;
}

/** Like {@link resourceIconSrc}, with a generic icon when none is known. */
export function resourceIconUrl(symbol: string): string {
  return resourceIconSrc(symbol) ?? land_hammer_icon_url;
}
