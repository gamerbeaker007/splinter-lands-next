import { describe, expect, it } from "vitest";
import {
  findCatalogBuilding,
  mapBuildingCatalog,
} from "@/lib/shared/buildings/building-catalog";
import {
  planBuildingUpgrade,
  upgradeChecklist,
  UpgradePlanError,
  type UpgradePlanInput,
  type UpgradeProducer,
} from "@/lib/shared/buildings/upgrade-plan";
import buildingsStatic from "@/lib/shared/fixtures/buildingsStatic.json";
import type { SplBuildingsStaticResponse } from "@/types/spl/buildingsStatic";

const catalog = mapBuildingCatalog(
  (buildingsStatic as SplBuildingsStaticResponse).data
);
const mill = findCatalogBuilding(catalog, "mill");

const input = (over: Partial<UpgradePlanInput> = {}): UpgradePlanInput => ({
  catalog,
  building: "mill",
  affinity: "life",
  currentLevel: 1,
  targetLevel: 2,
  constructionPpPerHour: 10_000,
  inventory: {},
  producers: [],
  ratesPerHour: {},
  ...over,
});

const producer = (over: Partial<UpgradeProducer>): UpgradeProducer => ({
  key: "1",
  building: "sawmill",
  label: "Sawmill",
  level: 1,
  affinity: "life",
  ppPerHour: 10_000,
  ppDiscount: 0,
  specializations: [],
  ...over,
});

const step = (plan: ReturnType<typeof planBuildingUpgrade>, item: string) =>
  plan.steps.find((entry) => entry.item === item);
const base = (plan: ReturnType<typeof planBuildingUpgrade>, name: string) =>
  plan.base.find((entry) => entry.name === name);

