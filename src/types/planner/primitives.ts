import { Resource } from "@/constants/resource/resource";
import {
  bountiful_aura_icon_url,
  bountiful_grain_icon_url,
  bountiful_iron_icon_url,
  bountiful_stone_icon_url,
  bountiful_wood_icon_url,
  card_rarity_common_icon_url,
  card_rarity_epic_icon_url,
  card_rarity_legendary_icon_url,
  card_rarity_rare_icon_url,
  land_aura_lab_icon_url,
  land_castle_icon_url,
  land_grain_farm_icon_url,
  land_keep_icon_url,
  land_logging_camp_icon_url,
  land_ore_mine_icon_url,
  land_quarry_icon_url,
  land_research_hut_icon_url,
  land_shard_mine_icon_url,
  land_worksite_select_aura_icon_url,
  land_worksite_select_grain_icon_url,
  land_worksite_select_iron_icon_url,
  land_worksite_select_research_icon_url,
  land_worksite_select_sps_icon_url,
  land_worksite_select_stone_icon_url,
  land_worksite_select_wood_icon_url,
  resource_essence_icon_url,
} from "@/lib/shared/statics_icon_urls";
import {
  buildingImageSrc,
  worksites as buildingWorksites,
} from "@/lib/shared/buildings/building-data";
import { CardSetNameLandValid } from "../editions";
import { PlotPlannerData } from "./domain";

export const plotRarityOptions = [
  "common",
  "rare",
  "epic",
  "legendary",
  "mythic",
];
export const plotRarityModifiers: Record<PlotRarity, number> = {
  common: 0,
  rare: 0.1,
  epic: 0.4,
  legendary: 1,
  mythic: 0,
};
export type PlotRarity = (typeof plotRarityOptions)[number];

export const cardRarityOptions = ["common", "rare", "epic", "legendary"];
export type CardRarity = (typeof cardRarityOptions)[number];

export type TotemRarity = (typeof cardRarityOptions)[number]; //same as card rarity

export const RarityColor: Record<CardRarity, string> = {
  common: "#9e9e9e",
  rare: "#42a5f5",
  epic: "#ab47bc",
  legendary: "#fdd835",
};

export const cardIconMap: Record<CardRarity, string> = {
  common: card_rarity_common_icon_url,
  rare: card_rarity_rare_icon_url,
  epic: card_rarity_epic_icon_url,
  legendary: card_rarity_legendary_icon_url,
};

export const plotStatusOptions = ["natural", "magical", "occupied", "kingdom"];
export type PlotStatus = (typeof plotStatusOptions)[number];

export const magicTypeOptions = [
  "fire",
  "water",
  "life",
  "death",
  "earth",
  "dragon",
];
export type MagicType = (typeof magicTypeOptions)[number];

export const deedTypeOptions = [
  "badlands",
  "bog",
  "caldera",
  "canyon",
  "desert",
  "forest",
  "hills",
  "jungle",
  "lake",
  "mountain",
  "plains",
  "river",
  "swamp",
  "tundra",
];
export type DeedType = (typeof deedTypeOptions)[number];

//source: https://discord.com/channels/447924793048825866/1248769576586580070/1408441757217329345
export const TERRAIN_ALLOWED: Record<string, string[]> = {
  badlands: ["death", "fire", "water"],
  bog: ["water", "death", "dragon"],
  caldera: ["dragon", "fire", "life"],
  canyon: ["fire", "dragon", "death"],
  desert: ["death", "fire", "earth"],
  forest: ["earth", "life", "fire"],
  hills: ["dragon", "life", "earth"],
  jungle: ["life", "earth", "fire"],
  lake: ["water", "earth", "life"],
  mountain: ["fire", "death", "life"],
  plains: ["life", "dragon", "fire"],
  river: ["earth", "water", "life"],
  swamp: ["death", "water", "earth"],
  tundra: ["water", "earth", "life"],
};

export const cardElementOptions = [
  "fire",
  "water",
  "life",
  "death",
  "earth",
  "dragon",
  "neutral",
];

export const cardElementColorMap: Record<string, CardElement> = {
  red: "fire",
  blue: "water",
  white: "life",
  black: "death",
  green: "earth",
  gold: "dragon",
  gray: "neutral",
};

export type CardElement = (typeof cardElementOptions)[number];

