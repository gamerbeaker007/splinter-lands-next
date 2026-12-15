import {
  findBlueprint,
  findCatalogBuilding,
  levelNumbers,
  workOrderDiscount,
  type BuildingCatalog,
  type ProductionItem,
} from "@/lib/shared/buildings/building-catalog";
import {
  affinities,
  worksites,
  type AffinityId,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";

export type FlowSettings = Partial<
  Record<BuildingId, { level: number; affinity: AffinityId }>
>;

export type FlowNode = {
  name: string;
  quantity: number;
  building?: BuildingId;
  level?: number;
  minimumLevel?: number;
  /** The building's levels that can make this item (minimumLevel and up). */
  levelOptions?: number[];
  pp?: number;
  source?: string;
  inputs: FlowNode[];
};

export type BlueprintChoice = { building: BuildingId; level: number };

export const rawResources = [
  ...new Set([
    ...worksites.flatMap((site) =>
      site.resource === "Ores"
        ? ["Iron Ore", "Tin Ore", "Copper Ore", "Rhodium Ore", "Vanadium Ore"]
        : [site.resource]
    ),
    "Trifoil Shards",
    "Cinder",
    "Vouchers",
    "DEC",
  ]),
];

export function getFlowWorksite(name: string) {
  return worksites.find(
    (site) =>
      site.resource === name ||
      (site.resource === "Ores" && name.endsWith(" Ore"))
  );
}

export function getWorksitePlotDescription(
  site: (typeof worksites)[number]
): string {
  const affinity = affinities.find(
    (entry) => site.plots === `Magical - ${entry.name}`
  );
  return affinity
    ? `Magical · ${affinity.name} · ${affinity.terrains}`
    : site.plots === "Occupied"
      ? "Occupied plots"
      : site.plots === "Kingdom"
        ? "Kingdom plots"
        : site.plots === "Any"
          ? "Any plot"
          : `Terrain: ${site.plots}`;
}

export function getFlowSource(name: string): string {
  if (name === "Trifoil Shards") return "Castle / Keep";
  return getFlowWorksite(name)?.name ?? "External resource";
}

export function sumBaseResources(flow: FlowNode): Map<string, number> {
  const totals = new Map<string, number>();
  function visit(node: FlowNode) {
    if (node.inputs.length === 0) {
      totals.set(node.name, (totals.get(node.name) ?? 0) + node.quantity);
      return;
    }
    node.inputs.forEach(visit);
  }
  visit(flow);
  return totals;
}

export function buildProductionFlow(
  catalog: BuildingCatalog,
  name: string,
  quantity: number,
  settings: FlowSettings,
  blueprint?: BlueprintChoice
): FlowNode {
  const blueprintItem = blueprint
    ? findBlueprint(catalog, blueprint.building, blueprint.level)
    : undefined;
  if (blueprint && !blueprintItem) {
    throw new Error(
      `No blueprint for ${blueprint.building} level ${blueprint.level}`
    );
  }
  const towerMinimum = blueprintItem?.unlocksAt ?? 1;
  const effectiveSettings: FlowSettings = blueprintItem
    ? {
        ...settings,
        "runology-tower": {
          level: Math.max(settings["runology-tower"]?.level ?? 1, towerMinimum),
          affinity: settings["runology-tower"]?.affinity ?? "life",
        },
      }
    : settings;
  function build(
    itemName: string,
    amount: number,
    ancestors: string[],
    item?: ProductionItem
  ): FlowNode {
    if (ancestors.includes(itemName)) {
      throw new Error(
        `Cyclic production recipe: ${[...ancestors, itemName].join(" -> ")}`
      );
    }

    item ??= catalog.productionItems.find((entry) => entry.name === itemName);
    if (!item) {
      return {
        name: itemName,
        quantity: amount,
        source: getFlowSource(itemName),
        inputs: [],
      };
    }

    const config = effectiveSettings[item.building];
    const minimumLevel = Math.max(
      item.unlocksAt,
      item.building === "runology-tower" ? towerMinimum : 1
    );
    const level = Math.max(config?.level ?? 1, minimumLevel);
    const building = findCatalogBuilding(catalog, item.building);
    const recipe = item.recipes[config?.affinity ?? "life"];
    const inputs = new Map<string, number>([
      [recipe.food.name, recipe.food.amount * amount],
    ]);
    for (const [resource, cost] of Object.entries(recipe.inputs)) {
      inputs.set(resource, (inputs.get(resource) ?? 0) + cost * amount);
    }

    return {
      name: itemName,
      quantity: amount,
      building: item.building,
      level,
      minimumLevel,
      levelOptions: levelNumbers(building).filter(
        (option) => option >= minimumLevel
      ),
      pp: recipe.pp * amount * (1 - workOrderDiscount(building, level)),
      inputs: [...inputs]
        .filter(([, inputAmount]) => inputAmount > 0)
        .map(([resource, inputAmount]) =>
          build(resource, inputAmount, [...ancestors, itemName])
        ),
    };
  }
  return blueprintItem
    ? build(blueprintItem.name, quantity, [], blueprintItem)
    : build(name, quantity, []);
}
