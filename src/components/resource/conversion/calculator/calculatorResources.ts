import { resourceRank } from "@/lib/shared/resourceGroups";
import { Prices } from "@/types/price";

export { resourceIconSrc } from "@/lib/shared/resourceIcons";

/** Every trade hub pool, in resource order (liquid or not). */
export function tradeHubResources(pools: readonly string[]): string[] {
  return [...new Set(pools)].sort(
    (a, b) => resourceRank(a) - resourceRank(b) || a.localeCompare(b)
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
