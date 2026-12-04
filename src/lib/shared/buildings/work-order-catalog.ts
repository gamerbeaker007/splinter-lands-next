import type { SplBuildingStatic } from "@/types/spl/buildingsStatic";

/**
 * What a building can be asked to produce, per building, biome and level, with
 * the SPL token symbols kept (the op needs them; the display catalog in
 * building-catalog.ts only keeps names). Pure, so the server maps once and the
 * browser receives the small result.
 */

export interface WorkOrderInput {
  symbol: string;
  qty: number;
  /** `LR` = region resource, `PB` = player balance (DEC, vouchers, ...). */
  type: "LR" | "PB";
}

export interface WorkOrderRecipe {
  symbol: string;
  /**
   * `LR`: a land resource, lands in a region (moving it costs the transport
   * fee); `PB`: an item for the player's balance (inventory), no region.
   */
  type: "LR" | "PB";
  /** Base PP per unit, before the building's level discount. */
  ppRequired: number;
  foodSymbol: string;
  foodPerUnit: number;
  inputs: WorkOrderInput[];
  /** Lowest building level that can produce it. */
  unlocksAt: number;
}

export interface WorkOrderLevel {
  level: number;
  /** Work orders that can be queued at once. */
  maxQueueSize: number;
  /** Fraction off the PP of a work order (0.1 = 10%). */
  ppDiscount: number;
  /** Worker slots at this level. */
  workerSlots: number;
  /** Base PP the level can use; a foreman may lower it (`foreman.ts`). */
  basePpCap: number;
}

export interface WorkOrderBuilding {
  shorthand: string;
  name: string;
  levels: WorkOrderLevel[];
  recipesByBiome: Record<string, WorkOrderRecipe[]>;
}

export type WorkOrderCatalog = Record<string, WorkOrderBuilding>;

const DEFAULT_BIOME = "Default";

export function mapWorkOrderCatalog(
  data: SplBuildingStatic[]
): WorkOrderCatalog {
  const catalog: WorkOrderCatalog = {};
  for (const building of data) {
    const levels = [...building.levels].sort((a, b) => a.level - b.level);
    const recipesByBiome: Record<string, WorkOrderRecipe[]> = {};
    for (const level of levels) {
      for (const { biome, recipes } of level.recipes_per_biome) {
        const list = (recipesByBiome[biome] ??= []);
        for (const recipe of recipes) {
          list.push({
            symbol: recipe.output_symbol,
            type: recipe.type,
            ppRequired: recipe.pp_required,
            foodSymbol: recipe.food_symbol,
            foodPerUnit: recipe.food_required,
            inputs: recipe.inputs.map((i) => ({
              symbol: i.symbol,
              qty: i.qty,
              type: i.type,
            })),
            unlocksAt: level.level,
          });
        }
      }
    }
    catalog[building.shorthand] = {
      shorthand: building.shorthand,
      name: building.name,
      levels: levels.map((level) => ({
        level: level.level,
        maxQueueSize: level.max_queue_size,
        ppDiscount: Math.abs(level.work_order_pp_discount),
        workerSlots: level.worker_slots,
        basePpCap: level.total_base_pp_cap,
      })),
      recipesByBiome,
    };
  }
  return catalog;
}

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

export function levelInfo(
  building: WorkOrderBuilding | undefined,
  level: number
): WorkOrderLevel | undefined {
  return building?.levels.find((entry) => entry.level === level);
}
