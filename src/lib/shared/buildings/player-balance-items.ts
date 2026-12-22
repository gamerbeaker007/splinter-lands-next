import { splSymbolNames } from "@/lib/shared/buildings/building-data";
import { blueprintTargets } from "@/lib/shared/buildings/building-static";
import type { WorkOrderCatalog } from "@/lib/shared/buildings/work-order-catalog";

/** Shown as their own cards next to this one. */
const SHOWN_ELSEWHERE = new Set(["DEC", "VOUCHER", "CINDER"]);

export interface PbItem {
  symbol: string;
  name: string;
  /** "Runology Tower L2", one per building type (lowest level). */
  madeIn: string[];
  /** "Constructs Mill level 2" for a blueprint or permit. */
  usedFor: string[];
}

/**
 * Every player-balance (PB) item a building can make (work order outputs of
 * type PB: blueprints, kits, potions, ...) and every blueprint or permit a
 * construction takes, with where it's made and what it's for.
 */
export function playerBalanceItems(catalog: WorkOrderCatalog): PbItem[] {
  const items = new Map<string, PbItem>();
  const item = (symbol: string) => {
    let entry = items.get(symbol);
    if (!entry) {
      entry = {
        symbol,
        name: blueprintName(catalog, symbol),
        madeIn: [],
        usedFor: [],
      };
      items.set(symbol, entry);
    }
    return entry;
  };
  for (const building of Object.values(catalog)) {
    const lowest = new Map<string, number>();
    for (const recipes of Object.values(building.recipesByBiome)) {
      for (const recipe of recipes) {
        if (recipe.type !== "PB" || SHOWN_ELSEWHERE.has(recipe.symbol))
          continue;
        lowest.set(
          recipe.symbol,
          Math.min(lowest.get(recipe.symbol) ?? Infinity, recipe.unlocksAt)
        );
      }
    }
    for (const [symbol, level] of lowest) {
      item(symbol).madeIn.push(`${building.name} L${level}+`);
    }
  }
  for (const [symbol, target] of blueprintTargets(catalog)) {
    const building = catalog[target.shorthand];
    item(symbol).usedFor.push(
      `Constructs ${building?.name ?? target.shorthand} level ${target.level}`
    );
  }
  return [...items.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** "MILL.L2" → "Mill Blueprint (Level 2)"; other symbols by their token name. */
function blueprintName(catalog: WorkOrderCatalog, symbol: string): string {
  const match = /^(.+)\.L(\d+)$/.exec(symbol);
  if (match) {
    const building = Object.values(catalog).find((b) =>
      b.levels.some((level) => level.blueprintSymbol === symbol)
    );
    if (building) return `${building.name} Blueprint (Level ${match[2]})`;
  }
  return splSymbolNames[symbol] ?? symbol;
}
