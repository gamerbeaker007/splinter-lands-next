import { fetchBuildingsStatic } from "@/lib/backend/api/spl/spl-land-api";
import { cache } from "@/lib/backend/cache/cache";
import {
  mapBuildingsStatic,
  type BuildingCatalog,
} from "@/lib/shared/buildings/building-catalog";

const CACHE_KEY = "buildings-static";
/** Static game data: a week. The admin "Clear Cache" or a restart refreshes it. */
const TTL_SECONDS = 7 * 24 * 60 * 60;

let inFlight: Promise<BuildingCatalog> | null = null;

/**
 * SPL `/land/buildings/static`, mapped to the /buildings catalog and shared by
 * every visitor. A failed fetch throws and is not cached.
 */
export async function getBuildingCatalog(): Promise<BuildingCatalog> {
  const cached = cache.get<BuildingCatalog>(CACHE_KEY);
  if (cached) return cached;

  inFlight ??= fetchBuildingsStatic()
    .then((data) => {
      const catalog = mapBuildingsStatic(data);
      cache.set(CACHE_KEY, catalog, TTL_SECONDS);
      return catalog;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}
