import {
  findCatalogBuilding,
  type BuildingCatalog,
  type ProductionItem,
  type Recipe,
  type ResourceAmounts,
} from "@/lib/shared/buildings/building-catalog";
import {
  affinities,
  splSymbolNames,
  type AffinityId,
  type BuildingId,
} from "@/lib/shared/buildings/building-data";
import { getFlowSource } from "@/lib/shared/buildings/production-flow";
import {
  roundQty,
  WORK_ORDER_MAX_QTY,
  WORK_ORDER_MIN_QTY,
  workOrderInput,
  workOrderQtyForNet,
} from "@/lib/shared/buildings/work-order-estimate";
import { TAX_RATE } from "@/lib/shared/statics";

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
  /** Share its workers eat more or less (-0.1 = 10% less), as SPL applies it. */
  foodDiscount: number;
  /** Outputs it is restricted to (display names); empty = unrestricted. */
  specializations: string[];
}

/**
 * Another player's building (or one of yours the player's own reads missed)
 * found on the market for an item none of the player's buildings can make.
 */
export interface MarketProducer {
  /** Unique per building (`market:<plot id>`). */
  key: string;
  building: BuildingId;
  label: string;
  level: number;
  affinity: AffinityId;
  ppPerHour: number;
  ppDiscount: number;
  /** Share its workers eat more or less (-0.1 = 10% less), as SPL applies it. */
  foodDiscount: number;
  /** Fraction of the output the owner keeps (0.05 = 5%); 0 on your own. */
  rentPercent: number;
  /** Hours until its queue reaches a new order (SPL's expected start). */
  waitHours: number;
}

/**
 * Which of the player's capable buildings make an item. `split`: divided over
 * all of them so they finish together. `single`: all on the one
 * with the most PP, which usually takes longer than a split.
 */
export type AssignmentMode = "split" | "single";

export interface ProducerAssignment {
  /** Applies to every item without a pick. */
  mode: AssignmentMode;
  /**
   * Item (display name) → key of the one building that makes all of it. A
   * building that can't make the item is ignored.
   */
  picks: Record<string, string>;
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
  /** Default: `single` without picks. */
  assignment?: ProducerAssignment;
  /**
   * Net production per hour of each worksite resource (produced minus what
   * the worksites consume); null when the deed data could not be read.
   */
  ratesPerHour: Record<string, number> | null;
  /**
   * Market buildings by item (display name): used for an item none of the
   * player's buildings can make, before the default-PP fallback.
   */
  marketProducers?: Record<string, MarketProducer>;
  /** Simulated PP per hour by producer key (`StepProducer.key`). */
  ppOverrides?: Record<string, number>;
  /** Simulated net production per hour by resource (display name). */
  rateOverrides?: Record<string, number>;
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
  /** The PP per hour used: the override when there is one. */
  ppPerHour: number;
  /** The building's own (or default) PP per hour, before any override. */
  basePpPerHour: number;
  ppOverridden: boolean;
  ppDiscount: number;
  /** Share its workers eat more or less (-0.1 = 10% less), as SPL applies it. */
  foodDiscount: number;
  /**
   * `owned`: the player's own building. `market`: a building found on the
   * market (rented). `default`: none found, so a rented one is assumed at the
   * default PP (`basePpCap` of the lowest level that makes it).
   */
  kind: "owned" | "market" | "default";
  /** Output share kept as rent (market only; 0 otherwise). */
  rentPercent: number;
  /** Queue wait before its first order starts (market only; 0 otherwise). */
  waitHours: number;
}

/** One of the player's buildings that can make an item. */
export interface StepOption extends StepProducer {
  /**
   * What the choice of building decides or asks for: its food, then the
   * affinity stone and magic resource in its recipe (display names).
   */
  needs: string[];
}

