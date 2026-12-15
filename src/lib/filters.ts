import { getBiomeModifiersFromStakingDetail } from "@/lib/utils/cardUtil";
import { Deed, WorksiteDetail } from "@/generated/prisma/client";
import {
  buildingConstructionEndMs,
  isBuildingUnderConstruction,
} from "@/lib/shared/buildings/building-staking-rules";
import { DeedComplete } from "@/types/deed";
import type { SplDeed } from "@/types/spl/deeds";
import { FilterInput } from "@/types/filters";
import {
  titleModifiers,
  totemModifiers,
  worksiteTypeOptions,
} from "@/types/planner";
import { SortDirection, SortOptionKey } from "@/types/sorting";

const BOOST_EPSILON = 1e-9;

/**
 * land_stats.resources uses raw names that don't always match the canonical
 * resource symbols (e.g. "ore" → IRON). Aliases live here.
 */
const LAND_STATS_RESOURCE_ALIASES: Record<string, string> = {
  ORE: "IRON",
};

/**
 * Parse deed.land_stats (Json? — may be a string or already an object) into a list
 * of upper-cased resource symbols normalized to canonical names (e.g. "ORE" → "IRON").
 * Returns [] on any parse failure.
 */
export function parseLandStatsResources(landStats: unknown): string[] {
  if (!landStats) return [];
  try {
    const obj =
      typeof landStats === "string" ? JSON.parse(landStats) : landStats;
    const resources = (obj as Record<string, unknown>)?.resources;
    if (Array.isArray(resources)) {
      return resources.map((r) => {
        const upper = String(r).toUpperCase();
        return LAND_STATS_RESOURCE_ALIASES[upper] ?? upper;
      });
    }
  } catch {
    // ignore parse errors
  }
  return [];
}

function isInFilter(
  filter: ReadonlyArray<string | number> | undefined,
  value: unknown
): boolean {
  if (!filter?.length) return true;
  if (typeof value === "string" || typeof value === "number") {
    return filter.includes(value);
  }
  return false;
}

function inRange(
  value: number | null | undefined,
  min?: number | null,
  max?: number | null
): boolean {
  // If both min/max are empty => no filtering
  const hasMin = typeof min === "number";
  const hasMax = typeof max === "number";
  if (!hasMin && !hasMax) return true;

  // If we need to filter but the value is missing, exclude
  if (value == null || Number.isNaN(value)) return false;

  if (hasMin && value < (min as number)) return false;
  if (hasMax && value > (max as number)) return false;
  return true;
}

const KNOWN_WORKSITE_NAMES = new Set<string>(worksiteTypeOptions);

/**
 * The finished worksite on a plot in deed-list data (deeds + detail rows), or
 * null: undeveloped, building, or a construction project still running.
 *
 * `worksiteDetail.worksite_type` is set for every running worksite,
 * KEEP/CASTLE included; empty while a construction project runs.
 *
 * `deed.structure_type` is deliberately not used here: it is also
 * "Construction" or a building name. For a single deed read without detail
 * rows use `getPlotWorksiteType`.
 */
export function getDeedWorksiteType(deed: {
  worksiteDetail?: Pick<WorksiteDetail, "worksite_type"> | null;
}): string | null {
  return deed.worksiteDetail?.worksite_type || null;
}

/**
 * Worksite of a deed read on its own (`/land/deeds/:plotId`, market listings),
 * which carries no worksite detail. Land 2.0 puts the name in
 * `structure_type` — counted only when it names a known worksite on a plot
 * without a building (not "Construction", not a building name).
 */
export function getPlotWorksiteType(
  deed: Pick<SplDeed, "structure_type" | "building_type">
): string | null {
  const structure = deed.structure_type;
  if (structure && !deed.building_type && KNOWN_WORKSITE_NAMES.has(structure))
    return structure;
  return null;
}

/** Resources a deed's terrain decides (land_stats); other worksites ignore it. */
const TERRAIN_RESOURCES = new Set(["GRAIN", "WOOD", "STONE", "IRON"]);

