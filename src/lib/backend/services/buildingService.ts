import { fetchBuildingsStatic } from "@/lib/backend/api/spl/spl-land-api";
import { cache } from "@/lib/backend/cache/cache";
import {
  mapBuildingCatalog,
  type BuildingCatalog,
} from "@/lib/shared/buildings/building-catalog";
import { mapBuildingStatic } from "@/lib/shared/buildings/building-static";
import type { WorkOrderCatalog } from "@/lib/shared/buildings/work-order-catalog";

const CACHE_KEY = "buildings-static";
/** Static game data: a week. The admin "Clear Cache" or a restart refreshes it. */
const TTL_SECONDS = 7 * 24 * 60 * 60;

type BuildingCatalogs = {
  workOrder: WorkOrderCatalog;
  display: BuildingCatalog;
};

let inFlight: Promise<BuildingCatalogs> | null = null;

/**
 * SPL `/land/buildings/static`, fetched once, mapped once for both views and
 * shared by every visitor. A failed fetch throws and is not cached.
 */
async function getBuildingCatalogs(): Promise<BuildingCatalogs> {
  const cached = cache.get<BuildingCatalogs>(CACHE_KEY);
  if (cached) return cached;

  inFlight ??= fetchBuildingsStatic()
    .then((data) => {
      const workOrder = mapBuildingStatic(data);
      const catalogs = {
        workOrder,
        display: mapBuildingCatalog(data, workOrder),
      };
      cache.set(CACHE_KEY, catalogs, TTL_SECONDS);
      return catalogs;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Recipes, queue sizes and PP discounts per building, for placing work orders. */
export async function getWorkOrderCatalog(): Promise<WorkOrderCatalog> {
  return (await getBuildingCatalogs()).workOrder;
}

/** The /buildings display catalog: names, construction costs, blueprints. */
export async function getBuildingCatalog(): Promise<BuildingCatalog> {
  return (await getBuildingCatalogs()).display;
}
