import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BuildingProductionCalculator from "@/components/buildings/BuildingProductionCalculator";
import { mapBuildingCatalog } from "@/lib/shared/buildings/building-catalog";
import buildingsStatic from "@/lib/shared/fixtures/buildingsStatic.json";
import type { SplBuildingsStaticResponse } from "@/types/spl/buildingsStatic";

describe("BuildingProductionCalculator", () => {
  it("uses the selected API recipe in the Mill explanation", () => {
    const data = structuredClone(
      (buildingsStatic as SplBuildingsStaticResponse).data
    );
    const mill = data.find((building) => building.shorthand === "mill")!;
    const plains = mill.levels[0].recipes_per_biome.find(
      (entry) => entry.biome === "Plains"
    )!;
    const recipe = plains.recipes.find(
      (entry) => entry.output_symbol === "LATHEMEAL"
    )!;
    recipe.pp_required = 432;
    recipe.food_required = 2;
    recipe.inputs.find((input) => input.symbol === "GRAIN")!.qty = 5;

    const markup = renderToStaticMarkup(
      createElement(BuildingProductionCalculator, {
        catalog: mapBuildingCatalog(data),
      })
    );
    let text = markup;
    let previous: string;
    do {
      previous = text;
      text = text.replace(/<[^>]*>/g, "");
    } while (text !== previous);

    expect(text).toContain(
      "Each unit uses 432 base PP and 2 Grain for workers plus 5 Grain to produce the food."
    );
  });
});
