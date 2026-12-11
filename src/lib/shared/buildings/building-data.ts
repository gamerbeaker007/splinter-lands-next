import {
  BUILDING_ASSET_URLS,
  land_castle_icon_url,
  land_keep_icon_url,
  land_shard_mine_icon_url,
  resource_research_icon_url,
  resource_voucher_icon_url,
  sps_icon_url,
} from "@/lib/shared/statics_icon_urls";

export const buildingImageSrc = (filename: string) =>
  filename.startsWith("https://")
    ? filename
    : (BUILDING_ASSET_URLS[filename] ?? `/images/buildings/${filename}`);

/** Buildings the app knows, keyed by the API `shorthand`. Numbers come from the API (building-catalog.ts). */
export const buildingDefinitions = [
  { id: "mill", shorthand: "mill", name: "Mill", image: "mill.webp" },
  {
    id: "sawmill",
    shorthand: "sawmill",
    name: "Sawmill",
    image: "sawmill.webp",
  },
  {
    id: "blast-furnace",
    shorthand: "furnace",
    name: "Blast Furnace",
    image: "blast_furnace.webp",
  },
  {
    id: "foundry",
    shorthand: "foundry",
    name: "Foundry",
    image: "foundry.webp",
  },
  {
    id: "aura-lab",
    shorthand: "aura",
    name: "Aura Lab",
    image: "aura_lab.webp",
  },
  {
    id: "runology-tower",
    shorthand: "tower",
    name: "Runology Tower",
    image: "runology_tower.webp",
  },
  {
    id: "artifice-assembly",
    shorthand: "assembly",
    name: "Artifice Assembly",
    image: "artifice_assembly.webp",
  },
  {
    id: "arcane-dispensary",
    shorthand: "dispensary",
    name: "Arcane Dispensary",
    image: "arcane_dispensary.webp",
  },
] as const;

export type BuildingId = (typeof buildingDefinitions)[number]["id"];

export const affinities = [
  {
    id: "life",
    name: "Life",
    terrains: "Plains, Hills",
    /** API biome names; the first is used to read this affinity's costs. */
    biomes: ["Plains", "Hills"],
    food: "Lathemeal",
    foodSymbol: "LATHEMEAL",
    stone: "Quartz",
    stoneSymbol: "QUARTZ",
    magicalResource: "Virtulium",
  },
  {
    id: "earth",
    name: "Earth",
    terrains: "Forest, Jungle",
    biomes: ["Forest", "Jungle"],
    food: "Elana Bread",
    foodSymbol: "BREAD",
    stone: "Limestone",
    stoneSymbol: "LIMESTONE",
    magicalResource: "Ulana Seeds",
  },
  {
    id: "fire",
    name: "Fire",
    terrains: "Mountain, Badlands",
    biomes: ["Mountain", "Badlands"],
    food: "Froxmash",
    foodSymbol: "FROXMASH",
    stone: "Granite",
    stoneSymbol: "GRANITE",
    magicalResource: "Sparkstone",
  },
  {
    id: "water",
    name: "Water",
    terrains: "River, Lake",
    biomes: ["River", "Lake"],
    food: "Wrul Stew",
    foodSymbol: "STEW",
    stone: "Sandstone",
    stoneSymbol: "SANDSTONE",
    magicalResource: "Bottled Storms",
  },
  {
    id: "death",
    name: "Death",
    terrains: "Swamp, Bog",
    biomes: ["Swamp", "Bog"],
    food: "Dekku Pie",
    foodSymbol: "PIE",
    stone: "Hematite",
    stoneSymbol: "HEMATITE",
    magicalResource: "Reclaimed Souls",
  },
  {
    id: "dragon",
    name: "Dragon",
    terrains: "Desert, Caldera",
    biomes: ["Desert", "Caldera"],
    food: "Dreidak Bites",
    foodSymbol: "DREIDAK",
    stone: "Obsidian",
    stoneSymbol: "OBSIDIAN",
    magicalResource: "Heliostones",
  },
  {
    id: "neutral",
    name: "Neutral",
    terrains: "Tundra, Canyon",
    biomes: ["Tundra", "Canyon"],
    food: "Karn Mix",
    foodSymbol: "KARNMIX",
    stone: "Basalt",
    stoneSymbol: "BASALT",
    magicalResource: null,
  },
] as const;

