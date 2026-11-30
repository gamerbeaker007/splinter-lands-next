import { cache } from "@/lib/backend/cache/cache";
import { getResourceDECPrices } from "@/lib/backend/helpers/resourcePrices";
import { ACCOUNTING_RESOURCES } from "@/lib/shared/statics";
import { Prices } from "@/types/price";

export async function getCachedResourcePrices(force = false): Promise<Prices> {
  const key = `resource-price-data`;
  if (!force) {
    const cached = cache.get<Record<string, number>>(key);
    if (cached) return cached;
  }

  const additionalResources = ACCOUNTING_RESOURCES.filter(
    (symbol) =>
      !["GRAIN", "WOOD", "STONE", "IRON", "ORE", "SPS"].includes(symbol)
  );
  const data = await getResourceDECPrices(
    [
      ...ACCOUNTING_RESOURCES.filter((symbol) => symbol !== "ORE"),
      "RESEARCH",
      "AURA",
      "VOUCHER",
    ],
    { requireLiquidityFor: additionalResources }
  );
  cache.set(key, data);
  return data;
}
