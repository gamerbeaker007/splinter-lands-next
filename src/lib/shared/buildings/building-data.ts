import {
  BUILDING_ASSET_URLS,
  resource_voucher_icon_url,
} from "@/lib/shared/statics_icon_urls";

export type BuildingLevelCost = {
  pp: number;
  dec: number;
  planks: number;
  elementalStone: number;
  ironBars: number;
  tinBars: number;
  copperBars: number;
  rhodiumBars: number;
  vanadiumBars: number;
};

export const buildingImageSrc = (filename: string) =>
  filename.startsWith("https://")
    ? filename
    : (BUILDING_ASSET_URLS[filename] ?? `/images/buildings/${filename}`);

type CostOverrides = Partial<
  Record<Exclude<keyof BuildingLevelCost, "pp" | "dec">, number[]>
>;

const standardCosts = {
  dec: [1_000, 2_000, 4_000, 8_000, 16_000],
  planks: [1_000, 2_000, 4_000, 6_500, 10_000],
  elementalStone: [1_000, 2_000, 4_000, 6_500, 10_000],
  ironBars: [1_000, 1_500, 2_000, 3_000, 5_000],
  tinBars: [0, 750, 1_000, 1_500, 2_000],
  copperBars: [0, 0, 500, 600, 700],
  rhodiumBars: [0, 0, 0, 250, 350],
  vanadiumBars: [0, 0, 0, 0, 100],
} satisfies Record<keyof Omit<BuildingLevelCost, "pp">, number[]>;

function makeLevels(
  pp: number[],
  overrides: CostOverrides = {}
): BuildingLevelCost[] {
  return pp.map((levelPp, index) => {
    const costAtLevel = (key: keyof CostOverrides) =>
      (overrides[key] ?? standardCosts[key])[index];

    return {
      pp: levelPp,
      dec: standardCosts.dec[index],
      planks: costAtLevel("planks"),
      elementalStone: costAtLevel("elementalStone"),
      ironBars: costAtLevel("ironBars"),
      tinBars: costAtLevel("tinBars"),
      copperBars: costAtLevel("copperBars"),
      rhodiumBars: costAtLevel("rhodiumBars"),
      vanadiumBars: costAtLevel("vanadiumBars"),
    };
  });
}

export const buildings = [
  {
    id: "mill",
    name: "Mill",
    image: "mill.webp",
    levels: makeLevels([1, 2, 4, 7, 12].map((value) => value * 1_000_000)),
    food: [2_500, 5_000, 10_000, 17_500, 30_000],
  },
  {
    id: "sawmill",
    name: "Sawmill",
    image: "sawmill.webp",
    levels: makeLevels(
      [1.5, 3, 6, 12, 24].map((value) => value * 1_000_000),
      { ironBars: [1_250, 2_000, 3_000, 4_500, 7_000] }
    ),
    food: [3_750, 7_500, 15_000, 30_000, 60_000],
  },
  {
    id: "blast-furnace",
    name: "Blast Furnace",
    image: "blast_furnace.webp",
    levels: makeLevels(
      [1.5, 3, 6, 12, 24].map((value) => value * 1_000_000),
      {
        ironBars: [1_250, 1_500, 2_000, 3_000, 5_000],
        tinBars: [0, 850, 1_000, 1_500, 2_000],
      }
    ),
    food: [3_750, 7_500, 15_000, 30_000, 60_000],
  },
  {
    id: "foundry",
    name: "Foundry",
    image: "foundry.webp",
    levels: makeLevels(
      [1.5, 3, 6, 12, 24].map((value) => value * 1_000_000),
      {
        tinBars: [0, 0, 1_000, 1_500, 2_000],
        copperBars: [0, 0, 0, 600, 700],
        rhodiumBars: [0, 0, 0, 0, 350],
        vanadiumBars: [0, 0, 0, 0, 0],
      }
    ),
    food: [3_750, 7_500, 15_000, 30_000, 60_000],
  },
  {
    id: "aura-lab",
    name: "Aura Lab",
    image: "aura_lab.webp",
    levels: makeLevels([1.5, 3, 6, 12, 24].map((value) => value * 1_000_000)),
    food: [3_750, 7_500, 15_000, 30_000, 60_000],
  },
  {
    id: "runology-tower",
    name: "Runology Tower",
    image: "runology_tower.webp",
    levels: makeLevels(
      [2, 4, 8, 16, 32].map((value) => value * 1_000_000),
      {
        planks: [750, 1_500, 3_000, 4_500, 6_000],
        elementalStone: [1_250, 2_500, 5_000, 8_500, 14_000],
        ironBars: [1_000, 1_500, 2_000, 3_000, 5_000],
        tinBars: [0, 0, 1_000, 1_500, 2_000],
        copperBars: [0, 0, 0, 600, 700],
        rhodiumBars: [0, 0, 0, 0, 350],
        vanadiumBars: [0, 0, 0, 0, 0],
      }
    ),
    food: [5_000, 10_000, 20_000, 40_000, 80_000],
  },
  {
    id: "artifice-assembly",
    name: "Artifice Assembly",
    image: "artifice_assembly.webp",
    levels: makeLevels(
      [1.5, 3, 6, 12, 24].map((value) => value * 1_000_000),
      {
        planks: [1_250, 2_500, 5_000, 8_500, 14_000],
        elementalStone: [750, 1_500, 3_000, 4_500, 6_000],
      }
    ),
    food: [3_750, 7_500, 15_000, 30_000, 60_000],
  },
  {
    id: "arcane-dispensary",
    name: "Arcane Dispensary",
    image: "arcane_dispensary.webp",
    levels: makeLevels(
      [1.5, 3, 6, 12, 24].map((value) => value * 1_000_000),
      {
        planks: [1_250, 2_500, 5_000, 8_500, 14_000],
        elementalStone: [750, 1_500, 3_000, 4_500, 6_000],
      }
    ),
    food: [3_750, 7_500, 15_000, 30_000, 60_000],
  },
] as const;

