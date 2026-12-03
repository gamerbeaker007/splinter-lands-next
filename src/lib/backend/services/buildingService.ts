import { fetchBuildingsStatic } from "@/lib/backend/api/spl/spl-land-api";
import { cache } from "@/lib/backend/cache/cache";
import {
  mapBuildingsStatic,
  type BuildingCatalog,
} from "@/lib/shared/buildings/building-catalog";
import {
  mapWorkOrderCatalog,
  type WorkOrderCatalog,
} from "@/lib/shared/buildings/work-order-catalog";

const CACHE_KEY = "buildings-static";
const WORK_ORDER_CACHE_KEY = "buildings-work-order-catalog";
/** Static game data: a week. The admin "Clear Cache" or a restart refreshes it. */
const TTL_SECONDS = 7 * 24 * 60 * 60;

let inFlight: Promise<BuildingCatalog> | null = null;
let workOrderInFlight: Promise<WorkOrderCatalog> | null = null;

/**
 * Recipes, queue sizes and PP discounts per building for placing work orders
 * (SPL `/land/buildings/static`, server-cached, shared by every visitor).
 */
export async function getWorkOrderCatalog(): Promise<WorkOrderCatalog> {
  const cached = cache.get<WorkOrderCatalog>(WORK_ORDER_CACHE_KEY);
  if (cached) return cached;

  workOrderInFlight ??= fetchBuildingsStatic()
    .then((data) => {
      const catalog = mapWorkOrderCatalog(data);
      cache.set(WORK_ORDER_CACHE_KEY, catalog, TTL_SECONDS);
      return catalog;
    })
    .finally(() => {
      workOrderInFlight = null;
    });
  return workOrderInFlight;
}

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
