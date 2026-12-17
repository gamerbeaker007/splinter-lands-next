import { TAX_RATE } from "@/lib/shared/statics";
import { worksiteOutputShares } from "@/lib/shared/worksiteResource";
import { buildFilterOptions } from "@/lib/shared/filterOptions";
import { DeedComplete } from "@/types/deed";
import { FilterInput } from "@/types/filters";
import { Prices } from "@/types/price";
import { RegionSummary } from "@/types/regionSummary";
import { RegionTax } from "@/types/regionTax";
import { filterDeeds } from "../../filters";
import { getCachedRegionDataSSR } from "../api/internal/deed-data";
import {
  enrichWithProductionInfo as enrichWithProductionInfoShared,
  enrichWithProgressInfo as enrichWithProgressInfoShared,
  summarizeDeedsData,
} from "@/lib/shared/deedEnrichment";
import { SplTaxes } from "@/types/splTaxes";
import { fetchTaxes } from "../api/spl/spl-land-api";
import { cache } from "../cache/cache";
import {
  type RegionOption,
  regionOptionsFromDeeds,
} from "@/lib/shared/regions/regionOptions";

/**
 * Taxes of a TAX deed, shared by every visitor of the region / tract views
 * (any player's deeds), so it stays server-cached (1 h default TTL).
 */
async function getCachedTaxes(deedUid: string): Promise<SplTaxes> {
  const key = `taxes:${deedUid}`;
  const cached = cache.get<SplTaxes>(key);
  if (cached) return cached;
  const taxes = await fetchTaxes(deedUid);
  cache.set(key, taxes);
  return taxes;
}

export async function getRegionSummary(
  filters: FilterInput
): Promise<RegionSummary> {
  const blob = await getCachedRegionDataSSR();
  const filteredDeeds = filterDeeds(blob, filters);

  return summarizeDeedsData(filteredDeeds);
}

export async function getUniquePlayerCountFromBlob() {
  const blob = await getCachedRegionDataSSR();

  return new Set(blob.map((deed) => deed.player)).size;
}

export async function getActiveDeedCountByRegion(
  filters: FilterInput
): Promise<Record<string, { active: number; inactive: number }>> {
  const blob = await getCachedRegionDataSSR();
  const filteredDeeds = filterDeeds(blob, filters);

  const countByTract = filters.filter_regions?.length === 1;

  const result: Record<string, { active: number; inactive: number }> = {};

  for (const deed of filteredDeeds) {
    const groupKey = countByTract ? deed.tract_number! : deed.region_uid!;
    const totalHarvest = deed.stakingDetail?.total_harvest_pp ?? 0;

    if (!result[groupKey]) {
      result[groupKey] = { active: 0, inactive: 0 };
    }

    if (totalHarvest > 0) {
      result[groupKey].active += 1;
    } else {
      result[groupKey].inactive += 1;
    }
  }

  // Sort by active count descending
  return Object.fromEntries(
    Object.entries(result).sort(([, a], [, b]) => b.active - a.active)
  );
}

export async function getAvailableFilterValues(
  player: string | null
): Promise<FilterInput> {
  let blob = await getCachedRegionDataSSR();
  if (player) {
    blob = filterDeeds(blob, { filter_players: [player] });
  }
  return buildFilterOptions(blob);
}

/** Server-side enrichment (DB deeds); taxes are read with the server client. */
export function enrichWithProgressInfo(
  deeds: DeedComplete[]
): Promise<DeedComplete[]> {
  return enrichWithProgressInfoShared(deeds, getCachedTaxes);
}

export function enrichWithProductionInfo(
  deeds: DeedComplete[],
  prices: Prices
): Promise<DeedComplete[]> {
  return enrichWithProductionInfoShared(deeds, prices, getCachedTaxes);
}