export type BuildingId = (typeof buildings)[number]["id"];

export const affinities = [
  {
    id: "life",
    name: "Life",
    terrains: "Plains, Hills",
    food: "Lathemeal",
    stone: "Quartz",
    magicalResource: "Virtulium",
  },
  {
    id: "earth",
    name: "Earth",
    terrains: "Forest, Jungle",
    food: "Elana Bread",
    stone: "Limestone",
    magicalResource: "Ulana Seeds",
  },
  {
    id: "fire",
    name: "Fire",
    terrains: "Mountain, Badlands",
    food: "Froxmash",
    stone: "Granite",
    magicalResource: "Sparkstone",
  },
  {
    id: "water",
    name: "Water",
    terrains: "River, Lake",
    food: "Wrul Stew",
    stone: "Sandstone",
    magicalResource: "Bottled Storms",
  },
  {
    id: "death",
    name: "Death",
    terrains: "Swamp, Bog",
    food: "Dekku Pie",
    stone: "Hematite",
    magicalResource: "Reclaimed Souls",
  },
  {
    id: "dragon",
    name: "Dragon",
    terrains: "Desert, Caldera",
    food: "Dreidak Bites",
    stone: "Obsidian",
    magicalResource: "Heliostones",
  },
  {
    id: "neutral",
    name: "Neutral",
    terrains: "Tundra, Canyon",
    food: "Karn Mix",
    stone: "Basalt",
    magicalResource: null,
  },
] as const;

export type AffinityId = (typeof affinities)[number]["id"];

export type ProductionItem = {
  name: string;
  building: BuildingId;
  unlocksAt: number;
  costs: Record<string, number>;
};