export type AffinityId = (typeof affinities)[number]["id"];
export type Affinity = (typeof affinities)[number];

/**
 * The affinity of a plot by its terrain (deed type, "River" → water), which
 * decides the elemental food its work orders take (`foodSymbol`, SPL's
 * `food_symbol` per biome) and the stone used in construction costs
 * (`stoneSymbol`). Artifice Assembly work orders also use the affinity stone.
 * Null when unknown.
 */
export function affinityOfTerrain(
  deedType: string | null | undefined
): Affinity | null {
  const terrain = deedType?.trim().toLowerCase();
  if (!terrain) return null;
  return (
    affinities.find((a) =>
      a.biomes.some((biome) => biome.toLowerCase() === terrain)
    ) ?? null
  );
}

/**
 * SPL token symbol → display name used across the building pages (and as the
 * key into the image maps below). Blueprint symbols are not listed: their
 * names are derived from the building and level that consumes them.
 */
export const splSymbolNames: Record<string, string> = {
  // Raw and magical resources
  GRAIN: "Grain",
  WOOD: "Wood",
  STONE: "Stone",
  IRON: "Iron Ore",
  TIN: "Tin Ore",
  COPPER: "Copper Ore",
  RHODIUM: "Rhodium Ore",
  VANADIUM: "Vanadium Ore",
  VIRTULIUM: "Virtulium",
  SEED: "Ulana Seeds",
  SPARKSTONE: "Sparkstone",
  STORM: "Bottled Storms",
  SOUL: "Reclaimed Souls",
  HELIO: "Heliostones",
  ESSENCE: "Essence",
  TRIFOIL: "Trifoil Shards",
  RESEARCH: "Research",
  AURA: "Aura",
  // Elemental food
  LATHEMEAL: "Lathemeal",
  BREAD: "Elana Bread",
  FROXMASH: "Froxmash",
  STEW: "Wrul Stew",
  PIE: "Dekku Pie",
  DREIDAK: "Dreidak Bites",
  KARNMIX: "Karn Mix",
  // Elemental stone
  QUARTZ: "Quartz",
  LIMESTONE: "Limestone",
  GRANITE: "Granite",
  SANDSTONE: "Sandstone",
  HEMATITE: "Hematite",
  OBSIDIAN: "Obsidian",
  BASALT: "Basalt",
  // Refined
  PLANK: "Planks",
  IBAR: "Iron Bars",
  TBAR: "Tin Bars",
  CBAR: "Copper Bars",
  RBAR: "Rhodium Bars",
  VBAR: "Vanadium Bars",
  // Player balances
  DEC: "DEC",
  VOUCHER: "Vouchers",
  CINDER: "Cinder",
  // Crafted items
  TC: "Time Crystal",
  PASH: "Phoenix Ash",
  FLUX: "Capacity Flux",
  FT: "Fortune Ticket",
  AM: "Auction Mark",
  WAGONKIT: "Wagon Kit",
  MIDNIGHTPOT: "Midnight Potion",
  LUSTROUS: "Lustrous Potion",
  POLYMORPH: "Polymorph Potion",
  UNBIND_CA_C: "Unbinding Scroll (Common)",
  UNBIND_CA_R: "Unbinding Scroll (Rare)",
  UNBIND_CA_E: "Unbinding Scroll (Epic)",
  UNBIND_CA_L: "Unbinding Scroll (Legendary)",
};

