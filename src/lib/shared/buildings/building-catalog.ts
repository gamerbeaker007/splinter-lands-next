import {
  mapBuildingStatic,
  type BuildingLevelStats,
  type BuildingRecipe,
  type BuildingStaticCatalog,
  type BuildingToken,
} from "@/lib/shared/buildings/building-static";
import {
  affinities,
  buildingDefinitions,
  splSymbolNames,
  type AffinityId,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";
import type { SplBuildingStatic } from "@/types/spl/buildingsStatic";

/**
 * The display view of SPL `/land/buildings/static` for the /buildings pages.
 * Levels and recipes come from the shared mapping (`building-static.ts`);
 * this adds what only these pages show: app ids and images, names instead of
 * symbols, construction costs and blueprints. Pure, so the server maps once
 * (`buildingService`) and the client pages receive the small result.
 *
 * All costs are resolved per affinity (read from the affinity's first biome
 * SPL lists) and keyed by display name (`splSymbolNames`), so callers never
 * special-case an affinity: e.g. neutral Research simply has no magical
 * resource and 0.2 Essence.
 */

/** Display name → amount, in API order. */
export type ResourceAmounts = Record<string, number>;
export type PerAffinity<T> = Record<AffinityId, T>;

/**
 * Construction food is not in the API (only its type). Per the construction
 * cost tables it is always PP / 400 (e.g. 1M PP Mill → 2,500 food).
 */
export const CONSTRUCTION_PP_PER_FOOD = 400;

export type Recipe = {
  /** Base work-order PP per unit, before the building's level discount. */
  pp: number;
  /** Worker food per unit. */
  food: { name: string; amount: number };
  inputs: ResourceAmounts;
};

export type BuildingLevel = BuildingLevelStats & {
  /** Display name of the blueprint consumed when building this level. */
  blueprint: string | null;
  /** Construction cost excluding PP and the blueprint, food included. */
  constructionCosts: PerAffinity<ResourceAmounts>;
};

export type CatalogBuilding = {
  id: BuildingId;
  name: string;
  image: string;
  canSpecialize: boolean;
  levels: BuildingLevel[];
};

export type ProductionItem = {
  name: string;
  building: BuildingId;
  /** Lowest building level that can produce it. */
  unlocksAt: number;
  recipes: PerAffinity<Recipe>;
};

export type BlueprintItem = ProductionItem & {
  building: "runology-tower";
  /** The building and level this blueprint constructs. */
  target: { building: BuildingId; level: number };
};

export type BuildingCatalog = {
  buildings: CatalogBuilding[];
  /** Everything buildings produce except blueprints. */
  productionItems: ProductionItem[];
  blueprints: BlueprintItem[];
};

/** The first entry SPL lists for one of the affinity's biomes. */
function pickBiome<T>(
  affinityId: AffinityId,
  byBiome: (biome: string) => T | undefined
): T | undefined {
  const biomes: readonly string[] = affinities.find(
    (affinity) => affinity.id === affinityId
  )!.biomes;
  for (const biome of biomes) {
    const entry = byBiome(biome);
    if (entry !== undefined) return entry;
  }
  return undefined;
}

function perAffinity<T>(build: (affinityId: AffinityId) => T): PerAffinity<T> {
  return Object.fromEntries(
    affinities.map((affinity) => [affinity.id, build(affinity.id)])
  ) as PerAffinity<T>;
}

/**
 * `base` is the shared mapping of the same `data`; pass it when it is already
 * mapped (the server maps once for both views).
 */
export function mapBuildingCatalog(
  data: SplBuildingStatic[],
  base: BuildingStaticCatalog = mapBuildingStatic(data)
): BuildingCatalog {
  // Buildings the app has no definition (id/image) for are skipped; the app's
  // own order is kept so the pages don't reshuffle when the API order changes.
  const known = buildingDefinitions.flatMap((definition) => {
    const raw = data.find((entry) => entry.shorthand === definition.shorthand);
    const building = base[definition.shorthand];
    return raw && building ? [{ raw, building, definition }] : [];
  });

  const blueprintTargets = new Map<
    string,
    { name: string; building: BuildingId; level: number }
  >();
  for (const { building, definition } of known) {
    for (const { level, blueprintSymbol } of building.levels) {
      if (blueprintSymbol) {
        blueprintTargets.set(blueprintSymbol, {
          name: `${definition.name} Blueprint (Level ${level})`,
          building: definition.id,
          level,
        });
      }
    }
  }
  const nameOf = (symbol: string) =>
    blueprintTargets.get(symbol)?.name ?? splSymbolNames[symbol] ?? symbol;
  const amountsOf = (tokens: BuildingToken[], skip?: string) => {
    const amounts: ResourceAmounts = {};
    for (const token of tokens) {
      if (token.symbol === skip) continue;
      const name = nameOf(token.symbol);
      amounts[name] = (amounts[name] ?? 0) + token.qty;
    }
    return amounts;
  };

  const buildings: CatalogBuilding[] = known.map(
    ({ raw, building, definition }) => ({
      id: definition.id,
      name: building.name || definition.name,
      image: definition.image,
      canSpecialize: building.canSpecialize,
      levels: building.levels.map((stats) => {
        const level = raw.levels.find((entry) => entry.level === stats.level)!;
        const blueprintSymbol = stats.blueprintSymbol ?? undefined;
        return {
          ...stats,
          blueprint: blueprintSymbol ? nameOf(blueprintSymbol) : null,
          constructionCosts: perAffinity((affinityId) => {
            const cost = pickBiome(affinityId, (biome) =>
              level.cost_per_biome.find((entry) => entry.biome === biome)
            );
            if (!cost) {
              throw new Error(
                `No ${affinityId} construction cost for ${building.shorthand} level ${level.level}`
              );
            }
            const [dec, ...rest] = Object.entries(
              amountsOf(cost.construction_cost, blueprintSymbol)
            );
            // DEC first, then food, then materials (the construction table order).
            return Object.fromEntries([
              ...(dec ? [dec] : []),
              [
                nameOf(cost.food_symbol),
                stats.constructionPp / CONSTRUCTION_PP_PER_FOOD,
              ],
              ...rest,
            ]);
          }),
        };
      }),
    })
  );

  const productionItems: ProductionItem[] = [];
  const blueprints: BlueprintItem[] = [];
  for (const { building, definition } of known) {
    const recipesByAffinity = perAffinity(
      (affinityId) =>
        pickBiome(affinityId, (biome) => building.recipesByBiome[biome]) ?? []
    );
    const seen = new Set<string>();
    for (const { level } of building.levels) {
      // Outputs this level unlocks, in affinity order.
      const outputs = Object.values(recipesByAffinity).flatMap((recipes) =>
        recipes
          .filter((recipe) => recipe.unlocksAt === level)
          .map((recipe) => recipe.symbol)
      );
      for (const output of outputs) {
        if (seen.has(output)) continue;
        seen.add(output);
        const recipes = perAffinity((affinityId) => {
          const recipe: BuildingRecipe | undefined = recipesByAffinity[
            affinityId
          ].find((entry) => entry.symbol === output);
          if (!recipe) {
            throw new Error(
              `No ${affinityId} recipe for ${output} in ${building.shorthand}`
            );
          }
          return {
            pp: recipe.ppRequired,
            food: {
              name: nameOf(recipe.foodSymbol),
              amount: recipe.foodPerUnit,
            },
            inputs: amountsOf(recipe.inputs),
          };
        });
        const item = {
          name: nameOf(output),
          building: definition.id,
          unlocksAt: level,
          recipes,
        };
        const target = blueprintTargets.get(output);
        if (target && definition.id === "runology-tower") {
          blueprints.push({
            ...item,
            building: "runology-tower",
            target: { building: target.building, level: target.level },
          });
        } else {
          productionItems.push(item);
        }
      }
    }
  }

  return { buildings, productionItems, blueprints };
}

export function findCatalogBuilding(
  catalog: BuildingCatalog,
  id: BuildingId
): CatalogBuilding {
  const building = catalog.buildings.find((entry) => entry.id === id);
  if (!building) throw new Error(`Building ${id} is missing from the catalog`);
  return building;
}

export function findBlueprint(
  catalog: BuildingCatalog,
  building: BuildingId,
  level: number
): BlueprintItem | undefined {
  return catalog.blueprints.find(
    (item) => item.target.building === building && item.target.level === level
  );
}

/** The building's level numbers from the API, lowest first. */
export function levelNumbers(building: CatalogBuilding): number[] {
  return building.levels.map((entry) => entry.level);
}

/** Default plot PP for the calculators: the building's lowest level base PP cap. */
export function defaultPlotPp(building: CatalogBuilding): string {
  return String(building.levels[0]?.basePpCap ?? 0);
}

/** Work-order PP discount of a building at a level (0 when unknown). */
export function workOrderDiscount(
  building: CatalogBuilding,
  level: number
): number {
  return (
    building.levels.find((entry) => entry.level === level)?.ppDiscount ?? 0
  );
}
