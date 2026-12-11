"use server";

import { Resource } from "@/constants/resource/resource";
import { getCachedRegionDataSSR } from "@/lib/backend/api/internal/deed-data";
import { filterDeeds } from "@/lib/filters";
import { buildingRulesApply } from "@/lib/shared/buildings/building-staking-rules";
import { BUILDINGS_ACTIVITY_KEY } from "@/types/regionActiveSummary";
import {
  orderByResource,
  worksiteResource,
} from "@/lib/shared/worksiteResource";
import { FilterInput } from "@/types/filters";
import { ProductionPoints } from "@/types/productionPoints";
import { RegionActiveSummary } from "@/types/regionActiveSummary";
import { RegionPP, RegionResourcePP } from "@/types/regionProductionSummary";

export async function getRegionProductionData(
  filters: FilterInput
): Promise<RegionPP> {
  const blob = await getCachedRegionDataSSR();
  const filteredDeeds = filterDeeds(blob, filters);

  const result: RegionPP = {
    totalPP: { basePP: 0, boostedPP: 0 },
    laborsLuckPP: { basePP: 0, boostedPP: 0 },
    perResource: {} as Record<Resource, RegionResourcePP>,
  };

  for (const deed of filteredDeeds) {
    const resource = worksiteResource(deed) as Resource;
    const region = deed.region_uid;

    const basePP = deed.stakingDetail?.total_base_pp_after_cap ?? 0;
    const harvestPP = deed.stakingDetail?.total_harvest_pp ?? 0;

    result.totalPP.basePP += basePP;
    result.totalPP.boostedPP += harvestPP;

    if (deed.stakingDetail?.has_labors_luck) {
      result.laborsLuckPP.basePP += basePP;
      result.laborsLuckPP.boostedPP += harvestPP;
    }

    // initialize bucket if needed
    if (!result.perResource[resource]) {
      result.perResource[resource] = {
        totalPP: { basePP: 0, boostedPP: 0 },
        perRegion: {} as Record<Resource, ProductionPoints>,
      };
    }
    result.perResource[resource].totalPP.basePP += basePP;
    result.perResource[resource].totalPP.boostedPP += harvestPP;

    // initialize region bucket if needed
    if (!result.perResource[resource].perRegion[region]) {
      result.perResource[resource].perRegion[region] = {
        basePP: 0,
        boostedPP: 0,
      };
    }

    result.perResource[resource].perRegion[region].basePP += basePP;
    result.perResource[resource].perRegion[region].boostedPP += harvestPP;
  }

  return {
    totalPP: result.totalPP,
    laborsLuckPP: result.laborsLuckPP,
    perResource: orderPerResource(result.perResource),
  };
}

/**
 * Get active production summary by resource.
 */
export async function getActiveProductionSummary(
  filters: FilterInput = {}
): Promise<Record<string, RegionActiveSummary>> {
  const blob = await getCachedRegionDataSSR();
  const filteredDeeds = filterDeeds(blob, filters);

  const result: Record<string, RegionActiveSummary> = {};

  for (const deed of filteredDeeds) {
    // Building plots get their own card; like a worksite, a building is
    // active once it has harvest PP (PP and a power source).
    const resource = buildingRulesApply(deed)
      ? BUILDINGS_ACTIVITY_KEY
      : worksiteResource(deed);

    const isActive = (deed.stakingDetail?.total_harvest_pp ?? 0) > 0;
    const isEmpty = deed.worksiteDetail?.worksite_type === "";
    const isConstruction = deed.worksiteDetail?.is_construction ?? false;
    const isActiveButEmpty = isActive && isEmpty;

    const basePP = deed.stakingDetail?.total_base_pp_after_cap ?? 0;
    const harvestPP = deed.stakingDetail?.total_harvest_pp ?? 0;

    // initialize bucket if needed
    if (!result[resource]) {
      result[resource] = {
        totalActiveDeeds: 0,
        activeEmpty: 0,
        productionPoints: { basePP: 0, boostedPP: 0 },
        totalConstruction: 0,
      };
    }

    if (isActive) result[resource].totalActiveDeeds++;
    if (isActiveButEmpty) result[resource].activeEmpty++;
    if (isConstruction) result[resource].totalConstruction++;
    result[resource].productionPoints.basePP += basePP;
    result[resource].productionPoints.boostedPP += harvestPP;
  }

  return orderByResource(result);
}

function orderPerResource(
  perResource: Record<Resource, RegionResourcePP>
): Record<Resource, RegionResourcePP> {
  return orderByResource(perResource) as Record<Resource, RegionResourcePP>;
}
