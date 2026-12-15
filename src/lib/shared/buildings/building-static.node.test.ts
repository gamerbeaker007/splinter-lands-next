import {
  blueprintTargets,
  mapBuildingStatic,
} from "@/lib/shared/buildings/building-static";
import buildingsStatic from "@/lib/shared/fixtures/buildingsStatic.json";
import type { SplBuildingsStaticResponse } from "@/types/spl/buildingsStatic";
import { describe, expect, it } from "vitest";

const catalog = mapBuildingStatic(
  (buildingsStatic as SplBuildingsStaticResponse).data
);

describe("blueprint targets", () => {
  const targets = blueprintTargets(catalog);

  it("maps each blueprint symbol to the building and level it constructs", () => {
    expect(targets.get("MILL.L2")).toEqual({ shorthand: "mill", level: 2 });
    // The Aura Lab's level 3 takes a permit instead of a blueprint.
    expect(targets.get("PERMIT.AL")).toEqual({ shorthand: "aura", level: 3 });
  });

  it("covers every blueprint the Runology Tower makes", () => {
    const towerOutputs = new Set(
      Object.values(catalog.tower.recipesByBiome).flatMap((recipes) =>
        recipes.filter((r) => r.type === "PB").map((r) => r.symbol)
      )
    );
    expect([...towerOutputs].every((symbol) => targets.has(symbol))).toBe(true);
    expect(targets.size).toBe(towerOutputs.size);
  });
});
