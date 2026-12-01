import {
  affinities,
  buildingDefinitions,
  splSymbolNames,
  type AffinityId,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";
import type {
  SplBuildingLevel,
  SplBuildingRecipe,
  SplBuildingStatic,
  SplBuildingTokenAmount,
} from "@/types/spl/buildingsStatic";

/**
 * The building numbers the /buildings pages work with, mapped from SPL
 * `/land/buildings/static` (`mapBuildingsStatic`). Pure, so the server maps
 * once (`buildingService`) and the client pages receive the small result.
 *
 * All costs are resolved per affinity (read from the affinity's first biome)
 * and keyed by display name (`splSymbolNames`), so callers never special-case
 * an affinity: e.g. neutral Research simply has no magical resource and 0.2
 * Essence.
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

export type BuildingLevel = {
  level: number;
  constructionPp: number;
  workerSlots: number;
  maxQueueSize: number;
  basePpCap: number;
  /** Fraction off work-order PP (0.1 = 10% off). */
  workOrderPpDiscount: number;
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

const definitionByShorthand = new Map<
  string,
  (typeof buildingDefinitions)[number]
>(buildingDefinitions.map((definition) => [definition.shorthand, definition]));

function pickBiome<T extends { biome: string }>(
  entries: T[],
  affinityId: AffinityId
): T | undefined {
  const biomes: readonly string[] = affinities.find(
    (affinity) => affinity.id === affinityId
  )!.biomes;
  return entries.find((entry) => biomes.includes(entry.biome));
}

function addAmount(target: ResourceAmounts, name: string, amount: number) {
  target[name] = (target[name] ?? 0) + amount;
}

function perAffinity<T>(build: (affinityId: AffinityId) => T): PerAffinity<T> {
  return Object.fromEntries(
    affinities.map((affinity) => [affinity.id, build(affinity.id)])
  ) as PerAffinity<T>;
}

/** Blueprint (and permit) symbols: the PB costs of a level that aren't a known token. */
function blueprintSymbolOf(level: SplBuildingLevel): string | undefined {
  return level.cost_per_biome[0]?.construction_cost.find(
    (cost) => cost.type === "PB" && !(cost.symbol in splSymbolNames)
  )?.symbol;
}

export function mapBuildingsStatic(data: SplBuildingStatic[]): BuildingCatalog {
  // Buildings the app has no definition (id/image) for are skipped; the app's
  // own order is kept so the pages don't reshuffle when the API order changes.
  const known = data
    .flatMap((building) => {
      const definition = definitionByShorthand.get(building.shorthand);
      return definition ? [{ building, definition }] : [];
    })
    .sort(
      (a, b) =>
        buildingDefinitions.indexOf(a.definition) -
        buildingDefinitions.indexOf(b.definition)
    );

  const blueprintTargets = new Map<
    string,
    { name: string; building: BuildingId; level: number }
  >();
  for (const { building, definition } of known) {
    for (const level of building.levels) {
      const symbol = blueprintSymbolOf(level);
      if (symbol) {
        blueprintTargets.set(symbol, {
          name: `${definition.name} Blueprint (Level ${level.level})`,
          building: definition.id,
          level: level.level,
        });
      }
    }
  }
  const nameOf = (symbol: string) =>
    blueprintTargets.get(symbol)?.name ?? splSymbolNames[symbol] ?? symbol;
  const amountsOf = (tokens: SplBuildingTokenAmount[], skip?: string) => {
    const amounts: ResourceAmounts = {};
    for (const token of tokens) {
      if (token.symbol !== skip)
        addAmount(amounts, nameOf(token.symbol), token.qty);
    }
    return amounts;
  };

  const buildings: CatalogBuilding[] = known.map(
    ({ building, definition }) => ({
      id: definition.id,
      name: building.name || definition.name,
      image: definition.image,
      canSpecialize: building.can_specialize,
      levels: [...building.levels]
        .sort((a, b) => a.level - b.level)
        .map((level) => {
          const blueprintSymbol = blueprintSymbolOf(level);
          return {
            level: level.level,
            constructionPp: level.construction_pp_required,
            workerSlots: level.worker_slots,
            maxQueueSize: level.max_queue_size,
            basePpCap: level.total_base_pp_cap,
            workOrderPpDiscount: Math.abs(level.work_order_pp_discount),
            blueprint: blueprintSymbol ? nameOf(blueprintSymbol) : null,
            constructionCosts: perAffinity((affinityId) => {
              const cost = pickBiome(level.cost_per_biome, affinityId);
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
                  level.construction_pp_required / CONSTRUCTION_PP_PER_FOOD,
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
    const seen = new Set<string>();
    for (const level of [...building.levels].sort(
      (a, b) => a.level - b.level
    )) {
      const recipesByAffinity = perAffinity(
        (affinityId) =>
          pickBiome(level.recipes_per_biome, affinityId)?.recipes ?? []
      );
      const outputs = new Set(
        Object.values(recipesByAffinity).flatMap((recipes) =>
          recipes.map((recipe) => recipe.output_symbol)
        )
      );
      for (const output of outputs) {
        if (seen.has(output)) continue;
        seen.add(output);
        const recipes = perAffinity((affinityId) => {
          const recipe: SplBuildingRecipe | undefined = recipesByAffinity[
            affinityId
          ].find((entry) => entry.output_symbol === output);
          if (!recipe) {
            throw new Error(
              `No ${affinityId} recipe for ${output} in ${building.shorthand}`
            );
          }
          return {
            pp: recipe.pp_required,
            food: {
              name: nameOf(recipe.food_symbol),
              amount: recipe.food_required,
            },
            inputs: amountsOf(recipe.inputs),
          };
        });
        const item = {
          name: nameOf(output),
          building: definition.id,
          unlocksAt: level.level,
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

/** Work-order PP discount of a building at a level (0 when unknown). */
export function workOrderDiscount(
  building: CatalogBuilding,
  level: number
): number {
  return (
    building.levels.find((entry) => entry.level === level)
      ?.workOrderPpDiscount ?? 0
  );
}