export const titleOptions = ["none", "rare", "epic", "legendary"];
export const titleModifiers: Record<TitleTier, number> = {
  none: 0,
  rare: 0.1,
  epic: 0.25,
  legendary: 0.5,
};
export type TitleTier = (typeof titleOptions)[number];

export const totemOptions = ["none", "common", "rare", "epic", "legendary"];
export const totemModifiers: Record<TotemTier, number> = {
  none: 0,
  common: 0.1,
  rare: 0.25,
  epic: 0.5,
  legendary: 1,
};
export type TotemTier = (typeof totemOptions)[number];

export const runiOptions = ["none", "regular", "gold"];
export const runiModifiers: Record<RuniTier, number> = {
  none: 0,
  regular: 1,
  gold: 1,
};
export type RuniTier = (typeof runiOptions)[number];

// Runi flat base PP bonus
export const RUNI_FLAT_ADD: Record<PlotPlannerData["runi"], number> = {
  none: 0,
  regular: 1500, // +1.5k base PP
  gold: 10000, // +10k base PP
};

export const cardSetModifiers: Record<CardSetNameLandValid, number> = {
  alpha: 10,
  beta: 5,
  untamed: 2,
  chaos: 1,
  rebellion: 0.5,
  conclave: 0.5,
  land: 1,
};

export const cardFoilOptions = [
  "regular",
  "gold",
  "gold arcane",
  "black",
  "black arcane",
];
export type CardFoil = (typeof cardFoilOptions)[number];

export const cardFoilModifiers: Record<CardFoil, number> = {
  regular: 1,
  gold: 1,
  "gold arcane": 1,
  black: 5,
  "black arcane": 5,
};

export const cardFoilModifiersLandCard: Record<CardFoil, number> = {
  regular: 2,
  gold: 1.25,
  "gold arcane": 1.25,
  black: 2.5,
  "black arcane": 2.5,
};

export const cardFoilSuffixMap: Record<CardFoil, string> = {
  regular: "",
  gold: "_gold",
  "gold arcane": "_gold",
  black: "_blk",
  "black arcane": "_blk",
};

export const basePPMax: Record<CardRarity, Record<CardFoil, number>> = {
  common: { regular: 1000, gold: 2000 },
  rare: { regular: 1100, gold: 4000 },
  epic: { regular: 1250, gold: 6000 },
  legendary: { regular: 1500, gold: 10000 },
};

export const TERRAIN_BONUS: Record<
  DeedType,
  Partial<Record<CardElement, number>>
> = {
  badlands: { fire: 0.1, life: -0.5, death: 0.1, earth: -0.5 },
  bog: { fire: -0.5, water: 0.1, life: -0.5, death: 0.1 },
  caldera: { fire: 0.1, death: -0.5, earth: -0.5, dragon: 0.1 },
  canyon: {
    fire: 0.1,
    water: -0.5,
    life: -0.5,
    death: 0.1,
    earth: -0.5,
    dragon: 0.1,
  },
  desert: { fire: 0.1, water: -0.5, life: -0.5, dragon: 0.1 },
  forest: { life: 0.1, death: -0.5, earth: 0.1, dragon: -0.5 },
  hills: { water: -0.5, life: 0.1, death: -0.5, dragon: 0.1 },
  jungle: { life: 0.1, death: -0.5, earth: 0.1, dragon: -0.5 },
  lake: { fire: -0.5, water: 0.1, earth: 0.1, dragon: -0.5 },
  mountain: { fire: 0.1, water: -0.5, death: 0.1, earth: -0.5 },
  plains: { water: -0.5, life: 0.1, earth: -0.5, dragon: 0.1 },
  river: { fire: -0.5, water: 0.1, earth: 0.1, dragon: -0.5 },
  swamp: { fire: -0.5, water: 0.1, life: -0.5, death: 0.1 },
  tundra: {
    fire: -0.5,
    water: 0.1,
    life: 0.1,
    death: -0.5,
    earth: 0.1,
    dragon: -0.5,
  },
};

/** Terrain production modifier for a single element on a deed (0 if none). */
export function terrainBonusPct(
  terrain: DeedType | null | undefined,
  element: CardElement
): number {
  if (!terrain) return 0;
  return TERRAIN_BONUS[terrain]?.[element] ?? 0;
}

