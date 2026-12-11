import {
  cinder_icon_url,
  dec_icon_url,
  land_aura_lab_icon_url,
  land_castle_icon_url,
  land_common_totem_icon_url,
  land_epic_totem_icon_url,
  land_grain_farm_icon_url,
  land_hammer_icon_url,
  land_keep_icon_url,
  land_legendary_totem_icon_url,
  land_logging_camp_icon_url,
  land_ore_mine_icon_url,
  land_quarry_icon_url,
  land_rare_totem_icon_url,
  land_research_hut_icon_url,
  land_runi_gold_icon_url,
  land_runi_power_core_icon_url,
  land_runi_regular_icon_url,
  land_shard_mine_icon_url,
  land_title_epic_icon_url,
  land_title_legendary_icon_url,
  land_title_rare_icon_url,
  land_under_construction_icon_url,
  resource_auction_mark_icon_url,
  resource_aura_icon_url,
  resource_capacity_flux_icon_url,
  resource_copper_icon_url,
  resource_essence_icon_url,
  resource_fortune_ticket_icon_url,
  resource_grain_icon_url,
  resource_helio_icon_url,
  resource_iron_icon_url,
  resource_ore_icon_url,
  resource_lustrous_potion_icon_url,
  resource_midnight_potion_icon_url,
  resource_polymorph_potion_icon_url,
  resource_research_icon_url,
  resource_rhodium_icon_url,
  resource_seed_icon_url,
  resource_soul_icon_url,
  resource_sparkstone_icon_url,
  resource_stone_icon_url,
  resource_storm_icon_url,
  resource_tax_icon_url,
  resource_tin_icon_url,
  resource_trifoil_icon_url,
  resource_unbinding_common_icon_url,
  resource_unbinding_epic_icon_url,
  resource_unbinding_legendary_icon_url,
  resource_unbinding_rare_icon_url,
  resource_voucher_icon_url,
  resource_vanadium_icon_url,
  resource_virtulium_icon_url,
  resource_wagon_kit_icon_url,
  resource_wood_icon_url,
  sps_icon_url,
  title_burninator_icon_url,
  title_dawnbringer_icon_url,
  title_defiant_icon_url,
  title_emissary_icon_url,
  title_explorer_icon_url,
  title_fable_scout_icon_url,
  title_gambler_icon_url,
  title_grandmaster_icon_url,
  title_high_roller_icon_url,
  title_incinerator_icon_url,
  title_legionnaire_icon_url,
  title_myth_hunter_icon_url,
  title_praetorian_icon_url,
  title_proven_icon_url,
  title_rebel_icon_url,
  title_renowned_icon_url,
  title_saga_seeker_icon_url,
  title_scorcher_icon_url,
  title_tower_mage_icon_url,
  title_untamed_icon_url,
  title_veteran_icon_url,
  title_watcher_icon_url,
} from "@/lib/shared/statics_icon_urls";
import { RuniTier, TitleTier, TotemTier } from "@/types/planner";

export const DEFAULT_GRAIN_COST = 0.01;

export interface ResourceRecipeItem {
  qty: number;
  symbol: string;
}

export const DEFAULT_RECIPE: ResourceRecipeItem[] = [
  { symbol: "WOOD", qty: 0.005 },
  { symbol: "STONE", qty: 0.002 },
];

export const recipeMap: Record<string, ResourceRecipeItem[]> = {
  SPS: DEFAULT_RECIPE,
};

// https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/structures-and-resources/worksites/production-rates
export const WORKSITE_MINT_RATES: Record<string, number> = {
  GRAIN: 0.02,
  WOOD: 0.005,
  STONE: 0.002,
  ORE: 0.0005,
  VIRTULIUM: 0.001,
  SEED: 0.001,
  SPARKSTONE: 0.001,
  STORM: 0.001,
  SOUL: 0.001,
  HELIO: 0.001,
  ESSENCE: 0.0001,
  TRIFOIL: 0.0001,
};

/**
 * TRIFOIL per boosted PP per hour on a keep / castle (a castle mints double).
 * Matches rewards_per_hour / total_harvest_pp of every keep and castle.
 */
export const MYTHIC_TRIFOIL_RATES: Record<string, number> = {
  KEEP: WORKSITE_MINT_RATES.TRIFOIL,
  CASTLE: 2 * WORKSITE_MINT_RATES.TRIFOIL,
};

export const BASE_RESOURCES = Object.keys(WORKSITE_MINT_RATES);
export const ORE_RESOURCES = ["IRON", "TIN", "COPPER", "RHODIUM", "VANADIUM"];
/**
 * Typical share of each ore in a mixed-ore harvest (sums to 1). Midpoints of
 * the gitbook mining table, matched to confirmed harvests (2026-11-30/12-01).
 * https://splinterlands.gitbook.io/phase-2-the-secret-of-praetoria/plot-and-resource-management/production-from-worksites/mining-ores
 */
