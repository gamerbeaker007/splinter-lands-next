import { describe, expect, it } from "vitest";
import { isMillItem, type WorkOrderCatalog } from "./work-order-catalog";

const building = (symbol: string) => ({
  recipesByBiome: { Default: [{ symbol }] },
});
const catalog = {
  mill: building("BREAD"),
  sawmill: building("PLANK"),
} as unknown as WorkOrderCatalog;

describe("isMillItem", () => {
  it("is true only for what a mill makes", () => {
    expect(isMillItem(catalog, "BREAD")).toBe(true);
    expect(isMillItem(catalog, "PLANK")).toBe(false);
  });

  it("is false without a mill in the catalog", () => {
    expect(isMillItem({}, "BREAD")).toBe(false);
  });
});
