import type {
  BuildingLevelStats,
  BuildingRecipe,
  BuildingStatic,
  BuildingStaticCatalog,
  BuildingToken,
} from "@/lib/shared/buildings/building-static";

/**
 * The Land Manager's view of SPL `/land/buildings/static`: what a building can
 * be asked to produce, per biome and level, with SPL token symbols kept (the
 * op needs them). The data is the shared mapping (`building-static.ts`); the
 * names below are the Land Manager's words for it.
 */
export type WorkOrderInput = BuildingToken;
export type WorkOrderRecipe = BuildingRecipe;
export type WorkOrderLevel = BuildingLevelStats;
export type WorkOrderBuilding = BuildingStatic;
export type WorkOrderCatalog = BuildingStaticCatalog;

const DEFAULT_BIOME = "Default";

/** Every recipe of a building type on `biome`, whatever the building's level. */
export function recipesForBiome(
  building: WorkOrderBuilding | undefined,
  biome: string | null | undefined
): WorkOrderRecipe[] {
  if (!building) return [];
  return (
    building.recipesByBiome[biome ?? ""] ??
    building.recipesByBiome[DEFAULT_BIOME] ??
    []
  );
}

/** Everything a building of `level` on `biome` can produce (lower-level recipes included). */
export function recipesAtLevel(
  building: WorkOrderBuilding | undefined,
  biome: string | null | undefined,
  level: number
): WorkOrderRecipe[] {
  return recipesForBiome(building, biome).filter(
    (recipe) => recipe.unlocksAt <= level
  );
}

/**
 * Mills and furnaces are built for specific outputs (`specializations`, e.g.
 * a level-1 mill makes only BREAD). A building without one makes every recipe.
 */
export function isRecipeSpecialized(
  recipe: WorkOrderRecipe,
  recipes: WorkOrderRecipe[],
  specializations: string[]
): boolean {
  const applies = recipes.some((r) => specializations.includes(r.symbol));
  return !applies || specializations.includes(recipe.symbol);
}

/** Whether a mill makes the item (food), on any biome or level. */
export function isMillItem(catalog: WorkOrderCatalog, symbol: string): boolean {
  return Object.values(catalog.mill?.recipesByBiome ?? {}).some((recipes) =>
    recipes.some((recipe) => recipe.symbol === symbol)
  );
}

export function levelInfo(
  building: WorkOrderBuilding | undefined,
  level: number
): WorkOrderLevel | undefined {
  return building?.levels.find((entry) => entry.level === level);
}
