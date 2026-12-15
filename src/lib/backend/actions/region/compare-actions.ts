"use server";

import { getCachedRegionDataSSR } from "@/lib/backend/api/internal/deed-data";
import { filterDeeds } from "@/lib/filters";
import {
  orderByResource,
  worksiteResource,
} from "@/lib/shared/worksiteResource";
import { FilterInput } from "@/types/filters";
import { ProductionPoints } from "@/types/productionPoints";
import { CompareProductionPoint } from "@/types/regionCompareProduction";

/**
 * Get region comparison production points.
 */
export async function getRegionCompare(
  filters: FilterInput = {}
): Promise<CompareProductionPoint> {
  const blob = await getCachedRegionDataSSR();
  const filteredDeeds = filterDeeds(blob, filters);

  const method: "plot" | "tract" | "region" = filters.filter_plots?.length
    ? "plot"
    : filters.filter_tracts?.length
      ? "tract"
      : filters.filter_regions?.length
        ? "region"
        : "region";

  const result: {
    totalPP: { rawPP: number; boostedPP: number };
    perResource: Record<string, Record<string, ProductionPoints>>;
  } = {
    totalPP: { rawPP: 0, boostedPP: 0 },
    perResource: {},
  };

  for (const deed of filteredDeeds) {
    const resource = worksiteResource(deed);
    if (!resource) continue;

    const groupKey =
      method === "plot"
        ? `${deed.region_uid}-${deed.tract_number}-${deed.plot_number}`
        : method === "tract"
          ? `${deed.region_uid}-${deed.tract_number}`
          : deed.region_uid;

    if (!groupKey) continue;

    const basePP = deed.stakingDetail?.total_base_pp_after_cap ?? 0;
    const harvestPP = deed.stakingDetail?.total_harvest_pp ?? 0;

    result.totalPP.rawPP += basePP;
    result.totalPP.boostedPP += harvestPP;

    if (!result.perResource[resource]) {
      result.perResource[resource] = {};
    }

    if (!result.perResource[resource][groupKey]) {
      result.perResource[resource][groupKey] = { basePP: 0, boostedPP: 0 };
    }

    result.perResource[resource][groupKey].basePP += basePP;
    result.perResource[resource][groupKey].boostedPP += harvestPP;
  }

  const retVal: CompareProductionPoint = {
    method,
    totalPP: result.totalPP,
    perResource: orderByResource(result.perResource),
  };

  return retVal;
}
