import type {
  BuildingCatalog,
  ProductionItem,
} from "@/lib/shared/buildings/building-catalog";
import {
  buildingDefinitions,
  productionImages,
  splSymbolNames,
  type AffinityId,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";
import {
  buildProductionFlow,
  type FlowNode,
  type FlowSettings,
} from "@/lib/shared/buildings/production-flow";

/** Display name → SPL token symbol (inverse of `splSymbolNames`). */
const symbolByName: Record<string, string> = Object.fromEntries(
  Object.entries(splSymbolNames).map(([symbol, name]) => [name, symbol])
);

export type ResourcePreset = {
  name: string;
  /** The building that makes it (presets are grouped by it). */
  building: BuildingId;
  /** Image file in the building image set, if known. */
  image?: string;
  /** For a blueprint: the building and level it constructs. */
  blueprint?: { building: BuildingId; level: number };
  /** Base resources for one unit, keyed by SPL symbol (DEC excluded). */
  input: Record<string, number>;
  /** DEC the recipe consumes directly. */
  decExtra: number;
};

/**
 * One plot affinity for every building. The Mill is left on its default, as
 * on the Production Flow page (which has no affinity choice for it); levels
 * stay at the lowest level that can make each item.
 */
export function affinitySettings(affinity: AffinityId): FlowSettings {
  return Object.fromEntries(
    buildingDefinitions
      .filter((building) => building.id !== "mill")
      .map((building) => [building.id, { level: 1, affinity }])
  );
}

const symbolOf = (name: string) => symbolByName[name] ?? name;

/**
 * Inputs a preset keeps whole when not limited to base resources: everything
 * with its own trade hub pool (planks, bars, stones, foods), plus Research,
 * which has no pool but is how the blueprint recipes are written.
 */
export function keepWholeSymbols(pools: readonly string[]): Set<string> {
  return new Set([...pools, "RESEARCH"]);
}

/** A preset for `qty` units instead of one (amounts rounded to 6 decimals). */
export function scalePreset(
  preset: ResourcePreset,
  qty: number
): ResourcePreset {
  const scale = (amount: number) => Number((amount * qty).toFixed(6));
  return {
    ...preset,
    input: Object.fromEntries(
      Object.entries(preset.input).map(([symbol, amount]) => [
        symbol,
        scale(amount),
      ])
    ),
    decExtra: scale(preset.decExtra),
  };
}

/**
 * Inputs of a flow summed by SPL symbol. Leaves are base resources; with
 * `keepWhole`, an intermediate product whose symbol is in it (e.g. a refined
 * resource with its own trade hub pool) counts as-is instead of being broken
 * down. Without `keepWhole` this equals `sumBaseResources`.
 */
export function sumFlowInputs(
  flow: FlowNode,
  keepWhole?: ReadonlySet<string>
): Map<string, number> {
  const totals = new Map<string, number>();
  const visit = (node: FlowNode, isRoot: boolean) => {
    const symbol = symbolOf(node.name);
    if (node.inputs.length === 0 || (!isRoot && keepWhole?.has(symbol))) {
      totals.set(symbol, (totals.get(symbol) ?? 0) + node.quantity);
      return;
    }
    node.inputs.forEach((input) => visit(input, false));
  };
  visit(flow, true);
  return totals;
}

/** Blueprints grouped by the building they construct (app order), then level. */
export function blueprintsByTarget(catalog: BuildingCatalog) {
  const order = (id: BuildingId) =>
    buildingDefinitions.findIndex((building) => building.id === id);
  return [...catalog.blueprints].sort(
    (a, b) =>
      order(a.target.building) - order(b.target.building) ||
      a.target.level - b.target.level
  );
}

/**
 * One preset per thing a building makes (refined resources, food, stone,
 * crafted items and blueprints (by target building, then level)): the inputs for a single
 * unit, as the Production Flow page computes them (`buildProductionFlow`)
 * with every building on the given plot affinity. By default everything is
 * broken down to base resources (`sumBaseResources`); symbols in `keepWhole`
 * are bought as-is instead.
 */
export function productionPresets(
  catalog: BuildingCatalog,
  affinity: AffinityId = "life",
  keepWhole?: ReadonlySet<string>
): ResourcePreset[] {
  const settings = affinitySettings(affinity);
  const toPreset = (
    item: ProductionItem,
    flow: FlowNode,
    look: Pick<ResourcePreset, "image" | "blueprint">
  ): ResourcePreset => {
    const input: Record<string, number> = {};
    let decExtra = 0;
    for (const [symbol, amount] of sumFlowInputs(flow, keepWhole)) {
      if (symbol === "DEC") decExtra += amount;
      else input[symbol] = (input[symbol] ?? 0) + amount;
    }
    return {
      name: item.name,
      building: item.building,
      ...look,
      input,
      decExtra,
    };
  };
  return [
    ...catalog.productionItems.map((item) =>
      toPreset(item, buildProductionFlow(catalog, item.name, 1, settings), {
        image: productionImages[item.name],
      })
    ),
    ...blueprintsByTarget(catalog).map((item) =>
      toPreset(
        item,
        buildProductionFlow(catalog, item.name, 1, settings, item.target),
        { blueprint: item.target }
      )
    ),
  ];
}