describe("planBuildingUpgrade", () => {
  it("takes one level's construction cost, blueprint and PP from the catalog", () => {
    const plan = planBuildingUpgrade(input());
    const level2 = mill.levels.find((entry) => entry.level === 2)!;
    expect(plan.levels).toEqual([
      {
        from: 1,
        to: 2,
        materials: level2.constructionCosts.life,
        blueprint: level2.blueprint,
        constructionPp: level2.constructionPp,
        hours: level2.constructionPp / 10_000,
      },
    ]);
    expect(base(plan, "DEC")?.required).toBe(level2.constructionCosts.life.DEC);
  });

  it("plans every level in between, not only the target", () => {
    const plan = planBuildingUpgrade(input({ targetLevel: 4 }));
    expect(plan.levels.map((level) => [level.from, level.to])).toEqual([
      [1, 2],
      [2, 3],
      [3, 4],
    ]);
    const dec = mill.levels
      .filter((level) => level.level >= 2 && level.level <= 4)
      .reduce((sum, level) => sum + level.constructionCosts.life.DEC, 0);
    expect(base(plan, "DEC")?.required).toBe(dec);
    const blueprints = plan.steps.filter((entry) => entry.isBlueprint);
    expect(blueprints.map((entry) => entry.item)).toEqual(
      plan.levels.map((level) => level.blueprint)
    );
    expect(plan.times.constructionHours).toBe(
      plan.levels.reduce((sum, level) => sum + level.constructionPp, 0) / 10_000
    );
  });

  it("crafts the blueprint from research and food, and the research in turn", () => {
    const plan = planBuildingUpgrade(input());
    const blueprint = step(plan, "Mill Blueprint (Level 2)")!;
    expect(blueprint.building).toBe("runology-tower");
    expect(Object.keys(blueprint.inputs).sort()).toEqual([
      "Lathemeal",
      "Research",
    ]);
    const research = step(plan, "Research")!;
    expect(research.quantity).toBe(blueprint.inputs.Research);
    expect(research.depth).toBe(blueprint.depth + 1);
  });

  it("adds up a shared ingredient over every step and the construction", () => {
    const plan = planBuildingUpgrade(input());
    const lathemeal = step(plan, "Lathemeal")!;
    const fromSteps = plan.steps
      .filter((entry) => entry.item !== "Lathemeal")
      .reduce((sum, entry) => sum + (entry.inputs.Lathemeal ?? 0), 0);
    expect(lathemeal.required).toBe(
      plan.levels[0].materials.Lathemeal + fromSteps
    );
    // Made once, after everything that needs it.
    expect(
      plan.steps.filter((entry) => entry.item === "Lathemeal")
    ).toHaveLength(1);
    expect(lathemeal.depth).toBeGreaterThan(step(plan, "Research")!.depth);
    // ...down to grain from a farm.
    expect(base(plan, "Grain")?.required).toBe(lathemeal.inputs.Grain);
  });

  it("uses the fastest owned building that can make an item", () => {
    const plan = planBuildingUpgrade(
      input({
        producers: [
          producer({ key: "slow", ppPerHour: 5_000, label: "slow" }),
          producer({ key: "fast", ppPerHour: 20_000, label: "fast" }),
          // Faster per PP once its level discount is counted.
          producer({
            key: "discounted",
            level: 2,
            ppPerHour: 19_000,
            ppDiscount: 0.1,
            label: "discounted",
          }),
        ],
      })
    );
    const planks = step(plan, "Planks")!;
    expect(planks.producer).toMatchObject({ key: "discounted", kind: "owned" });
    expect(planks.hours).toBeCloseTo(planks.pp / 19_000);
    expect(
      plan.missingProducers.some((entry) => entry.building === "sawmill")
    ).toBe(false);
  });

  it("skips owned buildings below the unlock level or specialized elsewhere", () => {
    const plan = planBuildingUpgrade(
      input({
        producers: [
          producer({ key: "special", specializations: ["Something else"] }),
        ],
      })
    );
    expect(step(plan, "Planks")!.producer.kind).toBe("default");
    expect(
      plan.missingProducers.find((entry) => entry.building === "sawmill")
    ).toMatchObject({ ownedButUnfit: true, items: ["Planks"] });
  });

  it("assumes a rented building at the default PP when none is owned", () => {
    const plan = planBuildingUpgrade(input());
    const sawmill = findCatalogBuilding(catalog, "sawmill");
    const planks = step(plan, "Planks")!;
    expect(planks.producer).toMatchObject({
      kind: "default",
      level: 1,
      ppPerHour: sawmill.levels[0].basePpCap,
    });
    expect(
      plan.missingProducers.find((entry) => entry.building === "sawmill")
    ).toEqual({
      building: "sawmill",
      minimumLevel: 1,
      items: ["Planks"],
      ownedButUnfit: false,
      defaultPpPerHour: sawmill.levels[0].basePpCap,
    });
  });

  it("uses the building's affinity for its construction food and stone", () => {
    const plan = planBuildingUpgrade(input({ affinity: "fire" }));
    expect(plan.levels[0].materials).toEqual(
      mill.levels.find((entry) => entry.level === 2)!.constructionCosts.fire
    );
    expect(step(plan, "Froxmash")).toBeDefined();
    expect(step(plan, "Granite")).toBeDefined();
    expect(step(plan, "Lathemeal")).toBeUndefined();
  });

  it("uses an owned producer's own affinity for its recipe", () => {
    const plan = planBuildingUpgrade(
      input({ producers: [producer({ affinity: "water" })] })
    );
    expect(Object.keys(step(plan, "Planks")!.inputs)).toContain("Wrul Stew");
  });

  it("nets inventory, so held materials are not made again", () => {
    const without = planBuildingUpgrade(input());
    const plan = planBuildingUpgrade(
      input({ inventory: { Planks: 1_500, Grain: 1_000, DEC: 5_000 } })
    );
    const planks = step(plan, "Planks")!;
    expect(planks).toMatchObject({
      required: 2_000,
      inventory: 1_500,
      quantity: 500,
    });
    expect(base(plan, "Wood")!.required).toBeLessThan(
      base(without, "Wood")!.required
    );
    expect(base(plan, "DEC")).toMatchObject({ inventory: 5_000, remaining: 0 });
    const grain = base(plan, "Grain")!;
    expect(grain.remaining).toBe(grain.required - 1_000);

    const all = planBuildingUpgrade(input({ inventory: { Planks: 9_999 } }));
    expect(step(all, "Planks")).toBeUndefined();
  });

  it("times worksite collection in parallel from the net rates", () => {
    const plan = planBuildingUpgrade(
      input({
        ratesPerHour: Object.fromEntries(
          planBuildingUpgrade(input()).base.map((line) => [line.name, 100])
        ),
      })
    );
    const longest = Math.max(...plan.base.map((line) => line.remaining / 100));
    expect(plan.times.harvestHours).toBeCloseTo(longest);
  });

  it("runs work orders on different buildings in parallel, on one building in turn", () => {
    const plan = planBuildingUpgrade(input());
    const perBuilding: Record<string, number> = {};
    for (const entry of plan.steps) {
      perBuilding[entry.producer.key] =
        (perBuilding[entry.producer.key] ?? 0) + entry.hours!;
    }
    const busiest = Math.max(...Object.values(perBuilding));
    expect(plan.times.craftingHours).toBeCloseTo(busiest);
    expect(plan.times.producerLoads[0].hours).toBeCloseTo(busiest);
    // Iron and Tin Bars both need a foundry: one rented foundry, in turn.
    expect(step(plan, "Iron Bars")!.producer.key).toBe(
      step(plan, "Tin Bars")!.producer.key
    );
    expect(plan.times.craftingHours!).toBeLessThan(
      plan.steps.reduce((sum, entry) => sum + entry.hours!, 0)
    );
  });

  it("overlaps collection and work orders: the slower one, then construction", () => {
    const rates = (perHour: number) =>
      Object.fromEntries(
        planBuildingUpgrade(input()).base.map((line) => [line.name, perHour])
      );
    const slowHarvest = planBuildingUpgrade(input({ ratesPerHour: rates(1) }));
    const t = slowHarvest.times;
    expect(t.harvestHours!).toBeGreaterThan(t.craftingHours!);
    expect(t.totalHours).toBeCloseTo(t.harvestHours! + t.constructionHours!);
    expect(t.bottleneck?.kind).toBe("harvest");

    const fastHarvest = planBuildingUpgrade(
      input({ ratesPerHour: rates(1e9) })
    );
    const f = fastHarvest.times;
    expect(f.craftingHours!).toBeGreaterThan(f.harvestHours!);
    expect(f.totalHours).toBeCloseTo(f.craftingHours! + f.constructionHours!);
    expect(f.bottleneck).toMatchObject({
      kind: "crafting",
      producer: f.producerLoads[0].label,
    });
  });

  it("uses a market building before the default PP, with its rent and queue wait", () => {
    const plain = step(planBuildingUpgrade(input()), "Planks")!;
    const plan = planBuildingUpgrade(
      input({
        marketProducers: {
          Planks: {
            key: "market:99",
            building: "sawmill",
            label: "Sawmill L3 · #1-2-3 (bob)",
            level: 3,
            affinity: "life",
            ppPerHour: 20_000,
            ppDiscount: 0,
            rentPercent: 0.2,
            waitHours: 5,
          },
        },
      })
    );
    const planks = step(plan, "Planks")!;
    expect(planks.producer).toMatchObject({
      kind: "market",
      key: "market:99",
      rentPercent: 0.2,
    });
    expect(planks.quantity).toBe(plain.quantity);
    // 10% kingdom tax + 20% rent come out of the output.
    expect(planks.orderQuantity).toBeCloseTo(plain.quantity / 0.7, 2);
    expect(planks.inputs.Wood).toBeGreaterThan(plain.inputs.Wood);
    const load = plan.times.producerLoads.find((l) => l.key === "market:99")!;
    expect(load.hours).toBeCloseTo(5 + planks.hours!);
    // Still reported as a building the player lacks.
    expect(
      plan.missingProducers.some((entry) => entry.building === "sawmill")
    ).toBe(true);
  });

  it("orders enough to cover the kingdom tax on every work order", () => {
    const plan = planBuildingUpgrade(
      input({ producers: [producer({ building: "sawmill" })] })
    );
    const planks = step(plan, "Planks")!;
    expect(planks.producer.kind).toBe("owned");
    expect(planks.orderQuantity).toBeCloseTo(planks.quantity / 0.9, 2);
    expect(planks.orderQuantity * 0.9).toBeGreaterThanOrEqual(
      planks.quantity - 0.001
    );
    const blueprint = plan.steps.find((entry) => entry.isBlueprint)!;
    expect(blueprint.quantity).toBe(1);
    expect(blueprint.orderQuantity).toBeCloseTo(1.112, 3);
  });

  it("simulates PP and net rate overrides", () => {
    const plain = planBuildingUpgrade(input({ ratesPerHour: { Wood: 10 } }));
    const key = step(plain, "Planks")!.producer.key;
    const plan = planBuildingUpgrade(
      input({
        ratesPerHour: { Wood: 10 },
        ppOverrides: { [key]: 1_000_000 },
        rateOverrides: { Wood: 1_000 },
      })
    );
    const planks = step(plan, "Planks")!;
    expect(planks.producer).toMatchObject({
      ppPerHour: 1_000_000,
      basePpPerHour: step(plain, "Planks")!.producer.ppPerHour,
      ppOverridden: true,
    });
    expect(planks.hours!).toBeLessThan(step(plain, "Planks")!.hours!);
    const wood = base(plan, "Wood")!;
    expect(wood).toMatchObject({
      ratePerHour: 1_000,
      baseRatePerHour: 10,
      rateOverridden: true,
    });
    expect(wood.hours).toBeCloseTo(wood.remaining / 1_000);
    expect(base(plan, "Grain")!.rateOverridden).toBe(false);
  });

  it("reports what it can't time instead of guessing", () => {
    const plan = planBuildingUpgrade(
      input({ ratesPerHour: null, constructionPpPerHour: null })
    );
    expect(plan.times.harvestHours).toBeNull();
    expect(plan.times.constructionHours).toBeNull();
    expect(plan.times.totalHours).toBeNull();
    expect(plan.times.incomplete).toHaveLength(2);

    const unproduced = planBuildingUpgrade(input({ ratesPerHour: {} }));
    expect(unproduced.times.harvestHours).toBeNull();
    expect(unproduced.times.incomplete[0]).toContain("DEC");

    const consumed = planBuildingUpgrade(
      input({
        ratesPerHour: Object.fromEntries(
          unproduced.base.map((line) => [
            line.name,
            line.name === "Grain" ? -50 : 100,
          ])
        ),
      })
    );
    expect(consumed.times.harvestHours).toBeNull();
    expect(consumed.times.incomplete).toEqual([
      expect.stringContaining("use more Grain than they produce"),
    ]);
  });

  it("rejects a target at or below the current level, or past the last", () => {
    expect(() => planBuildingUpgrade(input({ targetLevel: 1 }))).toThrow(
      UpgradePlanError
    );
    expect(() =>
      planBuildingUpgrade(input({ targetLevel: mill.levels.length + 1 }))
    ).toThrow(UpgradePlanError);
  });

  it("lists the checklist inputs first and each level last", () => {
    const plan = planBuildingUpgrade(input({ targetLevel: 3 }));
    const list = upgradeChecklist(plan, "Mill");
    expect(list.at(-2)?.label).toBe("Upgrade Mill to level 2");
    expect(list.at(-1)?.label).toBe("Upgrade Mill to level 3");
    const ids = list.map((entry) => entry.id);
    expect(ids.indexOf("make:Lathemeal")).toBeLessThan(
      ids.indexOf("make:Planks")
    );
    expect(ids[0]).toMatch(/^collect:/);
  });
});
