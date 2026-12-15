import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  affinities,
  affinityOfTerrain,
  buildingDefinitions,
  buildingImageSrc,
  productionImages,
  resourceImages,
  splSymbolNames,
  worksites,
} from "@/lib/shared/buildings/building-data";

describe("building images", () => {
  it("resolves every referenced image to a CDN URL or an existing local file", () => {
    const images = [
      ...buildingDefinitions.map((building) => building.image),
      ...worksites.map((worksite) => worksite.image),
      ...Object.values(productionImages),
      ...Object.values(resourceImages),
    ];
    for (const image of images) {
      const src = buildingImageSrc(image);
      if (src.startsWith("https://")) continue;
      expect(existsSync(join(process.cwd(), "public", src))).toBe(true);
    }
  });
});

describe("affinityOfTerrain", () => {
  it("maps a terrain to its affinity, case-insensitively", () => {
    // QA plot 202 is a River mill; its orders take STEW.
    expect(affinityOfTerrain("River")).toMatchObject({
      id: "water",
      foodSymbol: "STEW",
      stoneSymbol: "SANDSTONE",
    });
    expect(affinityOfTerrain("tundra")?.id).toBe("neutral");
    expect(affinityOfTerrain(null)).toBeNull();
    expect(affinityOfTerrain("Moon")).toBeNull();
  });

  it("keeps each symbol in step with its display name", () => {
    for (const a of affinities) {
      expect(splSymbolNames[a.foodSymbol]).toBe(a.food);
      expect(splSymbolNames[a.stoneSymbol]).toBe(a.stone);
    }
  });
});
