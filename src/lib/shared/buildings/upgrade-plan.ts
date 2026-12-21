import {
  findCatalogBuilding,
  type BuildingCatalog,
  type ProductionItem,
  type Recipe,
  type ResourceAmounts,
} from "@/lib/shared/buildings/building-catalog";
import {
  splSymbolNames,
  type AffinityId,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";
import { getFlowSource } from "@/lib/shared/buildings/production-flow";
import {
  WORK_ORDER_MAX_QTY,
  workOrderInput,
} from "@/lib/shared/buildings/work-order-estimate";

/**
 * Upgrade plan for one building: every level from the current one to the
 * target, the blueprints, and every refining step down to the resources
 * worksites produce, netted against what the player already holds.
 *
 * Pure: the numbers come from the building catalog (SPL
 * `/land/buildings/static`, `building-catalog.ts`), the work order helpers
 * (`work-order-estimate.ts`) and the caller's deed data (owned buildings,
 * worksite production per hour, inventory). Everything is keyed by display
 * name, like the catalog.
 */

/** A building the player owns that can take work orders. */
export interface UpgradeProducer {
  /** Unique per building (the plot id). */
  key: string;
  building: BuildingId;
  /** E.g. "Mill · plot 12 (region 41)". */
  label: string;
  level: number;
  affinity: AffinityId;
  /** PP per hour it works its queue with. */
  ppPerHour: number;
  /** Fraction off an order's PP at its level (0.1 = 10%). */
  ppDiscount: number;
  /** Outputs it is restricted to (display names); empty = unrestricted. */
  specializations: string[];
}

export interface UpgradePlanInput {
  catalog: BuildingCatalog;
  building: BuildingId;
  /** The building's plot affinity: decides its construction costs. */
  affinity: AffinityId;
  currentLevel: number;
  targetLevel: number;
  /**
   * PP per hour the building's staked workers produce, used for its
   * construction PP; null when unknown.
   */
  constructionPpPerHour: number | null;
  /** Held amounts by display name; missing = 0. */
  inventory: Record<string, number>;
  /** The player's buildings that can take work orders. */
  producers: UpgradeProducer[];
  /**
   * Net production per hour of each worksite resource (produced minus what
   * the worksites consume); null when the deed data could not be read.
   */
  ratesPerHour: Record<string, number> | null;
}

export interface UpgradeLevelStage {
  from: number;
  to: number;
  /** Construction cost: DEC, the affinity food and the materials. */
  materials: ResourceAmounts;
  blueprint: string | null;
  constructionPp: number;
  /** At `constructionPpPerHour`; null when that is unknown. */
  hours: number | null;
}

/** The work order building a step runs on. */
export interface StepProducer {
  key: string;
  label: string;
  building: BuildingId;
  level: number;
  affinity: AffinityId;
  ppPerHour: number;
  ppDiscount: number;
  /**
   * `owned`: the player's own building. `default`: none of theirs can make
   * it, so a rented one is assumed at the default PP (`basePpCap` of the
   * lowest level that makes it).
   */
  kind: "owned" | "default";
}

export interface CraftStep {
  item: string;
  building: BuildingId;
  isBlueprint: boolean;
  /** Needed in total (construction + the steps that use it). */
  required: number;
  inventory: number;
  /** What has to be made: max(0, required − inventory). */
  quantity: number;
  /** Inputs for `quantity`, food included. */
  inputs: ResourceAmounts;
  /** Work orders needed (SPL takes at most `WORK_ORDER_MAX_QTY` per order). */
  orders: number;
  producer: StepProducer;
  /** PP of the orders after the producer's level discount. */
  pp: number;
  /** Null when the producer has no PP rate. */
  hours: number | null;
  /**
   * Distance from the construction: 0 = used by the construction itself,
   * 1 = an input of such an item, ... Deeper steps run first.
   */
  depth: number;
}

export interface BaseResourceLine {
  name: string;
  /** Worksite (or other source) that provides it. */
  source: string;
  required: number;
  inventory: number;
  remaining: number;
  /** Net production per hour; null when the deed data is missing. */
  ratePerHour: number | null;
  /** Null when there is nothing to wait for (remaining 0) or no production. */
  hours: number | null;
}

/** A made item (refined, food, blueprint), also when inventory covers it all. */
export interface CraftedLine {
  name: string;
  building: BuildingId;
  isBlueprint: boolean;
  required: number;
  inventory: number;
  remaining: number;
}

export interface MissingProducer {
  building: BuildingId;
  /** Lowest level that can make the items. */
  minimumLevel: number;
  items: string[];
  /** The player owns one, but too low a level or specialized elsewhere. */
  ownedButUnfit: boolean;
  /** Null when no default PP is known for that level. */
  defaultPpPerHour: number | null;
}

export interface UpgradeTimes {
  /** Longest single resource: worksites produce in parallel. */
  harvestHours: number | null;
  /** Sum of all refining (non-blueprint) work order hours. */
  processingHours: number | null;
  /** Sum of all blueprint work order hours. */
  blueprintHours: number | null;
  /**
   * Work orders by depth: per depth, each building runs its orders one after
   * another and different buildings run at the same time; depths follow each
   * other (inputs first).
   */
  craftingHours: number | null;
  constructionHours: number | null;
  /** Harvest, then crafting, then the construction of every level. */
  totalHours: number | null;
  /** Why a time is missing. */
  incomplete: string[];
}

export interface UpgradePlan {
  levels: UpgradeLevelStage[];
  base: BaseResourceLine[];
  /** Every made item, construction order (outermost first). */
  crafted: CraftedLine[];
  /** The work orders still to run: crafted items with remaining > 0. */
  steps: CraftStep[];
  missingProducers: MissingProducer[];
  times: UpgradeTimes;
}

/** A catalog item (refined resource, food, blueprint) and its recipes. */
function findItem(
  catalog: BuildingCatalog,
  name: string
): ProductionItem | undefined {
  return (
    catalog.productionItems.find((item) => item.name === name) ??
    catalog.blueprints.find((item) => item.name === name)
  );
}

/** Recipe PP per hour a producer achieves: higher finishes an order sooner. */
function speedOf(producer: { ppPerHour: number; ppDiscount: number }): number {
  return producer.ppDiscount < 1
    ? producer.ppPerHour / (1 - producer.ppDiscount)
    : producer.ppPerHour;
}

function add(target: Record<string, number>, name: string, amount: number) {
  target[name] = (target[name] ?? 0) + amount;
}

export class UpgradePlanError extends Error {}

export function planBuildingUpgrade(input: UpgradePlanInput): UpgradePlan {
  const { catalog, inventory } = input;
  const target = findCatalogBuilding(catalog, input.building);
  const maxLevel = target.levels.at(-1)?.level ?? 0;
  if (input.targetLevel <= input.currentLevel) {
    throw new UpgradePlanError(
      "The target level must be higher than the current level."
    );
  }
  if (input.targetLevel > maxLevel) {
    throw new UpgradePlanError(`${target.name} goes up to level ${maxLevel}.`);
  }

  // ── Construction: every level after the current one ──────────────────────
  const levels: UpgradeLevelStage[] = [];
  const gross: Record<string, number> = {};
  for (
    let level = input.currentLevel + 1;
    level <= input.targetLevel;
    level++
  ) {
    const stats = target.levels.find((entry) => entry.level === level);
    if (!stats) {
      throw new UpgradePlanError(
        `No construction data for ${target.name} level ${level}.`
      );
    }
    const materials = stats.constructionCosts[input.affinity];
    for (const [name, amount] of Object.entries(materials)) {
      add(gross, name, amount);
    }
    if (stats.blueprint) add(gross, stats.blueprint, 1);
    levels.push({
      from: level - 1,
      to: level,
      materials,
      blueprint: stats.blueprint,
      constructionPp: stats.constructionPp,
      hours:
        input.constructionPpPerHour && input.constructionPpPerHour > 0
          ? stats.constructionPp / input.constructionPpPerHour
          : null,
    });
  }

  // ── Who makes each item, and its recipe ──────────────────────────────────
  const producerOf = new Map<string, StepProducer>();
  const recipeOf = new Map<string, Recipe>();
  const missing = new Map<string, MissingProducer>();
  function choose(name: string, item: ProductionItem) {
    if (producerOf.has(name)) return;
    const fits = input.producers.filter(
      (producer) =>
        producer.building === item.building &&
        producer.level >= item.unlocksAt &&
        (producer.specializations.length === 0 ||
          producer.specializations.includes(name))
    );
    const best = fits.sort((a, b) => speedOf(b) - speedOf(a))[0];
    if (best) {
      producerOf.set(name, { ...best, kind: "owned" });
      recipeOf.set(name, item.recipes[best.affinity]);
      return;
    }
    const building = findCatalogBuilding(catalog, item.building);
    const stats = building.levels.find(
      (entry) => entry.level >= item.unlocksAt
    );
    const defaultPp = stats && stats.basePpCap > 0 ? stats.basePpCap : null;
    const key = `${item.building}:${stats?.level ?? item.unlocksAt}`;
    const entry = missing.get(key) ?? {
      building: item.building,
      minimumLevel: stats?.level ?? item.unlocksAt,
      items: [],
      ownedButUnfit: input.producers.some((p) => p.building === item.building),
      defaultPpPerHour: defaultPp,
    };
    entry.items.push(name);
    missing.set(key, entry);
    producerOf.set(name, {
      // One rented building per type: its orders run one after another.
      key: `default:${item.building}`,
      label: `${building.name} level ${entry.minimumLevel} (rented, default PP)`,
      building: item.building,
      level: entry.minimumLevel,
      // Construction food and stone follow the upgraded building's affinity;
      // a rented building's is unknown, so the same affinity is assumed.
      affinity: input.affinity,
      ppPerHour: defaultPp ?? 0,
      ppDiscount: stats?.ppDiscount ?? 0,
      kind: "default",
    });
    recipeOf.set(name, item.recipes[input.affinity]);
  }

  // ── Depth of each item (longest path from the construction) ──────────────
  const depth = new Map<string, number>();
  function visit(name: string, level: number, path: string[]) {
    if (path.includes(name)) {
      throw new UpgradePlanError(
        `Circular recipe: ${[...path, name].join(" → ")}`
      );
    }
    if ((depth.get(name) ?? -1) >= level) return;
    depth.set(name, level);
    const item = findItem(catalog, name);
    if (!item) return;
    choose(name, item);
    const recipe = recipeOf.get(name)!;
    for (const input of [recipe.food.name, ...Object.keys(recipe.inputs)]) {
      visit(input, level + 1, [...path, name]);
    }
  }
  for (const name of Object.keys(gross)) visit(name, 0, []);

  // ── Net requirements, construction first so shared inputs add up ─────────
  const steps: CraftStep[] = [];
  const crafted: CraftedLine[] = [];
  const order = [...depth.entries()].sort((a, b) => a[1] - b[1]);
  for (const [name, itemDepth] of order) {
    const recipe = recipeOf.get(name);
    if (!recipe) continue;
    const required = gross[name] ?? 0;
    const held = Math.max(0, inventory[name] ?? 0);
    const quantity = Math.max(0, required - held);
    const item = findItem(catalog, name)!;
    const isBlueprint = catalog.blueprints.some((entry) => entry.name === name);
    if (required > 0) {
      crafted.push({
        name,
        building: item.building,
        isBlueprint,
        required,
        inventory: held,
        remaining: quantity,
      });
    }
    if (quantity <= 0) continue;
    const producer = producerOf.get(name)!;
    const inputs: ResourceAmounts = {};
    if (recipe.food.amount > 0) {
      add(
        inputs,
        recipe.food.name,
        workOrderInput(recipe.food.amount, quantity)
      );
    }
    for (const [resource, perUnit] of Object.entries(recipe.inputs)) {
      add(inputs, resource, workOrderInput(perUnit, quantity));
    }
    for (const [resource, amount] of Object.entries(inputs)) {
      add(gross, resource, amount);
    }
    const pp = recipe.pp * quantity * (1 - producer.ppDiscount);
    steps.push({
      item: name,
      building: item.building,
      isBlueprint,
      required,
      inventory: held,
      quantity,
      inputs,
      orders: Math.ceil(quantity / WORK_ORDER_MAX_QTY),
      producer,
      pp,
      hours: producer.ppPerHour > 0 ? pp / producer.ppPerHour : null,
      depth: itemDepth,
    });
  }

  // ── Worksite resources ────────────────────────────────────────────────────
  const base: BaseResourceLine[] = order
    .filter(([name]) => !recipeOf.has(name) && (gross[name] ?? 0) > 0)
    .map(([name]) => {
      const required = gross[name];
      const held = Math.max(0, inventory[name] ?? 0);
      const remaining = Math.max(0, required - held);
      const rate = input.ratesPerHour ? (input.ratesPerHour[name] ?? 0) : null;
      return {
        name,
        source: name === "DEC" ? "Wallet" : getFlowSource(name),
        required,
        inventory: held,
        remaining,
        ratePerHour: rate,
        hours:
          remaining > 0 && rate !== null && rate > 0 ? remaining / rate : null,
      };
    });

  return {
    levels,
    base,
    crafted,
    steps,
    // Only the buildings a remaining work order needs.
    missingProducers: [...missing.values()]
      .map((entry) => ({
        ...entry,
        items: entry.items.filter((name) =>
          steps.some((step) => step.item === name)
        ),
      }))
      .filter((entry) => entry.items.length > 0),
    times: planTimes(base, steps, levels, input.ratesPerHour !== null),
  };
}

function sumHours(values: (number | null)[]): number | null {
  return values.some((value) => value === null)
    ? null
    : values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

function planTimes(
  base: BaseResourceLine[],
  steps: CraftStep[],
  levels: UpgradeLevelStage[],
  haveRates: boolean
): UpgradeTimes {
  const incomplete: string[] = [];

  const short = base.filter((line) => line.remaining > 0);
  const unproduced = short.filter((line) => line.hours === null);
  if (!haveRates && short.length > 0) {
    incomplete.push(
      "Worksite production could not be read, so the collection time is unknown."
    );
  } else {
    const names = (lines: BaseResourceLine[]) =>
      lines.map((line) => line.name).join(", ");
    const consumed = unproduced.filter((line) => (line.ratePerHour ?? 0) < 0);
    const none = unproduced.filter((line) => (line.ratePerHour ?? 0) >= 0);
    if (none.length > 0) {
      incomplete.push(
        `Nothing you own produces ${names(none)}: buy or transfer the rest.`
      );
    }
    if (consumed.length > 0) {
      incomplete.push(
        `Your worksites use more ${names(consumed)} than they produce, so it never builds up: buy or transfer the rest.`
      );
    }
  }
  const harvestHours =
    unproduced.length > 0 || (!haveRates && short.length > 0)
      ? null
      : Math.max(0, ...short.map((line) => line.hours ?? 0));

  const noRate = steps.filter((step) => step.hours === null);
  if (noRate.length > 0) {
    incomplete.push(
      `No PP rate for ${noRate.map((step) => step.item).join(", ")}.`
    );
  }
  const processingHours = sumHours(
    steps.filter((step) => !step.isBlueprint).map((step) => step.hours)
  );
  const blueprintHours = sumHours(
    steps.filter((step) => step.isBlueprint).map((step) => step.hours)
  );
  let craftingHours: number | null = noRate.length > 0 ? null : 0;
  if (craftingHours !== null) {
    const depths = [...new Set(steps.map((step) => step.depth))];
    for (const depth of depths) {
      const perBuilding: Record<string, number> = {};
      for (const step of steps.filter((entry) => entry.depth === depth)) {
        add(perBuilding, step.producer.key, step.hours ?? 0);
      }
      craftingHours += Math.max(0, ...Object.values(perBuilding));
    }
  }

  const constructionHours = sumHours(levels.map((level) => level.hours));
  if (constructionHours === null) {
    incomplete.push(
      "The building's own PP per hour is unknown, so its construction time is too."
    );
  }

  return {
    harvestHours,
    processingHours,
    blueprintHours,
    craftingHours,
    constructionHours,
    totalHours:
      harvestHours === null ||
      craftingHours === null ||
      constructionHours === null
        ? null
        : harvestHours + craftingHours + constructionHours,
    incomplete,
  };
}

export interface ChecklistItem {
  id: string;
  label: string;
}

/**
 * What to do, inputs first: collect the missing worksite resources, run the
 * work orders deepest first, then construct each level in turn.
 */
export function upgradeChecklist(
  plan: UpgradePlan,
  buildingName: string
): ChecklistItem[] {
  const fmt = (n: number) =>
    n.toLocaleString("en-US", { maximumFractionDigits: 3 });
  return [
    ...plan.base
      .filter((line) => line.remaining > 0)
      .map((line) => ({
        id: `collect:${line.name}`,
        label: `Collect ${fmt(line.remaining)} more ${line.name}`,
      })),
    ...[...plan.steps]
      .sort((a, b) => b.depth - a.depth)
      .map((step) => ({
        id: `make:${step.item}`,
        label: `${step.isBlueprint ? "Craft" : "Produce"} ${fmt(step.quantity)} ${step.item} (${step.producer.label})`,
      })),
    ...plan.levels.map((level) => ({
      id: `level:${level.to}`,
      label: `Upgrade ${buildingName} to level ${level.to}`,
    })),
  ];
}

/** SPL symbol → catalog display name, blueprints included. */
export function catalogSymbolNames(
  catalog: BuildingCatalog
): Record<string, string> {
  const names: Record<string, string> = { ...splSymbolNames };
  for (const building of catalog.buildings) {
    for (const level of building.levels) {
      if (level.blueprintSymbol && level.blueprint) {
        names[level.blueprintSymbol] = level.blueprint;
      }
    }
  }
  return names;
}

/** Re-keys SPL symbol amounts by display name (unknown symbols kept as is). */
export function amountsByName(
  bySymbol: Record<string, number>,
  names: Record<string, string>
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [symbol, amount] of Object.entries(bySymbol)) {
    add(out, names[symbol] ?? symbol, amount);
  }
  return out;
}
