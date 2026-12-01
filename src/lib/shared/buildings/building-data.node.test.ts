import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildingDefinitions,
  buildingImageSrc,
  productionImages,
  resourceImages,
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
