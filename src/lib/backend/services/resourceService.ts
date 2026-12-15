import { cache } from "@/lib/backend/cache/cache";
import { getResourceDECPrices } from "@/lib/backend/helpers/resourcePrices";
import { Prices } from "@/types/price";

const PRICE_CACHE_KEY = "resource-price-data";

/** DEC price of every liquid trade hub resource, SPS and VOUCHER (1 h cache). */
export async function getCachedResourcePrices(force = false): Promise<Prices> {
  if (!force) {
    const cached = cache.get<Prices>(PRICE_CACHE_KEY);
    if (cached) return cached;
  }

  const data = await getResourceDECPrices();
  cache.set(PRICE_CACHE_KEY, data);
  return data;
}
