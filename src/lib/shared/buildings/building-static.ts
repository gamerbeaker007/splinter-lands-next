import { splSymbolNames } from "@/lib/shared/buildings/building-data";
import type {
  SplBuildingLevel,
  SplBuildingStatic,
  SplBuildingTokenType,
} from "@/types/spl/buildingsStatic";

/**
 * SPL `/land/buildings/static` mapped once: every building's level numbers and
 * recipes, with SPL token symbols kept and recipes per biome. The Land Manager
 * uses it as is (`work-order-catalog.ts`); the /buildings display catalog
 * (`building-catalog.ts`) builds on it. Pure, so the server maps once and the
 * browser receives the result.
 */

export interface BuildingToken {
  symbol: string;
  qty: number;
  /** `LR` = region resource, `PB` = player balance (DEC, vouchers, ...). */
  type: SplBuildingTokenType;
}

export interface BuildingRecipe {
  symbol: string;
  /**
   * `LR`: a land resource, lands in a region (moving it costs the transport
   * fee); `PB`: an item for the player's balance (inventory), no region.
   */
  type: SplBuildingTokenType;
  /** Base PP per unit, before the building's level discount. */
  ppRequired: number;
  foodSymbol: string;
  foodPerUnit: number;
  inputs: BuildingToken[];
  /** Lowest building level that can produce it. */
  unlocksAt: number;
}

export interface BuildingLevelStats {
  level: number;
  /** PP needed to construct this level. */
  constructionPp: number;
  /** Work orders that can be queued at once. */
  maxQueueSize: number;
  /** Worker slots at this level. */
  workerSlots: number;
  /** Base PP the level can use; a foreman may lower it (`foreman.ts`). */
  basePpCap: number;
  /** Fraction off the PP of a work order (0.1 = 10%). */
  ppDiscount: number;
  /**
   * SPL's `work_order_pp_boost`, as sent. 0 on every level so far and its
   * effect is undocumented, so it is shown but not used in the estimates.
   */
  ppBoost: number;
  /**
   * The blueprint (or permit) consumed to construct this level, e.g.
   * `MILL.L2` or `PERMIT.AL`; null when none. Runology Towers make these.
   */
  blueprintSymbol: string | null;
}

export interface BuildingStatic {
  shorthand: string;
  name: string;
  canSpecialize: boolean;
  /** Lowest level first. */
  levels: BuildingLevelStats[];
  /** Every recipe per biome (plus SPL's `Default`), lowest unlock level first. */
  recipesByBiome: Record<string, BuildingRecipe[]>;
}

/** Keyed by the API `shorthand` (mill, sawmill, furnace, ...). */
export type BuildingStaticCatalog = Record<string, BuildingStatic>;

/** Blueprint (and permit) symbols: the PB costs of a level that aren't a known token. */
function blueprintSymbolOf(level: SplBuildingLevel): string | null {
  return (
    level.cost_per_biome[0]?.construction_cost.find(
      (cost) => cost.type === "PB" && !(cost.symbol in splSymbolNames)
    )?.symbol ?? null
  );
}

/** Blueprint symbol → the building (shorthand) and level it constructs. */
export function blueprintTargets(
  catalog: BuildingStaticCatalog
): Map<string, { shorthand: string; level: number }> {
  const targets = new Map<string, { shorthand: string; level: number }>();
  for (const building of Object.values(catalog)) {
    for (const { level, blueprintSymbol } of building.levels) {
      if (blueprintSymbol) {
        targets.set(blueprintSymbol, { shorthand: building.shorthand, level });
      }
    }
  }
  return targets;
}

export function mapBuildingStatic(
  data: SplBuildingStatic[]
): BuildingStaticCatalog {
  const catalog: BuildingStaticCatalog = {};
  for (const building of data) {
    const levels = [...building.levels].sort((a, b) => a.level - b.level);
    const recipesByBiome: Record<string, BuildingRecipe[]> = {};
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
            inputs: recipe.inputs.map(({ symbol, qty, type }) => ({
              symbol,
              qty,
              type,
            })),
            unlocksAt: level.level,
          });
        }
      }
    }
    catalog[building.shorthand] = {
      shorthand: building.shorthand,
      name: building.name,
      canSpecialize: building.can_specialize,
      levels: levels.map((level) => ({
        level: level.level,
        constructionPp: level.construction_pp_required,
        maxQueueSize: level.max_queue_size,
        workerSlots: level.worker_slots,
        basePpCap: level.total_base_pp_cap,
        ppDiscount: Math.abs(level.work_order_pp_discount),
        ppBoost: level.work_order_pp_boost,
        blueprintSymbol: blueprintSymbolOf(level),
      })),
      recipesByBiome,
    };
  }
  return catalog;
}