export const worksites = [
  {
    name: "Farm",
    image: "farm.webp",
    resource: "Grain",
    plots: "Plains, River, Bog, Lake",
  },
  {
    name: "Logging Camp",
    image: "logging_camp.webp",
    resource: "Wood",
    plots: "Swamp, Forest, Tundra, Jungle",
  },
  {
    name: "Quarry",
    image: "quarry.webp",
    resource: "Stone",
    plots: "Desert, Canyon, Hills",
  },
  {
    name: "Ore Mine",
    image: "ore_mine.webp",
    resource: "Ores",
    plots: "Mountain, Badlands, Caldera",
  },
  {
    name: "Sky Nimbus",
    image: "sky_nimbus.webp",
    resource: "Virtulium",
    plots: "Magical - Life",
  },
  {
    name: "Botanical Garden",
    image: "botanical_garden.webp",
    resource: "Ulana Seeds",
    plots: "Magical - Earth",
  },
  {
    name: "Ember Forge",
    image: "ember_forge.webp",
    resource: "Sparkstone",
    plots: "Magical - Fire",
  },
  {
    name: "Storm Voltaic",
    image: "storm_voltaic.webp",
    resource: "Bottled Storms",
    plots: "Magical - Water",
  },
  {
    name: "Shadow Siphon",
    image: "shadow_siphon.webp",
    resource: "Reclaimed Souls",
    plots: "Magical - Death",
  },
  {
    name: "Weyr Pylon",
    image: "weyr_pylon.webp",
    resource: "Heliostones",
    plots: "Magical - Dragon",
  },
  {
    name: "Outpost",
    image: "outpost.webp",
    resource: "Essence",
    plots: "Occupied",
  },
  {
    name: "Shard Mine",
    image: land_shard_mine_icon_url,
    resource: "SPS",
    plots: "Any",
  },
  {
    name: "Keep",
    image: land_keep_icon_url,
    resource: "Trifoil Shards",
    plots: "Kingdom",
  },
  {
    name: "Castle",
    image: land_castle_icon_url,
    resource: "Trifoil Shards",
    plots: "Kingdom",
  },
] as const;

export const buildingImages = {
  mill: "mill.webp",
  sawmill: "sawmill.webp",
  "blast-furnace": "blast_furnace.webp",
  foundry: "foundry.webp",
  "aura-lab": "aura_lab.webp",
  "runology-tower": "runology_tower.webp",
  "artifice-assembly": "artifice_assembly.webp",
  "arcane-dispensary": "arcane_dispensary.webp",
} satisfies Record<BuildingId, string>;

export const productionImages: Record<string, string> = {
  Lathemeal: "lathemeal.webp",
  "Elana Bread": "elana_bread.webp",
  Froxmash: "froxmash.webp",
  "Wrul Stew": "wrul_stew.webp",
  "Dekku Pie": "dekku_pie.webp",
  "Dreidak Bites": "dreidak_bites.webp",
  "Karn Mix": "karn_mix.webp",
  Planks: "planks.webp",
  Quartz: "quartz.webp",
  Limestone: "limestone.webp",
  Granite: "granite.webp",
  Sandstone: "sandstone.webp",
  Hematite: "hematite.webp",
  Obsidian: "obsidian.webp",
  Basalt: "basalt.webp",
  "Iron Bars": "iron_bars.webp",
  "Tin Bars": "tin_bars.webp",
  "Copper Bars": "copper_bars.webp",
  "Rhodium Bars": "rhodium_bars.webp",
  "Vanadium Bars": "vanadium_bars.webp",
  Aura: "aura.webp",
  Research: resource_research_icon_url,
  "Time Crystal": "time_crystal.png",
  "Phoenix Ash": "phoenix_ashes.webp",
  "Capacity Flux": "capacity.webp",
  "Fortune Ticket": "fortune_ticket.webp",
  "Auction Mark": "auction_marks.webp",
  "Wagon Kit": "wagon_kit.webp",
  "Midnight Potion": "midnight_potion.png",
  "Lustrous Potion": "lustrous_potion.webp",
  "Polymorph Potion": "polymorph.webp",
  "Unbinding Scroll (Common)": "unbind_common.webp",
  "Unbinding Scroll (Rare)": "unbind_rare.webp",
  "Unbinding Scroll (Epic)": "unbind_epic.webp",
  "Unbinding Scroll (Legendary)": "unbind_legendary.webp",
};

export const resourceImages: Record<string, string> = {
  "Production Points (PP)": "pp.svg",
  Grain: "grain.png",
  Wood: "wood.webp",
  Stone: "stone.webp",
  "Iron Ore": "iron.webp",
  "Tin Ore": "tin.webp",
  "Copper Ore": "copper.webp",
  "Rhodium Ore": "rhodium.webp",
  "Vanadium Ore": "vanadium.webp",
  Virtulium: "virtulium.webp",
  "Ulana Seeds": "ulana_seeds.webp",
  Sparkstone: "sparkstone.webp",
  "Bottled Storms": "bottled_storms.webp",
  "Reclaimed Souls": "reclaimed_souls.webp",
  Heliostones: "heliostones.webp",
  Essence: "essence.webp",
  Cinder: "cinder.webp",
  DEC: "dec.png",
  Vouchers: resource_voucher_icon_url,
  "Trifoil Shards": "trifoil_shards.webp",
  SPS: sps_icon_url,
};
