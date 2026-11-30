import { describe, expect, it } from "vitest";
import {
  buildProductionFlow,
  getFlowWorksite,
  getWorksitePlotDescription,
  sumBaseResources,
} from "@/lib/shared/buildings/production-flow";
import { buildings } from "@/lib/shared/buildings/building-data";

describe("production flow", () => {
  it("expands affinity-dependent inputs with independent building settings", () => {
    const flow = buildProductionFlow("Planks", 2, {
      sawmill: { level: 2, affinity: "fire" },
      mill: { level: 1, affinity: "water" },
    });

    expect(flow.pp).toBe(3600);
    const food = flow.inputs.find((item) => item.name === "Froxmash")!;
    expect(food.quantity).toBe(10);
    expect(food.inputs.find((item) => item.name === "Grain")?.quantity).toBe(
      150
    );
    expect(
      food.inputs.find((item) => item.name === "Sparkstone")?.quantity
    ).toBe(40);
    expect(flow.inputs.find((item) => item.name === "Wood")?.source).toBe(
      "Logging Camp"
    );
  });

  it("uses the chosen building affinity for stone and the minimum unlocked levels", () => {
    const flow = buildProductionFlow("Wagon Kit", 1, {
      "artifice-assembly": { level: 1, affinity: "earth" },
      foundry: { level: 1, affinity: "neutral" },
    });
    expect(flow.level).toBe(5);
    expect(
      flow.inputs.find((item) => item.name === "Limestone")?.quantity
    ).toBe(1000);
    expect(
      flow.inputs
        .find((item) => item.name === "Limestone")
        ?.inputs.find((item) => item.name === "Ulana Seeds")?.quantity
    ).toBe(2000);
    expect(
      flow.inputs
        .find((item) => item.name === "Limestone")
        ?.inputs.find((item) => item.name === "Essence")?.quantity
    ).toBe(30);
    expect(
      flow.inputs
        .find((item) => item.name === "Iron Bars")
        ?.inputs.find((item) => item.name === "Karn Mix")?.quantity
    ).toBe(2500);
  });

  it("applies neutral research essence and omits the magical resource", () => {
    const flow = buildProductionFlow("Research", 10, {
      "runology-tower": { level: 1, affinity: "neutral" },
    });
    expect(flow.inputs.find((item) => item.name === "Essence")?.quantity).toBe(
      2
    );
    expect(flow.inputs.some((item) => item.name === "Virtulium")).toBe(false);
    expect(
      flow.inputs
        .find((item) => item.name === "Karn Mix")
        ?.inputs.find((item) => item.name === "Essence")?.quantity
    ).toBe(5);
  });

  it("uses the current refined-resource and Aura recipes", () => {
    const food = buildProductionFlow("Lathemeal", 1, {});
    expect(
      food.inputs.find((item) => item.name === "Virtulium")?.quantity
    ).toBe(4);
    const neutralFood = buildProductionFlow("Karn Mix", 1, {});
    expect(
      neutralFood.inputs.find((item) => item.name === "Essence")?.quantity
    ).toBe(0.5);

    const aura = buildProductionFlow("Aura", 1, {});
    for (const resource of [
      "Virtulium",
      "Ulana Seeds",
      "Sparkstone",
      "Bottled Storms",
      "Reclaimed Souls",
      "Heliostones",
    ]) {
      expect(aura.inputs.find((item) => item.name === resource)?.quantity).toBe(
        1
      );
    }
    expect(aura.inputs.find((item) => item.name === "Essence")?.quantity).toBe(
      0.4
    );
    expect(
      aura.inputs.find((item) => item.name === "Trifoil Shards")?.quantity
    ).toBe(1);
  });

  it("matches Runology Tower metal bar construction costs to the Foundry", () => {
    const foundry = buildings.find((building) => building.id === "foundry")!;
    const runologyTower = buildings.find(
      (building) => building.id === "runology-tower"
    )!;
    for (const cost of [
      "ironBars",
      "tinBars",
      "copperBars",
      "rhodiumBars",
      "vanadiumBars",
    ] as const) {
      expect(runologyTower.levels.map((level) => level[cost])).toEqual(
        foundry.levels.map((level) => level[cost])
      );
    }
  });

  it("expands blueprint research using the same tower level and affinity", () => {
    const flow = buildProductionFlow(
      "Aura Lab Blueprint · Level 3",
      1,
      {
        "runology-tower": { level: 1, affinity: "water" },
      },
      { building: "aura-lab", level: 3 }
    );
    const research = flow.inputs.find((item) => item.name === "Research")!;
    expect(flow.level).toBe(3);
    expect(flow.pp).toBe(640000);
    expect(research.level).toBe(3);
    expect(research.quantity).toBe(10000);
    expect(
      research.inputs.find((item) => item.name === "Bottled Storms")?.quantity
    ).toBe(10000);
    expect(
      flow.inputs.find((item) => item.name === "Wrul Stew")?.quantity
    ).toBe(2000);
  });

  it("treats ore and external inputs as leaves", () => {
    expect(buildProductionFlow("Vanadium Ore", 5, {}).source).toBe("Ore Mine");
    expect(buildProductionFlow("DEC", 5, {}).source).toBe("External resource");
  });

  it("describes terrain and magical affinities for worksite resources", () => {
    expect(getWorksitePlotDescription(getFlowWorksite("Grain")!)).toBe(
      "Terrain: Plains, River, Bog, Lake"
    );
    expect(getWorksitePlotDescription(getFlowWorksite("Vanadium Ore")!)).toBe(
      "Terrain: Mountain, Badlands, Caldera"
    );
    expect(getWorksitePlotDescription(getFlowWorksite("Sparkstone")!)).toBe(
      "Magical · Fire · Mountain, Badlands"
    );
    expect(getWorksitePlotDescription(getFlowWorksite("Essence")!)).toBe(
      "Occupied plots"
    );
    expect(getFlowWorksite("DEC")).toBeUndefined();
  });

  it("sums raw inputs across branches without counting intermediate products", () => {
    const flow = buildProductionFlow("Planks", 2, {
      sawmill: { level: 2, affinity: "fire" },
    });
    expect(Object.fromEntries(sumBaseResources(flow))).toEqual({
      Grain: 150,
      Wood: 12,
      Sparkstone: 40,
      Essence: 1,
    });
  });

  it("includes ores and external resources, including a raw output", () => {
    const bars = buildProductionFlow("Iron Bars", 2, {});
    expect(sumBaseResources(bars).get("Iron Ore")).toBe(2);
    const ticket = buildProductionFlow("Fortune Ticket", 1, {});
    expect(sumBaseResources(ticket).get("Vouchers")).toBe(10);
    expect(sumBaseResources(ticket).get("DEC")).toBe(200);
    expect([
      ...sumBaseResources(buildProductionFlow("Tin Ore", 3, {})),
    ]).toEqual([["Tin Ore", 3]]);
  });
});