export const ORE_TYPICAL_SHARE: Record<string, number> = {
  IRON: 0.58,
  TIN: 0.25,
  COPPER: 0.1,
  RHODIUM: 0.05,
  VANADIUM: 0.02,
};
// ORE is an estimate; only the individual ores exist in regional inventories.
export const REGIONAL_RESOURCES = BASE_RESOURCES.flatMap((resource) =>
  resource === "ORE" ? ORE_RESOURCES : [resource]
);
export const PRODUCING_RESOURCES = [...BASE_RESOURCES, "SPS"];
/**
 * Resources production is accounted in (player region overview, nightly player
 * production): ORE is split into the individual ores, estimated per plot, which
 * also covers the IRON the SPS recipe uses. The mixed ORE total is recorded
 * alongside but has no DEC value.
 */
export const ACCOUNTING_RESOURCES = [...REGIONAL_RESOURCES, "SPS"];
/**
 * Resources Keeps and Castles collect tax on: everything accounted except
 * TRIFOIL, which the Keep/Castle mints itself and is never taxed.
 */
export const TAXED_RESOURCES = ACCOUNTING_RESOURCES.filter(
  (resource) => resource !== "TRIFOIL"
);

export const RESOURCE_COLOR_MAP: Record<string, string> = {
  GRAIN: "orange",
  IRON: "olive",
  ORE: "olive",
  TIN: "silver",
  COPPER: "chocolate",
  RHODIUM: "lightcoral",
  VANADIUM: "darkcyan",
  TRIFOIL: "limegreen",
  RESEARCH: "lightblue",
  SPS: "yellow",
  STONE: "gray",
  WOOD: "saddlebrown",
  AURA: "mediumorchid",
  SEED: "forestgreen",
  ESSENCE: "teal",
  STORM: "dodgerblue",
  SOUL: "slateblue",
  SPARKSTONE: "orangered",
  VIRTULIUM: "goldenrod",
  HELIO: "hotpink",
  TAX: "purple",
  "TAX CASTLE": "purple",
  "TAX KEEP": "lightsalmon",
};

export const DEFAULT_ORDER_RESOURCES = [
  ...PRODUCING_RESOURCES,
  "TAX",
  "TAX CASTLE",
  "TAX KEEP",
  "",
];

export const RESOURCE_ICON_MAP: Record<string, string> = {
  GRAIN: resource_grain_icon_url,
  STONE: resource_stone_icon_url,
  WOOD: resource_wood_icon_url,
  ORE: resource_ore_icon_url,
  IRON: resource_iron_icon_url,
  TIN: resource_tin_icon_url,
  COPPER: resource_copper_icon_url,
  RHODIUM: resource_rhodium_icon_url,
  VANADIUM: resource_vanadium_icon_url,
  VIRTULIUM: resource_virtulium_icon_url,
  SEED: resource_seed_icon_url,
  SPARKSTONE: resource_sparkstone_icon_url,
  STORM: resource_storm_icon_url,
  SOUL: resource_soul_icon_url,
  HELIO: resource_helio_icon_url,
  ESSENCE: resource_essence_icon_url,
  TRIFOIL: resource_trifoil_icon_url,
  SPS: sps_icon_url,
  RESEARCH: resource_research_icon_url,
  RESEARCHP: resource_research_icon_url,
  VOUCHER: resource_voucher_icon_url,
  AURA: resource_aura_icon_url,
  TAX: resource_tax_icon_url,
  DEC: dec_icon_url,
  PP: land_hammer_icon_url,
  WAGONKIT: resource_wagon_kit_icon_url,
  AM: resource_auction_mark_icon_url,
  FT: resource_fortune_ticket_icon_url,
  MIDNIGHTPOT: resource_midnight_potion_icon_url,
  UNBIND_CA_C: resource_unbinding_common_icon_url,
  UNBIND_CA_R: resource_unbinding_rare_icon_url,
  UNBIND_CA_E: resource_unbinding_epic_icon_url,
  UNBIND_CA_L: resource_unbinding_legendary_icon_url,
  CINDER: cinder_icon_url,
  FLUX: resource_capacity_flux_icon_url,
  LUSTROUS: resource_lustrous_potion_icon_url,
  POLYMORPH: resource_polymorph_potion_icon_url,
  "": land_hammer_icon_url,
};

/**
 * The trade hub fee: the one place it is defined. Every swap and every land
 * resource transfer (between your own regions or to another player) pays it.
 */
