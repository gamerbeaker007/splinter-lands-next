import { getDeedWorksiteType, parseLandStatsResources } from "@/lib/filters";
import { DeedComplete } from "@/types/deed";
import { FilterInput } from "@/types/filters";
import {
  titleModifiers,
  TitleTier,
  totemModifiers,
  TotemTier,
} from "@/types/planner";

/**
 * The values the land filter drawer offers, taken from a set of deeds: the
 * whole region data on the server (site-wide options), or a player's own
 * deeds in the browser (`loadPlayerDeedList`), so every player the page can
 * load gets their options, also one the database doesn't hold yet.
 */

const BOOST_EPSILON = 1e-9;
const titleTierOrder: Exclude<TitleTier, "none">[] = [
  "rare",
  "epic",
  "legendary",
];
const totemTierOrder: Exclude<TotemTier, "none">[] = [
  "common",
  "rare",
  "epic",
  "legendary",
];

const titleTierForBoost = (
  boost: number
): Exclude<TitleTier, "none"> | null => {
  for (const tier of titleTierOrder) {
    if (Math.abs(boost - titleModifiers[tier]) <= BOOST_EPSILON) return tier;
  }
  return null;
};

const totemTierForBoost = (
  boost: number
): Exclude<TotemTier, "none"> | null => {
  for (const tier of totemTierOrder) {
    if (Math.abs(boost - totemModifiers[tier]) <= BOOST_EPSILON) return tier;
  }
  return null;
};

export function buildFilterOptions(deeds: DeedComplete[]): FilterInput {
  const values = {
    filter_regions: new Set<number>(),
    filter_tracts: new Set<number>(),
    filter_plots: new Set<number>(),
    filter_rarity: new Set<string>(),
    filter_resources: new Set<string>(),
    filter_worksites: new Set<string>(),
    filter_buildings: new Set<string>(),
    filter_deed_type: new Set<string>(),
    filter_plot_status: new Set<string>(),
    filter_players: new Set<string>(),
    filter_title_tier: new Set<Exclude<TitleTier, "none">>(),
    filter_totem_tier: new Set<Exclude<TotemTier, "none">>(),
  };

  for (const deed of deeds) {
    if (deed.region_number) values.filter_regions.add(deed.region_number);
    if (deed.tract_number != null) values.filter_tracts.add(deed.tract_number);
    if (deed.plot_number != null) values.filter_plots.add(deed.plot_number);
    if (deed.rarity != null) values.filter_rarity.add(deed.rarity);
    const resource =
      deed.resource_symbol ?? parseLandStatsResources(deed.land_stats)[0];
    if (resource) values.filter_resources.add(resource);
    // Building plots belong to the buildings filter, keyed by building_type.
    if (deed.building_type) values.filter_buildings.add(deed.building_type);
    else {
      const worksiteType = getDeedWorksiteType(deed);
      if (worksiteType) values.filter_worksites.add(worksiteType);
    }
    if (deed.deed_type) values.filter_deed_type.add(deed.deed_type);
    if (deed.plot_status) values.filter_plot_status.add(deed.plot_status);
    if (deed.player) values.filter_players.add(deed.player);

    const titleBoost = deed.stakingDetail?.total_title_boost ?? 0;
    const titleTier = titleTierForBoost(titleBoost);
    if (titleTier) values.filter_title_tier.add(titleTier);

    const totemBoost = deed.stakingDetail?.total_totem_boost ?? 0;
    const totemTier = totemTierForBoost(totemBoost);
    if (totemTier) values.filter_totem_tier.add(totemTier);
  }

  return {
    filter_regions: [...values.filter_regions].sort((a, b) => a - b),
    filter_tracts: [...values.filter_tracts].sort((a, b) => a - b),
    filter_plots: [...values.filter_plots].sort((a, b) => a - b),
    filter_rarity: [...values.filter_rarity].sort(),
    filter_resources: [...values.filter_resources].sort(),
    filter_worksites: [...values.filter_worksites].sort(),
    filter_buildings: [...values.filter_buildings].sort(),
    filter_deed_type: [...values.filter_deed_type].sort(),
    filter_plot_status: [...values.filter_plot_status].sort(),
    filter_players: [...values.filter_players].sort(),
    filter_title_tier: titleTierOrder.filter((tier) =>
      values.filter_title_tier.has(tier)
    ),
    filter_totem_tier: totemTierOrder.filter((tier) =>
      values.filter_totem_tier.has(tier)
    ),
  };
}
