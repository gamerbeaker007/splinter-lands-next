import { Resource } from "@/constants/resource/resource";
import { calcCostsV2, parseResourceRecipe } from "@/lib/shared/costCalc";
import { ACCOUNTING_RESOURCES, TRADE_HUB_FEE } from "@/lib/shared/statics";
import { DeedComplete } from "@/types/deed";
import { RegionSummary } from "@/types/resource";

const TAX_RATE = 0.9; // 10% tax rate reduced from production
// A deficit is imported from another region; the trade hub fee is taken from
// what is sent, so covering X takes X / TRADE_HUB_FEE.
const TRANSFER_FEE = 1 / TRADE_HUB_FEE;

/**
 * Summarize per region the produce per hour and cost per hour
 * @param deeds
 */
function getRegionSummary(deeds: DeedComplete[]) {
  const summaryMap: Record<string, RegionSummary> = {};

  for (const deed of deeds) {
    const region = deed.region_uid!;
    const rewardsPerHour = deed.worksiteDetail?.rewards_per_hour ?? 0;
    const token = deed.worksiteDetail?.token_symbol ?? "";
    const resource =
      deed.structure_type === "Ore Mine" && token === "IRON" ? "ORE" : token;
    const basePP = deed.stakingDetail?.total_base_pp_after_cap ?? 0;
    const siteEfficiency = deed.worksiteDetail?.site_efficiency ?? 0;
    const isConstruction = deed.worksiteDetail?.is_construction ?? false;
    const rationing = deed.stakingDetail?.grain_food_discount ?? 0;
    const liteRationing = deed.stakingDetail?.lite_food_discount ?? 0;
    const grainReqPerHour =
      deed.worksiteDetail?.grain_req_per_hour ?? undefined;
    const resourceRecipe = parseResourceRecipe(
      deed.worksiteDetail?.resource_recipe
    );

    if (resource != "TAX") {
      if (!summaryMap[region]) {
        // Initialize the summary entry for the region
        summaryMap[region] = {
          region_uid: region,
          resource: resource,
          totalBasePP: 0,
          totalBoostedPP: 0,
          countPlots: {},
          countIsConstruction: {},
          production: {},
          consumption: {},
          netResource: {},
          netAdjustedResource: {},
        };
      }

      // Sum the total produced rewards
      summaryMap[region].production[resource] =
        ((summaryMap[region].production[resource] as number) || 0) +
        rewardsPerHour;

      // Count the amount of plots
      summaryMap[region].countPlots[resource] =
        ((summaryMap[region].countPlots[resource] as number) || 0) + 1;

      // Count under construction plots
      if (isConstruction) {
        summaryMap[region].countIsConstruction[resource] =
          ((summaryMap[region].countIsConstruction[resource] as number) || 0) +
          1;
      }

      const costs: Record<Resource, number> = calcCostsV2(
        basePP,
        siteEfficiency,
        isConstruction,
        rationing,
        liteRationing,
        resourceRecipe,
        grainReqPerHour
      );

      Object.entries(costs).forEach(([resource, value]) => {
        if (!summaryMap[region].consumption[resource]) {
          summaryMap[region].consumption[resource] = 0;
        }
        summaryMap[region].consumption[resource] += value;
      });
    }
  }
  return summaryMap;
}

export function prepareSummary(
  data: DeedComplete[],
  includeTaxes: boolean,
  includeTransferFee: boolean,
  resources: readonly string[] = ACCOUNTING_RESOURCES
): RegionSummary[] {
  const summaryMap = getRegionSummary(data);

  // Add missing resource columns and compute net + adjusted net
  const summaryArray = Object.values(summaryMap);
  for (const row of summaryArray) {
    for (const res of resources) {
      const resource = res;
      //make sure the produce and cost column are defined before
      row.production[resource] = row.production[resource] || 0;
      row.consumption[resource] = row.consumption[resource] || 0;
      row.netResource[resource] = row.netResource[resource] || 0;
      row.netAdjustedResource[resource] =
        row.netAdjustedResource[resource] || 0;

      // Apply taxes on the producing resources
      if (includeTaxes) {
        row.production[resource] *= TAX_RATE;
      }

      // Apply transfer fees (if applicable)
      // SPS is never consumed and can't be transferred between regions, so it
      // has no deficit. Every other resource (RESEARCH and AURA included) can
      // run a deficit; it is grossed up to cover the trade hub transfer fee.
      if (res === "SPS") {
        row.netResource[resource] = row.production[resource];
        row.netAdjustedResource[resource] = row.netResource[resource];
      } else {
        row.netResource[resource] =
          row.production[resource] - row.consumption[resource];
        row.netAdjustedResource[resource] = includeTransferFee
          ? adjustTransferWithFee(row.netResource[resource])
          : row.netResource[resource];
      }
    }
  }

  return summaryArray;
}

function adjustTransferWithFee(value: number): number {
  if (value < 0) {
    return value * TRANSFER_FEE;
  } else {
    return value;
  }
}