/**
 * Terrain modifier for a card, taking the BEST of its primary and (optional)
 * secondary element. Dual-element cards benefit from whichever of their
 * elements the terrain favours most (or penalises least), matching how
 * Splinterlands applies the terrain bonus.
 */
export function bestTerrainBonusPct(
  terrain: DeedType | null | undefined,
  element: CardElement,
  secondaryElement?: CardElement | null
): number {
  const primary = terrainBonusPct(terrain, element);
  if (!secondaryElement || secondaryElement === element) return primary;
  return Math.max(primary, terrainBonusPct(terrain, secondaryElement));
}

/** Any worksite name (`worksiteTypeOptions` lists the known ones). */
export type WorksiteType = string;

/**
 * Magical worksites, and the Outpost. Each one only exists on one kind of
 * plot: a magical plot of its element, or (Outpost) an occupied plot. Their
 * construction op follows SPL's `worksite_<resource>_construction` naming.
 */
export const MAGICAL_WORKSITES: readonly {
  name: string;
  resource: string;
  plot_status: "magical" | "occupied";
  magic_type?: string;
}[] = [
  {
    name: "Sky Nimbus",
    resource: "VIRTULIUM",
    plot_status: "magical",
    magic_type: "life",
  },
  {
    name: "Botanical Garden",
    resource: "SEED",
    plot_status: "magical",
    magic_type: "earth",
  },
  {
    name: "Ember Forge",
    resource: "SPARKSTONE",
    plot_status: "magical",
    magic_type: "fire",
  },
  {
    name: "Storm Voltaic",
    resource: "STORM",
    plot_status: "magical",
    magic_type: "water",
  },
  {
    name: "Shadow Siphon",
    resource: "SOUL",
    plot_status: "magical",
    magic_type: "death",
  },
  {
    name: "Weyr Pylon",
    resource: "HELIO",
    plot_status: "magical",
    magic_type: "dragon",
  },
  { name: "Outpost", resource: "ESSENCE", plot_status: "occupied" },
];

/**
 * Every known worksite, in display order: the regular ones, Keep/Castle, then
 * the magical worksites and the Outpost. Narrower lists are derived from it;
 * what a plot allows is decided by `isPlannerWorksiteAllowed` /
 * `isWorksiteStaticallyAllowed`.
 */
export const worksiteTypeOptions: WorksiteType[] = [
  "Grain Farm",
  "Logging Camp",
  "Ore Mine",
  "Quarry",
  "Research Hut",
  "Aura Lab",
  "Shard Mine",
  "KEEP",
  "CASTLE",
  ...MAGICAL_WORKSITES.map((w) => w.name),
];

/**
 * Research Hut and Aura Lab are no longer worksites (research and aura come
 * from buildings); old deeds may still show them, but nothing can build them.
 */
export const RETIRED_WORKSITES: readonly WorksiteType[] = [
  "Research Hut",
  "Aura Lab",
];

/** Worksites the planner can simulate: every one that isn't retired. */
export const plannerWorksiteTypeOptions: WorksiteType[] =
  worksiteTypeOptions.filter((w) => !RETIRED_WORKSITES.includes(w));

export function isPlannerWorksite(worksite: string): boolean {
  return plannerWorksiteTypeOptions.includes(worksite);
}

const magicalWorksiteImage = (name: string) => {
  const worksite = buildingWorksites.find((w) => w.name === name);
  return worksite ? buildingImageSrc(worksite.image) : undefined;
};

export const resourceWorksiteMap: Record<
  WorksiteType,
  Exclude<Resource, "VOUCHER" | "DEC">
> = {
  "Grain Farm": "GRAIN",
  "Logging Camp": "WOOD",
  "Ore Mine": "IRON",
  Quarry: "STONE",
  "Research Hut": "RESEARCH",
  "Aura Lab": "AURA",
  "Shard Mine": "SPS",
  KEEP: "TAX",
  CASTLE: "TAX",
  ...Object.fromEntries(
    MAGICAL_WORKSITES.map(({ name, resource }) => [
      name,
      resource as Exclude<Resource, "VOUCHER" | "DEC">,
    ])
  ),
};