export const TRADE_HUB_FEE_RATE = 0.05;
/**
 * First day (UTC, YYYY-MM-DD) SPL charges TRADE_HUB_FEE_RATE. Before it the fee
 * was PREVIOUS_TRADE_HUB_FEE_RATE. Keep it equal to the cutoff in the
 * resource_hub_metrics.burned_dec backfill (migration
 * 20261130153000_worker_land_api_update).
 */
export const TRADE_HUB_FEE_CHANGE_DATE = "2026-12-15";
/** The trade hub fee before TRADE_HUB_FEE_CHANGE_DATE. */
export const PREVIOUS_TRADE_HUB_FEE_RATE = 0.1;
/**
 * The trade hub fee rate that applied on a date, for historical records
 * (`date` as YYYY-MM-DD or a Date, compared in UTC).
 */
export function tradeHubFeeRateOn(date: string | Date): number {
  const day =
    typeof date === "string"
      ? date.slice(0, 10)
      : date.toISOString().slice(0, 10);
  return day < TRADE_HUB_FEE_CHANGE_DATE
    ? PREVIOUS_TRADE_HUB_FEE_RATE
    : TRADE_HUB_FEE_RATE;
}
/** The fee as a percentage for labels (5). */
export const TRADE_HUB_FEE_PCT = TRADE_HUB_FEE_RATE * 100;
/** Multiplier for what is left after the fee (0.95). */
export const TRADE_HUB_FEE = 1 - TRADE_HUB_FEE_RATE;
// Per-hop fee multiplier for 2-hop swaps (resource → DEC → resource): each hop
// pays half the fee, so both hops together cost about one fee
// (0.975 * 0.975 ≈ 0.9506).
export const TRADE_HUB_FEE_PER_HOP = 1 - TRADE_HUB_FEE_RATE / 2;
/** Per-hop fee as a percentage for labels (2.5). */
export const TRADE_HUB_FEE_PER_HOP_PCT = TRADE_HUB_FEE_PCT / 2;
// Half of the fee is burnt, the other half goes to the pool shareholders.
// The worker stores the burn per day (resource_hub_metrics.burned_dec), so a
// later fee change never rewrites the history.
export const TRADE_HUB_BURN_RATE = TRADE_HUB_FEE_RATE / 2;
/** Burnt share as a percentage for labels (2.5). */
export const TRADE_HUB_BURN_PCT = TRADE_HUB_FEE_PCT / 2;
export const TAX_RATE = 0.1;

export const worksiteTypeMapping: Record<string, string> = {
  "Grain Farm": land_grain_farm_icon_url,
  "Logging Camp": land_logging_camp_icon_url,
  "Ore Mine": land_ore_mine_icon_url,
  Quarry: land_quarry_icon_url,
  "Research Hut": land_research_hut_icon_url,
  "Aura Lab": land_aura_lab_icon_url,
  "Shard Mine": land_shard_mine_icon_url,
  KEEP: land_keep_icon_url,
  CASTLE: land_castle_icon_url,
  Undeveloped: land_under_construction_icon_url,
};

export const totemIconMap: Record<Exclude<TotemTier, "none">, string> = {
  common: land_common_totem_icon_url,
  rare: land_rare_totem_icon_url,
  epic: land_epic_totem_icon_url,
  legendary: land_legendary_totem_icon_url,
};

export const titleIconMap: Record<Exclude<TitleTier, "none">, string> = {
  rare: land_title_rare_icon_url,
  epic: land_title_epic_icon_url,
  legendary: land_title_legendary_icon_url,
};

export const titleIconMapOnTitle: Record<string, string> = {
  untamed: title_untamed_icon_url,
  praetorian: title_praetorian_icon_url,
  explorer: title_explorer_icon_url,
  grandmaster: title_grandmaster_icon_url,
  legionnaire: title_legionnaire_icon_url,
  watcher: title_watcher_icon_url,
  gambler: title_gambler_icon_url,
  high_roller: title_high_roller_icon_url,
  burninator: title_burninator_icon_url,
  incinerator: title_incinerator_icon_url,
  scorcher: title_scorcher_icon_url,
  rebel: title_rebel_icon_url,
  defiant: title_defiant_icon_url,
  dawnbringer: title_dawnbringer_icon_url,
  tower_mage: title_tower_mage_icon_url,
  renowned: title_renowned_icon_url,
  veteran: title_veteran_icon_url,
  proven: title_proven_icon_url,
  myth_hunter: title_myth_hunter_icon_url,
  fable_scout: title_fable_scout_icon_url,
  saga_seeker: title_saga_seeker_icon_url,
  emissary: title_emissary_icon_url,
};

export const runiIconMap: Record<RuniTier, string> = {
  none: land_runi_power_core_icon_url,
  regular: land_runi_regular_icon_url,
  gold: land_runi_gold_icon_url,
};
