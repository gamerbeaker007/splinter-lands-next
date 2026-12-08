import { describe, expect, it } from "vitest";
import {
  defaultPlotPp,
  findBlueprint,
  findCatalogBuilding,
  levelNumbers,
  mapBuildingCatalog,
} from "@/lib/shared/buildings/building-catalog";
import {
  affinities,
  buildingDefinitions,
  productionImages,
  resourceImages,
} from "@/lib/shared/buildings/building-data";
import buildingsStatic from "@/lib/shared/fixtures/buildingsStatic.json";
import type { SplBuildingsStaticResponse } from "@/types/spl/buildingsStatic";

// Fixture: vapi /land/buildings/static (2026-12-01), trimmed to the first
// biome of each affinity — the only ones the mapper reads.
const catalog = mapBuildingCatalog(
  (buildingsStatic as SplBuildingsStaticResponse).data
);

describe("mapBuildingCatalog", () => {
  it("maps every known building with five levels in the app's order", () => {
    expect(catalog.buildings.map((building) => building.id)).toEqual(
      buildingDefinitions.map((building) => building.id)
    );
    for (const building of catalog.buildings) {
      expect(building.levels.map((level) => level.level)).toEqual([
        1, 2, 3, 4, 5,
      ]);
    }
  });

  it("names every symbol and has an image for every resource", () => {
    const names = new Set<string>();
    for (const building of catalog.buildings) {
      for (const level of building.levels) {
        for (const costs of Object.values(level.constructionCosts)) {
          Object.keys(costs).forEach((name) => names.add(name));
        }
      }
    }
    for (const item of [...catalog.productionItems, ...catalog.blueprints]) {
      for (const recipe of Object.values(item.recipes)) {
        names.add(recipe.food.name);
        Object.keys(recipe.inputs).forEach((name) => names.add(name));
      }
    }
    catalog.productionItems.forEach((item) => names.add(item.name));
    for (const name of names) {
      expect(
        productionImages[name] ?? resourceImages[name],
        `image for ${name}`
      ).toBeDefined();
    }
  });

  it("matches the construction cost tables, incl. the Blast Furnace bars", () => {
    const mill = findCatalogBuilding(catalog, "mill");
    expect(mill.levels.map((level) => level.constructionPp)).toEqual([
      1_000_000, 2_000_000, 4_000_000, 7_000_000, 12_000_000,
    ]);
    expect(mill.levels[4].constructionCosts.life).toEqual({
      DEC: 16_000,
      Lathemeal: 30_000,
      Planks: 10_000,
      Quartz: 10_000,
      "Iron Bars": 5_000,
      "Tin Bars": 2_000,
      "Copper Bars": 700,
      "Rhodium Bars": 350,
      "Vanadium Bars": 100,
    });
    const furnace = findCatalogBuilding(catalog, "blast-furnace");
    expect(furnace.levels[2].constructionCosts.fire["Copper Bars"]).toBe(575);
    expect(furnace.levels[3].constructionCosts.fire["Rhodium Bars"]).toBe(300);
    expect(furnace.levels[4].constructionCosts.fire["Vanadium Bars"]).toBe(125);
    expect(
      findCatalogBuilding(catalog, "foundry").levels[4].constructionCosts
        .neutral
    ).toEqual({
      DEC: 16_000,
      "Karn Mix": 60_000,
      Planks: 10_000,
      Basalt: 10_000,
      "Iron Bars": 5_000,
      "Tin Bars": 2_000,
      "Copper Bars": 700,
      "Rhodium Bars": 350,
    });
  });

  it("resolves food and stone per affinity", () => {
    const level = findCatalogBuilding(catalog, "sawmill").levels[0];
    for (const affinity of affinities) {
      const costs = level.constructionCosts[affinity.id];
      expect(costs[affinity.food]).toBe(3_750);
      expect(costs[affinity.stone]).toBe(1_000);
    }
  });

  it("names the level blueprints, incl. the Aura Lab level 3 permit", () => {
    expect(findCatalogBuilding(catalog, "mill").levels[0].blueprint).toBe(
      "Mill Blueprint (Level 1)"
    );
    expect(findCatalogBuilding(catalog, "aura-lab").levels[2].blueprint).toBe(
      "Aura Lab Blueprint (Level 3)"
    );
  });

  it("maps work-order discounts and level limits", () => {
    const foundry = findCatalogBuilding(catalog, "foundry");
    expect(foundry.levels.map((level) => level.ppDiscount)).toEqual([
      0, 0.1, 0.2, 0.3, 0.5,
    ]);
    expect(foundry.levels.map((level) => level.ppBoost)).toEqual([
      0, 0, 0, 0, 0,
    ]);
    expect(levelNumbers(foundry)).toEqual([1, 2, 3, 4, 5]);
    expect(defaultPlotPp(foundry)).toBe(String(foundry.levels[0].basePpCap));
    expect(foundry.levels.map((level) => level.workerSlots)).toEqual([
      10, 20, 30, 40, 50,
    ]);
    expect(foundry.levels[4].basePpCap).toBe(100_000);
  });

  it("maps blueprint recipes and the tower level that unlocks them", () => {
    const auraL3 = findBlueprint(catalog, "aura-lab", 3)!;
    expect(auraL3.unlocksAt).toBe(3);
    expect(auraL3.recipes.water).toEqual({
      pp: 800_000,
      food: { name: "Wrul Stew", amount: 2_000 },
      inputs: { Research: 10_000 },
    });
    expect(findBlueprint(catalog, "runology-tower", 2)!.unlocksAt).toBe(1);
    expect(findBlueprint(catalog, "mill", 5)!.recipes.life.inputs).toEqual({
      Research: 10_000,
    });
    expect(catalog.blueprints).toHaveLength(40);
  });

  it("keeps recipes unlocked at their first level", () => {
    const unlocks = Object.fromEntries(
      catalog.productionItems
        .filter((item) => item.building === "foundry")
        .map((item) => [item.name, item.unlocksAt])
    );
    expect(unlocks).toEqual({
      "Iron Bars": 1,
      "Tin Bars": 2,
      "Copper Bars": 3,
      "Rhodium Bars": 4,
      "Vanadium Bars": 5,
    });
  });
});