/**
 * Land 1.75 leftover: the deed's `resource_symbol` is a terrain resource its
 * `land_stats` doesn't allow (e.g. GRAIN on a Badlands deed with
 * `land_stats.resources = ["ore"]`). TAX (Keep/Castle) and non-terrain
 * resources (SPS, ESSENCE, research, aura, magical) are never incompatible.
 */
export function isIncompatibleDeedDefinition(
  deed: Pick<Deed, "resource_symbol" | "land_stats">
): boolean {
  const raw = deed.resource_symbol?.toUpperCase();
  if (!raw) return false;
  const symbol = LAND_STATS_RESOURCE_ALIASES[raw] ?? raw;
  if (!TERRAIN_RESOURCES.has(symbol)) return false;
  const allowed = parseLandStatsResources(deed.land_stats);
  return allowed.length > 0 && !allowed.includes(symbol);
}

/**
 * A worksite or a building under construction: SPL marks the deed's
 * `structure_type` "Construction" for both, and the worksite / building
 * detail carries `is_construction` (the only signal on some reads).
 */
function isUnderConstructionPlot(deed: DeedComplete): boolean {
  return (
    deed.structure_type === "Construction" || isBuildingUnderConstruction(deed)
  );
}

export function filterDeeds<T extends DeedComplete>(
  data: T[],
  filters: FilterInput
): T[] {
  return data.filter((deed) => {
    if (!isInFilter(filters.filter_regions, deed.region_number)) return false;
    if (!isInFilter(filters.filter_tracts, deed.tract_number)) return false;
    if (!isInFilter(filters.filter_plots, deed.plot_number)) return false;
    if (!isInFilter(filters.filter_rarity, deed.rarity)) return false;

    const rawResource =
      deed.resource_symbol ?? parseLandStatsResources(deed.land_stats)[0];
    const effectiveResource = rawResource === "ORE" ? "IRON" : rawResource;
    const resourceFilters = filters.filter_resources?.map((resource) =>
      resource === "ORE" ? "IRON" : resource
    );
    if (!isInFilter(resourceFilters, effectiveResource)) return false;

    const worksiteType = getDeedWorksiteType(deed);
    if (!isInFilter(filters.filter_worksites, worksiteType)) return false;
    // SPL's browser deeds carry the type on the joined building detail.
    const buildingType =
      deed.buildingDetail?.building_type ?? deed.building_type;
    if (!isInFilter(filters.filter_buildings, buildingType)) return false;
    if (!isInFilter(filters.filter_deed_type, deed.deed_type)) return false;
    if (!isInFilter(filters.filter_plot_status, deed.plot_status)) return false;
    if (!isInFilter(filters.filter_players, deed.player)) return false;

    if (filters.filter_developed !== undefined) {
      const isDeveloped = Boolean(
        worksiteType || deed.structure_type || buildingType
      );
      if (filters.filter_developed !== isDeveloped) return false;
    }

    if (filters.filter_under_construction !== undefined) {
      const isUnderConstruction = isUnderConstructionPlot(deed);
      if (filters.filter_under_construction !== isUnderConstruction)
        return false;
    }

    if (filters.filter_has_land_ability !== undefined) {
      const hasAnyLandAbilities =
        (deed.stakingDetail?.card_bloodlines_boost ?? 0) > 0 ||
        (deed.stakingDetail?.dec_stake_needed_discount ?? 0) < 0 ||
        (deed.stakingDetail?.grain_food_discount ?? 0) < 0 ||
        (deed.stakingDetail?.lite_food_discount ?? 0) < 0 ||
        (deed.stakingDetail?.card_abilities_boost ?? 0) > 0 ||
        (deed.stakingDetail?.is_energized ?? false) ||
        (deed.stakingDetail?.has_labors_luck ?? false);

      if (filters.filter_has_land_ability !== hasAnyLandAbilities) return false;
    }

    if (filters.filter_has_runi !== undefined) {
      const hasRuni = (deed.stakingDetail?.runi_boost ?? 0) > 0;
      if (filters.filter_has_runi !== hasRuni) return false;
    }

    if (filters.filter_title_tier?.length) {
      const allowedBoosts = filters.filter_title_tier.map(
        (tier) => titleModifiers[tier]
      );
      const totalTitleBoost = deed.stakingDetail?.total_title_boost ?? 0;
      const matchesTitle = allowedBoosts.some(
        (boost) => Math.abs(totalTitleBoost - boost) <= BOOST_EPSILON
      );
      if (!matchesTitle) return false;
    }

    if (filters.filter_totem_tier?.length) {
      const allowedBoosts = filters.filter_totem_tier.map(
        (tier) => totemModifiers[tier]
      );
      const totalTotemBoost = deed.stakingDetail?.total_totem_boost ?? 0;
      const matchesTotem = allowedBoosts.some(
        (boost) => Math.abs(totalTotemBoost - boost) <= BOOST_EPSILON
      );
      if (!matchesTotem) return false;
    }

    if (filters.filter_positive_terrain_elements?.length) {
      const biomeModifiers = getBiomeModifiersFromStakingDetail(
        deed.stakingDetail
      );
      const hasPositiveBoost = filters.filter_positive_terrain_elements.some(
        (element) => (biomeModifiers[element] ?? 0) > 0
      );
      if (!hasPositiveBoost) return false;
    }

    const basePP = deed.stakingDetail?.total_base_pp_after_cap;
    if (
      !inRange(
        basePP,
        filters.filter_base_pp_min ?? null,
        filters.filter_base_pp_max ?? null
      )
    ) {
      return false;
    }

    const boostedPP = deed.stakingDetail?.total_harvest_pp;
    if (
      !inRange(
        boostedPP,
        filters.filter_boosted_pp_min ?? null,
        filters.filter_boosted_pp_max ?? null
      )
    ) {
      return false;
    }

    if (filters.filter_powered && filters.filter_powered !== "all") {
      const isPowered = deed.stakingDetail?.is_powered ?? false;
      if (filters.filter_powered === "powered" && !isPowered) return false;
      if (filters.filter_powered === "unpowered" && isPowered) return false;
    }

    if (filters.filter_workers && filters.filter_workers !== "all") {
      const workerCount = deed.stakingDetail?.worker_count ?? 0;
      const maxWorkers = deed.stakingDetail?.max_workers_allowed ?? 0;
      if (filters.filter_workers === "hasWorkers" && workerCount === 0)
        return false;
      if (
        filters.filter_workers === "hasEmptySlots" &&
        workerCount >= maxWorkers
      )
        return false;
      if (filters.filter_workers === "fullyEmpty" && workerCount !== 0)
        return false;
    }

    return true;
  });
}

