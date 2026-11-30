import {
  affinities,
  auraBlueprintResearchByLevel,
  blueprintFoodByLevel,
  blueprintPpByLevel,
  blueprintResearchByLevel,
  productionDiscount,
  productionItems,
  worksites,
  type AffinityId,
  type BuildingId,
  type ProductionItem,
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
  pp?: number;
  source?: string;
  inputs: FlowNode[];
};

export type BlueprintChoice = { building: BuildingId; level: number };

export const rawResources = [
  ...worksites.flatMap((site) =>
    site.resource === "Ores"
      ? ["Iron Ore", "Tin Ore", "Copper Ore", "Rhodium Ore", "Vanadium Ore"]
      : [site.resource]
  ),
  "Trifoil Shards",
  "Cinder",
  "Vouchers",
  "DEC",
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
  name: string,
  quantity: number,
  settings: FlowSettings,
  blueprint?: BlueprintChoice
): FlowNode {
  const towerMinimum = blueprint
    ? blueprint.building === "runology-tower"
      ? Math.max(1, blueprint.level - 1)
      : blueprint.level
    : 1;
  const effectiveSettings: FlowSettings = blueprint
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
    blueprintChoice?: BlueprintChoice
  ): FlowNode {
    if (ancestors.includes(itemName)) {
      throw new Error(
        `Cyclic production recipe: ${[...ancestors, itemName].join(" -> ")}`
      );
    }

    let item: ProductionItem | undefined = productionItems.find(
      (entry) => entry.name === itemName
    );
    if (blueprintChoice) {
      const index = blueprintChoice.level - 1;
      item = {
        name: itemName,
        building: "runology-tower",
        unlocksAt:
          blueprintChoice.building === "runology-tower"
            ? Math.max(1, blueprintChoice.level - 1)
            : blueprintChoice.level,
        costs: {
          pp: blueprintPpByLevel[index],
          elementalFood: blueprintFoodByLevel[index],
          Research:
            blueprintChoice.building === "aura-lab"
              ? auraBlueprintResearchByLevel[index]
              : blueprintResearchByLevel[index],
        },
      };
    }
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
    const affinity = affinities.find(
      (entry) => entry.id === (config?.affinity ?? "life")
    )!;
    const inputs = new Map<string, number>();
    for (const [key, cost] of Object.entries(item.costs)) {
      if (key === "pp") continue;
      const resource =
        key === "elementalFood"
          ? affinity.food
          : key === "elementalStone"
            ? affinity.stone
            : key === "magicalResource"
              ? affinity.magicalResource
              : key.startsWith("Grain (")
                ? "Grain"
                : key;
      if (!resource) continue;
      const multiplier =
        key === "Essence" &&
        item.building === "runology-tower" &&
        affinity.id === "neutral" &&
        !blueprintChoice
          ? 2
          : 1;
      inputs.set(
        resource,
        (inputs.get(resource) ?? 0) + cost * amount * multiplier
      );
    }

    return {
      name: itemName,
      quantity: amount,
      building: item.building,
      level,
      minimumLevel,
      pp: item.costs.pp * amount * (1 - productionDiscount[level - 1]),
      inputs: [...inputs].map(([resource, inputAmount]) =>
        build(resource, inputAmount, [...ancestors, itemName])
      ),
    };
  }
  return build(name, quantity, [], blueprint);
}
