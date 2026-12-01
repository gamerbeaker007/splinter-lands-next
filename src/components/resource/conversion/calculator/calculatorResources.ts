import {
  buildingImageSrc,
  productionImages,
  resourceImages,
  splSymbolNames,
} from "@/lib/shared/buildings/building-data";
import { RESOURCE_ICON_MAP } from "@/lib/shared/statics";
import { Prices } from "@/types/price";

/**
 * Icon of a resource symbol: the resource icon set, else the building image
 * set (refined bars, planks, elemental stones and foods).
 */
export function resourceIconSrc(symbol: string): string | undefined {
  if (RESOURCE_ICON_MAP[symbol]) return RESOURCE_ICON_MAP[symbol];
  const name = splSymbolNames[symbol];
  const image = name ? (productionImages[name] ?? resourceImages[name]) : null;
  return image ? buildingImageSrc(image) : undefined;
}

/**
 * Display order: `splSymbolNames` lists raw and magical resources, then the
 * elemental foods and stones, then the refined bars and planks.
 */
const ORDER = Object.keys(splSymbolNames);
const rank = (symbol: string) => {
  const index = ORDER.indexOf(symbol);
  return index === -1 ? ORDER.length : index;
};

/** Every trade hub pool, in resource order (liquid or not). */
export function tradeHubResources(pools: readonly string[]): string[] {
  return [...new Set(pools)].sort(
    (a, b) => rank(a) - rank(b) || a.localeCompare(b)
  );
}

/** Everything the calculator offers: every pool plus Vouchers. */
export function calculatorResources(
  pools: readonly string[],
  prices: Prices | null
): string[] {
  return [
    ...tradeHubResources(pools),
    ...(prices && Number.isFinite(prices.VOUCHER) ? ["VOUCHER"] : []),
  ];
}