export function sortDeeds(
  deeds: DeedComplete[],
  sorting?: { key: SortOptionKey; direction: SortDirection }
): DeedComplete[] {
  if (!sorting) return deeds;

  return deeds.sort((a, b) => {
    const aVal = getSortValue(a, sorting.key);
    const bVal = getSortValue(b, sorting.key);

    // nulls at end
    if (aVal == null) return 1;
    if (bVal == null) return -1;

    if (typeof aVal === "string" && typeof bVal === "string") {
      return sorting.direction === "asc"
        ? aVal.localeCompare(bVal)
        : bVal.localeCompare(aVal);
    }

    return sorting.direction === "asc"
      ? (aVal as number) - (bVal as number)
      : (bVal as number) - (aVal as number);
  });
}

function getSortValue(
  deed: DeedComplete,
  key: SortOptionKey
): string | number | undefined {
  switch (key) {
    case "regionNumber":
      return deed.region_number!;
    case "tractNumber":
      return deed.tract_number!;
    case "plotNumber":
      return deed.plot_number!;
    case "basePP":
      return deed.stakingDetail?.total_base_pp_after_cap ?? 0;
    case "boostedPP":
      return deed.stakingDetail?.total_harvest_pp ?? 0;
    case "percentComplete":
      return deed.progressInfo?.percentageDone ?? 0;
    case "netDEC":
      return deed.productionInfo?.netDEC ?? 0;
    case "projectedEnd": {
      // Only sort by projected end while a worksite or building is under
      // construction.
      if (!isUnderConstructionPlot(deed)) return undefined;
      return buildingConstructionEndMs(deed, null) ?? undefined;
    }
    default:
      return undefined;
  }
}