export const productionItems: ProductionItem[] = [
  ...[
    ["Lathemeal", "Virtulium", 0.1],
    ["Elana Bread", "Ulana Seeds", 0.1],
    ["Froxmash", "Sparkstone", 0.1],
    ["Wrul Stew", "Bottled Storms", 0.1],
    ["Dekku Pie", "Reclaimed Souls", 0.1],
    ["Dreidak Bites", "Heliostones", 0.1],
    ["Karn Mix", null, 0.5],
  ].map(([name, magicalResource, essence]) => ({
    name: name as string,
    building: "mill" as const,
    unlocksAt: 1,
    costs: {
      pp: 400,
      "Grain (worker food)": 5,
      "Grain (refining)": 10,
      Wood: 1,
      ...(magicalResource ? { [magicalResource as string]: 4 } : {}),
      Essence: essence as number,
    },
  })),
  {
    name: "Planks",
    building: "sawmill",
    unlocksAt: 1,
    costs: { pp: 2_000, elementalFood: 5, Wood: 1 },
  },
  ...[
    ["Quartz", "Virtulium", 0.03],
    ["Limestone", "Ulana Seeds", 0.03],
    ["Granite", "Sparkstone", 0.03],
    ["Sandstone", "Bottled Storms", 0.03],
    ["Hematite", "Reclaimed Souls", 0.03],
    ["Obsidian", "Heliostones", 0.03],
    ["Basalt", null, 0.2],
  ].map(([name, magicalResource, essence]) => ({
    name: name as string,
    building: "blast-furnace" as const,
    unlocksAt: 1,
    costs: {
      pp: 2_000,
      elementalFood: 5,
      Wood: 1,
      Stone: 1,
      ...(magicalResource ? { [magicalResource as string]: 2 } : {}),
      Essence: essence as number,
    },
  })),
  ...[
    ["Iron Bars", 1, 1_000, 2.5, "Iron Ore"],
    ["Tin Bars", 2, 2_000, 5, "Tin Ore"],
    ["Copper Bars", 3, 4_000, 10, "Copper Ore"],
    ["Rhodium Bars", 4, 10_000, 25, "Rhodium Ore"],
    ["Vanadium Bars", 5, 20_000, 50, "Vanadium Ore"],
  ].map(([name, unlocksAt, pp, food, ore]) => ({
    name: name as string,
    building: "foundry" as const,
    unlocksAt: unlocksAt as number,
    costs: {
      pp: pp as number,
      elementalFood: food as number,
      Wood: 1,
      [ore as string]: 1,
    },
  })),
  {
    name: "Aura",
    building: "aura-lab",
    unlocksAt: 1,
    costs: {
      pp: 200,
      elementalFood: 0.5,
      Virtulium: 1,
      "Ulana Seeds": 1,
      Sparkstone: 1,
      "Bottled Storms": 1,
      "Reclaimed Souls": 1,
      Heliostones: 1,
      Essence: 0.4,
      "Trifoil Shards": 1,
    },
  },
  {
    name: "Research",
    building: "runology-tower",
    unlocksAt: 1,
    costs: {
      pp: 400,
      elementalFood: 1,
      magicalResource: 1,
      Essence: 0.1,
      "Trifoil Shards": 0.1,
    },
  },
  ...[
    ["Time Crystal", 1, 2_000, 5, { Cinder: 150 }],
    ["Phoenix Ash", 1, 1_000, 2.5, { Aura: 10 }],
    ["Capacity Flux", 2, 1_000, 2.5, { Aura: 1_000 }],
    ["Fortune Ticket", 3, 10_000, 25, { Aura: 200, Vouchers: 10, DEC: 200 }],
    ["Auction Mark", 4, 25_000, 62.5, { Aura: 1_000, Vouchers: 50, DEC: 500 }],
    [
      "Wagon Kit",
      5,
      100_000,
      250,
      { Planks: 1_000, elementalStone: 1_000, "Iron Bars": 1_000 },
    ],
  ].map(([name, unlocksAt, pp, food, inputs]) => ({
    name: name as string,
    building: "artifice-assembly" as const,
    unlocksAt: unlocksAt as number,
    costs: {
      pp: pp as number,
      elementalFood: food as number,
      ...(inputs as Record<string, number>),
    },
  })),
  ...[
    ["Midnight Potion", 1, 2_000, 5, { Aura: 40 }],
    ["Lustrous Potion", 1, 25_000, 62.5, { Aura: 100 }],
    ["Polymorph Potion", 1, 25_000, 62.5, { Aura: 400 }],
    ["Unbinding Scroll (Common)", 2, 1_000, 2.5, { Aura: 100, Cinder: 5 }],
    ["Unbinding Scroll (Rare)", 3, 5_000, 12.5, { Aura: 500, Cinder: 25 }],
    ["Unbinding Scroll (Epic)", 4, 15_000, 37.5, { Aura: 2_000, Cinder: 100 }],
    [
      "Unbinding Scroll (Legendary)",
      5,
      25_000,
      62.5,
      { Aura: 10_000, Cinder: 500 },
    ],
  ].map(([name, unlocksAt, pp, food, inputs]) => ({
    name: name as string,
    building: "arcane-dispensary" as const,
    unlocksAt: unlocksAt as number,
    costs: {
      pp: pp as number,
      elementalFood: food as number,
      ...(inputs as Record<string, number>),
    },
  })),
];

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
  Research: "runology_tower.webp",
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
};

export const productionDiscount = [0, 0.1, 0.2, 0.3, 0.5] as const;

export const blueprintPpByLevel = [
  200_000, 400_000, 800_000, 1_600_000, 3_200_000,
];
export const blueprintFoodByLevel = [500, 1_000, 2_000, 4_000, 8_000];
export const blueprintResearchByLevel = [1_000, 2_000, 4_000, 6_500, 10_000];
export const auraBlueprintResearchByLevel = [
  2_000, 5_000, 10_000, 15_000, 20_000,
];
