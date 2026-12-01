import type { BuildingCatalog } from "@/lib/shared/buildings/building-catalog";
import {
  buildingDefinitions,
  productionImages,
  splSymbolNames,
  type AffinityId,
} from "@/lib/shared/buildings/building-data";
import {
  buildProductionFlow,
  type FlowNode,
  type FlowSettings,
} from "@/lib/shared/buildings/production-flow";

/** Buildings whose products are the crafted items (scrolls, potions, kits...). */
const CRAFTING_BUILDINGS = ["artifice-assembly", "arcane-dispensary"];

/** Display name → SPL token symbol (inverse of `splSymbolNames`). */
const symbolByName: Record<string, string> = Object.fromEntries(
  Object.entries(splSymbolNames).map(([symbol, name]) => [name, symbol])
);

export type ResourcePreset = {
  name: string;
  /** Image file in the building image set, if known. */
  image?: string;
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

/**
 * One preset per crafted item: the inputs for a single unit, as the
 * Production Flow page computes them (`buildProductionFlow`) with every
 * building on the given plot affinity. By default everything is broken down
 * to base resources (`sumBaseResources`); symbols in `keepWhole` are bought
 * as-is instead.
 */
export function craftedItemPresets(
  catalog: BuildingCatalog,
  affinity: AffinityId = "life",
  keepWhole?: ReadonlySet<string>
): ResourcePreset[] {
  const settings = affinitySettings(affinity);
  return catalog.productionItems
    .filter((item) => CRAFTING_BUILDINGS.includes(item.building))
    .map((item) => {
      const totals = sumFlowInputs(
        buildProductionFlow(catalog, item.name, 1, settings),
        keepWhole
      );
      const input: Record<string, number> = {};
      let decExtra = 0;
      for (const [symbol, amount] of totals) {
        if (symbol === "DEC") decExtra += amount;
        else input[symbol] = (input[symbol] ?? 0) + amount;
      }
      return {
        name: item.name,
        image: productionImages[item.name],
        input,
        decExtra,
      };
    });
}
