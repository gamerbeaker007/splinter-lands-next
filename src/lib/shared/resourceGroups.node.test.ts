import { describe, expect, it } from "vitest";
import { groupResources, resourceGroupOf } from "./resourceGroups";

describe("resource groups", () => {
  it("groups symbols in group order and leaves empty groups out", () => {
    const groups = groupResources([
      "PLANK",
      "SPS",
      "TIN",
      "GRAIN",
      "SEED",
      "RESEARCHP",
    ]);
    expect(groups.map((g) => [g.id, g.symbols])).toEqual([
      ["base", ["GRAIN", "TIN"]],
      ["magical", ["SEED"]],
      ["refined", ["PLANK"]],
      ["other", ["SPS", "RESEARCHP"]],
    ]);
  });

  it("knows the elemental groups", () => {
    expect(resourceGroupOf("BREAD")).toBe("food");
    expect(resourceGroupOf("BASALT")).toBe("stone");
    expect(resourceGroupOf("ORE")).toBe("base");
  });
});