function ensureRegionBucket(
  result: Record<string, RegionTax>,
  regionUid: string,
  regionNumber: number
): RegionTax {
  if (!result[regionUid]) {
    result[regionUid] = {
      castleOwner: { regionUid, regionNumber },
      resourceRewardsPerHour: {},
      capturedTaxInResource: {},
      capturedTaxInDEC: {},
      perTract: {},
    };
  }
  return result[regionUid];
}

function ensureTractBucket(region: RegionTax, tractNumber: number) {
  if (!region.perTract[tractNumber]) {
    region.perTract[tractNumber] = {
      keepOwner: {
        regionUid: region.castleOwner.regionUid,
        regionNumber: region.castleOwner.regionNumber,
        tractNumber,
      },
      resourceRewardsPerHour: {},
      capturedTaxInResource: {},
      capturedTaxInDEC: {},
    };
  }
}

export function calculateRegionTax(
  deeds: DeedComplete[],
  resourcePrices: Prices
): RegionTax[] {
  const result: Record<string, RegionTax> = {};

  for (const deed of deeds) {
    const resource = deed.worksiteDetail?.token_symbol ?? "";
    if (!resource) continue;

    const regionUid = deed.region_uid!;
    const regionNumber = deed.region_number!;
    const tractNumber = deed.tract_number!;
    const plotNumber = deed.plot_number!;
    const rewardsPerHour = deed.worksiteDetail?.rewards_per_hour ?? 0;
    const worksiteType = deed.worksiteDetail?.worksite_type ?? "";

    const region = ensureRegionBucket(result, regionUid, regionNumber);
    ensureTractBucket(region, tractNumber);

    if (resource === "TAX") {
      const player = deed.player;
      const captureRate = deed.worksiteDetail?.captured_tax_rate ?? 0;
      if (worksiteType === "CASTLE") {
        region.castleOwner = {
          regionUid,
          regionNumber,
          tractNumber,
          plotNumber,
          player,
          captureRate,
        };
      } else {
        region.perTract[tractNumber].keepOwner = {
          regionUid,
          regionNumber,
          tractNumber,
          plotNumber,
          player,
          captureRate,
        };
      }
    } else {
      // Taxed as harvested: an ore mine as the individual ores.
      const tract = region.perTract[tractNumber];
      for (const [symbol, share] of Object.entries(
        worksiteOutputShares(deed)
      )) {
        if (share <= 0) continue;
        const amount = rewardsPerHour * share;
        region.resourceRewardsPerHour[symbol] =
          (region.resourceRewardsPerHour[symbol] ?? 0) + amount;
        tract.resourceRewardsPerHour[symbol] =
          (tract.resourceRewardsPerHour[symbol] ?? 0) + amount;
      }
    }
  }

  // Calculate taxes
  for (const region of Object.values(result)) {
    // Region level
    for (const [token, rewardsPerHour] of Object.entries(
      region.resourceRewardsPerHour
    )) {
      const captureRate = region.castleOwner.captureRate ?? 0;
      const tax = rewardsPerHour * TAX_RATE * captureRate;
      const decPrice = resourcePrices[token] ?? 0;
      region.capturedTaxInResource[token] = tax;
      region.capturedTaxInDEC[token] = tax * decPrice;
    }

    // Tract level
    for (const tract of Object.values(region.perTract)) {
      const captureRate = tract.keepOwner.captureRate ?? 0;
      for (const [token, rewardsPerHour] of Object.entries(
        tract.resourceRewardsPerHour
      )) {
        const tax = rewardsPerHour * TAX_RATE * captureRate;
        const decPrice = resourcePrices[token] ?? 0;
        tract.capturedTaxInResource[token] = tax;
        tract.capturedTaxInDEC[token] = tax * decPrice;
      }
    }
  }

  return Object.values(result);
}

/** Every region (uid, number, name) for region pickers, from the DB deeds. */
export async function getRegionOptions(): Promise<RegionOption[]> {
  return regionOptionsFromDeeds(await getCachedRegionDataSSR());
}