export const worksiteIconMap: Record<WorksiteType, string> = {
  "Grain Farm": land_grain_farm_icon_url,
  "Logging Camp": land_logging_camp_icon_url,
  "Ore Mine": land_ore_mine_icon_url,
  Quarry: land_quarry_icon_url,
  "Research Hut": land_research_hut_icon_url,
  "Aura Lab": land_aura_lab_icon_url,
  "Shard Mine": land_shard_mine_icon_url,
  KEEP: land_keep_icon_url,
  CASTLE: land_castle_icon_url,
  ...Object.fromEntries(
    MAGICAL_WORKSITES.flatMap(({ name }) => {
      const image = magicalWorksiteImage(name);
      return image ? [[name, image]] : [];
    })
  ),
};

export const allowedTerrainsByWorksite: Partial<
  Record<WorksiteType, DeedType[]>
> = {
  "Grain Farm": ["plains", "river", "bog", "lake"],
  "Logging Camp": ["swamp", "forest", "tundra", "jungle"],
  Quarry: ["desert", "canyon", "hills"],
  "Ore Mine": ["mountain", "badlands", "caldera"],
  // not restricting these by terrain per spec:
  "Research Hut": undefined,
  "Aura Lab": undefined,
  "Shard Mine": undefined,
  // CASTLE/KEEP handled via plotStatus rule below
  CASTLE: undefined,
  KEEP: undefined,
};

const FORTS: readonly WorksiteType[] = ["CASTLE", "KEEP"];

/**
 * Can the planner put this worksite on a plot like this? Forts only on kingdom
 * plots (and nothing else there), a magical worksite only on a magical plot of
 * its element, the Outpost only on an occupied plot, the rest by terrain.
 */
export function isPlannerWorksiteAllowed(
  worksite: WorksiteType,
  deedType: DeedType,
  plotStatus: PlotStatus,
  magicType?: string | null
): boolean {
  if (!isPlannerWorksite(worksite)) return false;
  if (FORTS.includes(worksite)) return plotStatus === "kingdom";
  if (plotStatus === "kingdom") return false;
  const magical = MAGICAL_WORKSITES.find((w) => w.name === worksite);
  if (magical) {
    return (
      plotStatus === magical.plot_status &&
      (!magical.magic_type || magicType?.toLowerCase() === magical.magic_type)
    );
  }
  const terrains = allowedTerrainsByWorksite[worksite];
  return !terrains || terrains.includes(deedType);
}

export const deedResourceBoostRules: Partial<
  Record<PlotStatus, WorksiteType[]>
> = {
  occupied: ["Shard Mine"],
};

/** Maps WorksiteType to the Hive custom_json op name used for construction. */
export const worksiteConstructionOpName: Partial<Record<WorksiteType, string>> =
  {
    "Grain Farm": "worksite_grain_construction",
    "Logging Camp": "worksite_wood_construction",
    "Ore Mine": "worksite_iron_construction",
    Quarry: "worksite_stone_construction",
    "Research Hut": "worksite_research_construction",
    "Aura Lab": "worksite_aura_construction",
    "Shard Mine": "worksite_sps_construction",
    ...Object.fromEntries(
      MAGICAL_WORKSITES.map(({ name, resource }) => [
        name,
        `worksite_${resource.toLowerCase()}_construction`,
      ])
    ),
  };

/** Icon map for the worksite-selection buttons (picker UI). */
export const worksiteSelectIconMap: Partial<Record<WorksiteType, string>> = {
  "Grain Farm": land_worksite_select_grain_icon_url,
  "Logging Camp": land_worksite_select_wood_icon_url,
  "Ore Mine": land_worksite_select_iron_icon_url,
  Quarry: land_worksite_select_stone_icon_url,
  "Research Hut": land_worksite_select_research_icon_url,
  "Aura Lab": land_worksite_select_aura_icon_url,
  "Shard Mine": land_worksite_select_sps_icon_url,
  ...Object.fromEntries(
    MAGICAL_WORKSITES.map(({ name }) => [name, magicalWorksiteImage(name)])
  ),
};

export type CardBloodline = string;

export const bountifulResourceIconMap: Partial<Record<string, string>> = {
  GRAIN: bountiful_grain_icon_url,
  WOOD: bountiful_wood_icon_url,
  IRON: bountiful_iron_icon_url,
  STONE: bountiful_stone_icon_url,
  AURA: bountiful_aura_icon_url,
  ESSENCE: resource_essence_icon_url,
};
