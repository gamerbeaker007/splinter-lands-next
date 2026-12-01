import {
  affinitySettings,
  craftedItemPresets,
  sumFlowInputs,
} from "@/constants/conversion/presets";
import { mapBuildingsStatic } from "@/lib/shared/buildings/building-catalog";
import buildingsStatic from "@/lib/shared/fixtures/buildingsStatic.json";
import {
  buildProductionFlow,
  sumBaseResources,
} from "@/lib/shared/buildings/production-flow";
import type { SplBuildingsStaticResponse } from "@/types/spl/buildingsStatic";
import { describe, expect, it } from "vitest";

const catalog = mapBuildingsStatic(
  (buildingsStatic as SplBuildingsStaticResponse).data
);

describe("crafted item presets", () => {
  const presets = craftedItemPresets(catalog);

  it("has one preset per Artifice Assembly / Arcane Dispensary product", () => {
    const crafted = catalog.productionItems.filter(
      (item) =>
        item.building === "artifice-assembly" ||
        item.building === "arcane-dispensary"
    );
    expect(presets.map((p) => p.name)).toEqual(crafted.map((i) => i.name));
    expect(presets.length).toBeGreaterThan(0);
  });

  it("matches the production flow's base resource totals, keyed by symbol", () => {
    for (const preset of presets) {
      const totals = sumBaseResources(
        buildProductionFlow(catalog, preset.name, 1, {})
      );
      const total = [...totals.values()].reduce((a, b) => a + b, 0);
      const presetTotal =
        Object.values(preset.input).reduce((a, b) => a + b, 0) +
        preset.decExtra;
      expect(presetTotal).toBeCloseTo(total, 6);
      expect(preset.input.DEC).toBeUndefined();
      expect(preset.decExtra).toBe(totals.get("DEC") ?? 0);
    }
  });

  it("follows the chosen plot affinity like the production flow", () => {
    const fire = craftedItemPresets(catalog, "fire");
    for (const preset of fire) {
      const totals = sumBaseResources(
        buildProductionFlow(catalog, preset.name, 1, affinitySettings("fire"))
      );
      expect(preset.decExtra).toBe(totals.get("DEC") ?? 0);
    }
    // At least one crafted item's recipe changes with the affinity.
    expect(fire.map((p) => p.input)).not.toEqual(presets.map((p) => p.input));
  });

  it("keeps pooled intermediates whole when not limited to base resources", () => {
    const pooled = new Set(["PLANK", "IBAR", "TBAR", "CBAR", "RBAR", "VBAR"]);
    const whole = craftedItemPresets(catalog, "life", pooled);
    // Some crafted item uses a refined input that is now bought as-is...
    expect(
      whole.some((p) => Object.keys(p.input).some((s) => pooled.has(s)))
    ).toBe(true);
    // ...and never more raw inputs than the fully broken-down preset.
    for (const preset of whole) {
      const base = presets.find((p) => p.name === preset.name)!;
      expect(preset.input.WOOD ?? 0).toBeLessThanOrEqual(base.input.WOOD ?? 0);
    }
  });

  it("sums to the base resources without a keep-whole set", () => {
    const flow = buildProductionFlow(
      catalog,
      presets[0].name,
      1,
      affinitySettings("life")
    );
    const base = sumBaseResources(flow);
    const bySymbol = sumFlowInputs(flow);
    expect([...bySymbol.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(
      [...base.values()].reduce((a, b) => a + b, 0),
      6
    );
  });

  it("uses SPL symbols, never display names", () => {
    for (const preset of presets) {
      for (const key of Object.keys(preset.input)) {
        expect(key).toMatch(/^[A-Z_]+$/);
      }
    }
  });
});
