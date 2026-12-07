import {
  computeNetValues,
  computeResourceNetValue,
} from "@/lib/backend/helpers/computeNetValues";
import { prepareSummary } from "@/lib/backend/helpers/productionCosts";
import { filterDeeds } from "@/lib/filters";
import { oreSplitMinCase } from "@/lib/shared/oreSplit";
import { TAX_RATE } from "@/lib/shared/statics";
import { DeedComplete } from "@/types/deed";
import { Prices } from "@/types/price";
import { PlayerRegionDataType, RegionTaxSummary } from "@/types/resource";

/**
 * Player region summary (production, costs, DEC net per region). Pure: the
 * browser runs it on the player's own deeds with prices from the server's
 * shared price cache.
 */
export function processPlayerRegionInformation(
  playerData: DeedComplete[],
  resourcePrices: Prices,
  includeTaxes: boolean = true,
  includeTransferFee: boolean = true
): PlayerRegionDataType {
  const regionSummary = prepareSummary(
    playerData,
    includeTaxes,
    includeTransferFee
  );

  const { dec_net, total_dec } = computeNetValues(
    regionSummary,
    resourcePrices
  );
  const resource_net = computeResourceNetValue(regionSummary);

  const totalResourceCounts: Record<string, number> = {};

  const totalResourceCountsIsConstruction: Record<string, number> = {};

  playerData.forEach((deed: DeedComplete) => {
    const token = deed.worksiteDetail?.token_symbol;
    const isOreMine =
      token === "IRON" &&
      (deed.structure_type === "Ore Mine" ||
        deed.worksiteDetail?.worksite_type === "Ore Mine");
    // Ore mines are counted once as ORE; a Keep/Castle under TRIFOIL, its mint.
    const resource = isOreMine ? "ORE" : token === "TAX" ? "TRIFOIL" : token;
    if (resource) {
      totalResourceCounts[resource] = (totalResourceCounts[resource] || 0) + 1;
      if (deed.worksiteDetail?.is_construction) {
        totalResourceCountsIsConstruction[resource] =
          (totalResourceCountsIsConstruction[resource] || 0) + 1;
      }
    }
  });

  return {
    regionSummary: regionSummary,
    totals: {
      netAdjustedResource: resource_net,
      totalDEC: total_dec,
      dec: dec_net,
      resourceCounts: totalResourceCounts,
      resourceCountsIsConstruction: totalResourceCountsIsConstruction,
    },
  };
}

/**
 * Tax income of the player's Keeps/Castles, from the region-wide deed set
 * (server DB data — see `getPlayerTaxData`).
 */
export function processPlayerTaxIncome(
  playerData: DeedComplete[],
  allData: DeedComplete[],
  resourcePrices: Prices
): RegionTaxSummary[] {
  const results = [];
  for (const deed of playerData) {
    const capture_rate = deed.worksiteDetail?.captured_tax_rate ?? 0;
    const worksiteType = deed.worksiteDetail?.worksite_type;
    const regionUid = deed.region_uid!;
    let groupData = [];

    if (worksiteType === "KEEP") {
      const tractNumber = deed.tract_number ?? 0;
      const regionNumber = deed.region_number ?? 0;
      groupData = filterDeeds(allData, {
        filter_regions: [regionNumber],
        filter_tracts: [tractNumber],
      });
    } else if (worksiteType === "CASTLE") {
      const regionNumber = deed.region_number ?? 0;
      groupData = filterDeeds(allData, { filter_regions: [regionNumber] });
    } else {
      continue;
    }

    const resourceMap: Record<string, number> = {};

    for (const d of groupData) {
      const ws = d.worksiteDetail;
      const token = ws?.token_symbol;
      // A Keep/Castle's own TRIFOIL mint isn't taxed.
      if (!ws || !token || token === "TAX") continue;
      if (typeof ws.rewards_per_hour !== "number") continue;
      const isOreMine =
        token === "IRON" &&
        (d.structure_type === "Ore Mine" || ws.worksite_type === "Ore Mine");
      // Ore is taxed as the individual ores: estimate them like the
      // production overview (minimum case at the plot's base PP).
      const shares: Record<string, number> =
        isOreMine && !ws.is_construction
          ? oreSplitMinCase(d.stakingDetail?.total_base_pp_after_cap ?? 0)
          : { [token]: 1 };
      for (const [symbol, share] of Object.entries(shares)) {
        if (share <= 0) continue;
        resourceMap[symbol] =
          (resourceMap[symbol] ?? 0) + ws.rewards_per_hour * share;
      }
    }

    let total_tax_dec = 0;

    const resources = Object.entries(resourceMap).map(
      ([token, total_rewards_per_hour]) => {
        const total_tax = total_rewards_per_hour * TAX_RATE;
        const captured = total_tax * capture_rate;
        const dec = resourcePrices[token] * captured;
        total_tax_dec += dec || 0;
        return { token, total_rewards_per_hour, total_tax, captured, dec };
      }
    );

    results.push({
      region_uid: regionUid,
      tract_number: deed.tract_number!,
      type: worksiteType,
      total_tax_dec: total_tax_dec,
      capture_rate: capture_rate,
      resources: resources,
    });
  }
  return results;
}