/** The share of a step one building makes. */
export interface CraftPart {
  producer: StepProducer;
  /** What this building has to leave the player with. */
  quantity: number;
  /**
   * What to order so `quantity` is left after the kingdom tax and, on a
   * rented building, the rent.
   */
  orderQuantity: number;
  /** Inputs for `orderQuantity`, food included (the building's own affinity). */
  inputs: ResourceAmounts;
  /** Work orders needed (SPL takes at most `WORK_ORDER_MAX_QTY` per order). */
  orders: number;
  /** PP of the orders after the producer's level discount. */
  pp: number;
  /** Null when the producer has no PP rate. */
  hours: number | null;
}

/** One item to make; the amounts are the totals over its parts. */
export interface CraftStep {
  item: string;
  building: BuildingId;
  isBlueprint: boolean;
  /** Needed in total (construction + the steps that use it). */
  required: number;
  inventory: number;
  /** What has to be made: max(0, required − inventory). */
  quantity: number;
  orderQuantity: number;
  inputs: ResourceAmounts;
  /** Never empty; more than one when split over the player's buildings. */
  parts: CraftPart[];
  /** The player's buildings that can make it, fastest first. */
  options: StepOption[];
  /** Key of the building the player picked for it; null = the overall mode. */
  pick: string | null;
  /** Building hours, added up over the parts (which run at the same time). */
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
  /** Net production per hour used (the override when there is one); null when unknown. */
  ratePerHour: number | null;
  /** The measured net per hour, before any override; null when unknown. */
  baseRatePerHour: number | null;
  rateOverridden: boolean;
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

/** Work order hours of one building: its queue wait plus its orders in turn. */
export interface ProducerLoad {
  key: string;
  label: string;
  hours: number;
}

/** What sets the time before construction can start. */
export type UpgradeBottleneck =
  | { kind: "harvest"; resource: string; hours: number }
  | { kind: "crafting"; producer: string; hours: number }
  | null;

export interface UpgradeTimes {
  /** Longest single resource: worksites produce in parallel. */
  harvestHours: number | null;
  /** Sum of all refining (non-blueprint) work order hours. */
  processingHours: number | null;
  /** Sum of all blueprint work order hours. */
  blueprintHours: number | null;
  /** Per building: its queue wait plus all its orders, busiest first. */
  producerLoads: ProducerLoad[];
  /**
   * The busiest building's load: different buildings work at the same time,
   * one building runs its orders in turn.
   */
  craftingHours: number | null;
  constructionHours: number | null;
  /**
   * Collection and work orders overlap (orders start on the first resources
   * and refined items, and keep going while the rest comes in), so the
   * slower of the two, then the construction of every level.
   */
  totalHours: number | null;
  bottleneck: UpgradeBottleneck;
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

const AFFINITY_INPUTS = new Set<string>(
  affinities.flatMap(({ stone, magicalResource }) =>
    magicalResource ? [stone, magicalResource] : [stone]
  )
);

/** A recipe's food, affinity stone and magic resource (`StepOption.needs`). */
function buildingNeeds(recipe: Recipe): string[] {
  return [
    ...(recipe.food.amount > 0 ? [recipe.food.name] : []),
    ...Object.keys(recipe.inputs).filter((name) => AFFINITY_INPUTS.has(name)),
  ];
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

/** Times the split is redone against the other items' loads. */
const BALANCE_ROUNDS = 6;

/**
 * Divides `quantity` so the buildings finish at the same time, given the hours
 * each is already busy: the one free soonest is filled first. A building whose
 * share would be under SPL's smallest order is left out.
 */
function splitQuantity(
  quantity: number,
  buildings: { key: string; busyHours: number; perHour: number }[]
): Map<string, number> {
  let pool = buildings;
  while (pool.length > 1) {
    const byStart = [...pool].sort((a, b) => a.busyHours - b.busyHours);
    let speed = 0;
    let offset = 0;
    let end = Infinity;
    for (const building of byStart) {
      if (building.busyHours >= end) break;
      speed += building.perHour;
      offset += building.perHour * building.busyHours;
      end = (quantity + offset) / speed;
    }
    const shares = pool.map((b) => ({
      key: b.key,
      share: Math.max(0, end - b.busyHours) * b.perHour,
    }));
    const smallest = shares.reduce((a, b) => (b.share < a.share ? b : a));
    if (smallest.share >= WORK_ORDER_MIN_QTY) {
      const out = new Map<string, number>();
      let left = quantity;
      shares.forEach(({ key, share }, i) => {
        const part = i === shares.length - 1 ? roundQty(left) : roundQty(share);
        out.set(key, part);
        left -= part;
      });
      return out;
    }
    // Nothing can be split off: the one that is done with all of it first.
    if (quantity < 2 * WORK_ORDER_MIN_QTY) break;
    pool = pool.filter((b) => b.key !== smallest.key);
  }
  const doneAt = (b: (typeof buildings)[number]) =>
    b.busyHours + quantity / b.perHour;
  const first = pool.reduce((a, b) => (doneAt(b) < doneAt(a) ? b : a));
  return new Map([[first.key, quantity]]);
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
  const ppOverrides = input.ppOverrides ?? {};
  function stepProducer(
    producer: Omit<StepProducer, "basePpPerHour" | "ppOverridden">
  ): StepProducer {
    const override = ppOverrides[producer.key];
    const overridden = override !== undefined;
    return {
      ...producer,
      basePpPerHour: producer.ppPerHour,
      ppPerHour: overridden ? override : producer.ppPerHour,
      ppOverridden: overridden,
    };
  }
  const mode = input.assignment?.mode ?? "single";
  const picks = input.assignment?.picks ?? {};
  /** Per item: the buildings it may be made on, and the player's to pick from. */
  interface ItemProducers {
    used: StepProducer[];
    options: StepOption[];
    pick: string | null;
  }
  const producersOf = new Map<string, ItemProducers>();
  const missing = new Map<string, MissingProducer>();
  function choose(name: string, item: ProductionItem): ItemProducers {
    const options = input.producers
      .filter(
        (producer) =>
          producer.building === item.building &&
          producer.level >= item.unlocksAt &&
          (producer.specializations.length === 0 ||
            producer.specializations.includes(name))
      )
      .map(({ specializations: _unused, ...owned }) => {
        void _unused;
        return stepProducer({
          ...owned,
          kind: "owned",
          rentPercent: 0,
          waitHours: 0,
        });
      })
      .sort((a, b) => speedOf(b) - speedOf(a));
    if (options.length > 0) {
      const picked = options.find((option) => option.key === picks[name]);
      // A building without PP can't take a share.
      const working = options.filter((option) => option.ppPerHour > 0);
      const used = picked
        ? [picked]
        : mode === "split" && working.length > 0
          ? working
          : [options[0]];
      return {
        used,
        options: options.map((option) => ({
          ...option,
          needs: buildingNeeds(item.recipes[option.affinity]),
        })),
        pick: picked?.key ?? null,
      };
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
    const market = input.marketProducers?.[name];
    const rented =
      market && market.building === item.building
        ? stepProducer({ ...market, kind: "market" })
        : stepProducer({
            // One rented building per type: its orders run one after another.
            key: `default:${item.building}`,
            label: `${building.name} level ${entry.minimumLevel} (rented, default PP)`,
            building: item.building,
            level: entry.minimumLevel,
            // Construction food and stone follow the upgraded building's
            // affinity; a rented building's is unknown, so the same is assumed.
            affinity: input.affinity,
            ppPerHour: defaultPp ?? 0,
            ppDiscount: stats?.ppDiscount ?? 0,
            foodDiscount: 0,
            kind: "default",
            rentPercent: 0,
            waitHours: 0,
          });
    return { used: [rented], options: [], pick: null };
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
    let producers = producersOf.get(name);
    if (!producers) {
      producers = choose(name, item);
      producersOf.set(name, producers);
    }
    // Each building's affinity has its own recipe.
    const ingredients = new Set(
      producers.used.flatMap(({ affinity }) => {
        const recipe = item.recipes[affinity];
        return [recipe.food.name, ...Object.keys(recipe.inputs)];
      })
    );
    for (const ingredient of ingredients) {
      visit(ingredient, level + 1, [...path, name]);
    }
  }
  for (const name of Object.keys(gross)) visit(name, 0, []);

  // ── Net requirements, construction first so shared inputs add up ─────────
  const order = [...depth.entries()].sort((a, b) => a[1] - b[1]);
  function makePart(
    item: ProductionItem,
    producer: StepProducer,
    quantity: number
  ): CraftPart {
    const recipe = item.recipes[producer.affinity];
    // Every order pays the kingdom tax, a rented building's owner also keeps
    // the rent, both out of the output: order enough to be left with
    // `quantity` (the transport fee is left out: the output region is
    // unknown).
    const orderQuantity = workOrderQtyForNet({
      taxRate: TAX_RATE,
      rentRate: producer.rentPercent,
      differentRegion: false,
      net: quantity,
    });
    const inputs: ResourceAmounts = {};
    if (recipe.food.amount > 0) {
      add(
        inputs,
        recipe.food.name,
        roundQty(
          workOrderInput(recipe.food.amount, orderQuantity) *
            (1 + producer.foodDiscount)
        )
      );
    }
    for (const [resource, perUnit] of Object.entries(recipe.inputs)) {
      add(inputs, resource, workOrderInput(perUnit, orderQuantity));
    }
    const pp = recipe.pp * orderQuantity * (1 - producer.ppDiscount);
    return {
      producer,
      quantity,
      orderQuantity,
      inputs,
      orders: Math.ceil(orderQuantity / WORK_ORDER_MAX_QTY),
      pp,
      hours: producer.ppPerHour > 0 ? pp / producer.ppPerHour : null,
    };
  }

  /**
   * Every step with its needs. `previous` is the last round's steps: a split
   * also counts what those put on a building for items not yet reached here.
   */
  function makeSteps(previous: CraftStep[]) {
    const required = { ...gross };
    const steps: CraftStep[] = [];
    const crafted: CraftedLine[] = [];
    for (const [name, itemDepth] of order) {
      const producers = producersOf.get(name);
      if (!producers) continue;
      const needed = required[name] ?? 0;
      const held = Math.max(0, inventory[name] ?? 0);
      const quantity = Math.max(0, needed - held);
      const item = findItem(catalog, name)!;
      const isBlueprint = catalog.blueprints.some(
        (entry) => entry.name === name
      );
      if (needed > 0) {
        crafted.push({
          name,
          building: item.building,
          isBlueprint,
          required: needed,
          inventory: held,
          remaining: quantity,
        });
      }
      if (quantity <= 0) continue;
      const { used, options, pick } = producers;
      let shares = new Map([[used[0].key, quantity]]);
      if (used.length > 1) {
        const made = new Set(steps.map((step) => step.item));
        const others = [
          ...steps,
          ...previous.filter(
            (step) => step.item !== name && !made.has(step.item)
          ),
        ].flatMap((step) => step.parts);
        shares = splitQuantity(
          quantity,
          used.map((producer) => ({
            key: producer.key,
            busyHours: others
              .filter((part) => part.producer.key === producer.key)
              .reduce((sum, part) => sum + (part.hours ?? 0), 0),
            perHour:
              (speedOf(producer) * (1 - TAX_RATE)) /
              item.recipes[producer.affinity].pp,
          }))
        );
      }
      const parts = used
        .filter((producer) => shares.has(producer.key))
        .map((producer) => makePart(item, producer, shares.get(producer.key)!));
      const inputs: ResourceAmounts = {};
      for (const part of parts) {
        for (const [resource, amount] of Object.entries(part.inputs)) {
          add(inputs, resource, amount);
          add(required, resource, amount);
        }
      }
      steps.push({
        item: name,
        building: item.building,
        isBlueprint,
        required: needed,
        inventory: held,
        quantity,
        orderQuantity: parts.reduce((sum, part) => sum + part.orderQuantity, 0),
        inputs,
        parts,
        options,
        pick,
        hours: sumHours(parts.map((part) => part.hours)),
        depth: itemDepth,
      });
    }
    return { steps, crafted, required };
  }

  const busiest = (steps: CraftStep[]) => producerLoadsOf(steps)[0]?.hours ?? 0;
  let made = makeSteps([]);
  if (made.steps.some((step) => step.parts.length > 1)) {
    let round = made;
    for (let i = 1; i < BALANCE_ROUNDS; i++) {
      round = makeSteps(round.steps);
      if (busiest(round.steps) < busiest(made.steps)) made = round;
    }
  }
  const { steps, crafted, required: totals } = made;

  // ── Worksite resources ────────────────────────────────────────────────────
  const base: BaseResourceLine[] = order
    .filter(([name]) => !producersOf.has(name) && (totals[name] ?? 0) > 0)
    .map(([name]) => {
      const required = totals[name];
      const held = Math.max(0, inventory[name] ?? 0);
      const remaining = Math.max(0, required - held);
      const measured = input.ratesPerHour
        ? (input.ratesPerHour[name] ?? 0)
        : null;
      const override = input.rateOverrides?.[name];
      const rate = override ?? measured;
      return {
        name,
        source: name === "DEC" ? "Wallet" : getFlowSource(name),
        required,
        inventory: held,
        remaining,
        ratePerHour: rate,
        baseRatePerHour: measured,
        rateOverridden: override !== undefined,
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

/** Hours per building over every step, busiest first. */
function producerLoadsOf(steps: CraftStep[]): ProducerLoad[] {
  const loads = new Map<string, ProducerLoad>();
  for (const { producer, hours } of steps.flatMap((step) => step.parts)) {
    const load = loads.get(producer.key) ?? {
      key: producer.key,
      label: producer.label,
      hours: producer.waitHours,
    };
    load.hours += hours ?? 0;
    loads.set(producer.key, load);
  }
  return [...loads.values()].sort((a, b) => b.hours - a.hours);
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
  const slowestResource = short.reduce<BaseResourceLine | null>(
    (slowest, line) =>
      (line.hours ?? 0) > (slowest?.hours ?? 0) ? line : slowest,
    null
  );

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
  const producerLoads = producerLoadsOf(steps);
  const craftingHours =
    noRate.length > 0 ? null : (producerLoads[0]?.hours ?? 0);

  const constructionHours = sumHours(levels.map((level) => level.hours));
  if (constructionHours === null) {
    incomplete.push(
      "The building's own PP per hour is unknown, so its construction time is too."
    );
  }

  let bottleneck: UpgradeBottleneck = null;
  if (harvestHours !== null && craftingHours !== null) {
    if (harvestHours >= craftingHours && slowestResource && harvestHours > 0) {
      bottleneck = {
        kind: "harvest",
        resource: slowestResource.name,
        hours: harvestHours,
      };
    } else if (craftingHours > 0 && producerLoads[0]) {
      bottleneck = {
        kind: "crafting",
        producer: producerLoads[0].label,
        hours: craftingHours,
      };
    }
  }

  return {
    harvestHours,
    processingHours,
    blueprintHours,
    producerLoads,
    craftingHours,
    constructionHours,
    totalHours:
      harvestHours === null ||
      craftingHours === null ||
      constructionHours === null
        ? null
        : Math.max(harvestHours, craftingHours) + constructionHours,
    bottleneck,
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
      .flatMap((step) =>
        step.parts.map((part) => ({
          id:
            step.parts.length > 1
              ? `make:${step.item}:${part.producer.key}`
              : `make:${step.item}`,
          label: `${step.isBlueprint ? "Craft" : "Produce"} ${fmt(part.quantity)} ${step.item}: order ${fmt(part.orderQuantity)} (tax${
            part.producer.rentPercent > 0
              ? ` + ${fmt(part.producer.rentPercent * 100)}% rent`
              : ""
          }) on ${part.producer.label}`,
        }))
      ),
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
