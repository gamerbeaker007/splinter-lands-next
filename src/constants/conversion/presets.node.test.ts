import {
  affinitySettings,
  blueprintsByTarget,
  keepWholeSymbols,
  scalePreset,
  productionPresets,
  sumFlowInputs,
} from "@/constants/conversion/presets";
import { mapBuildingCatalog } from "@/lib/shared/buildings/building-catalog";
import buildingsStatic from "@/lib/shared/fixtures/buildingsStatic.json";
import {
  buildProductionFlow,
  sumBaseResources,
} from "@/lib/shared/buildings/production-flow";
import type { SplBuildingsStaticResponse } from "@/types/spl/buildingsStatic";
import { describe, expect, it } from "vitest";

const catalog = mapBuildingCatalog(
  (buildingsStatic as SplBuildingsStaticResponse).data
);

/** The flow a preset was built from (a blueprint needs its target). */
const flowOf = (
  name: string,
  settings: Parameters<typeof buildProductionFlow>[3]
) =>
  buildProductionFlow(
    catalog,
    name,
    1,
    settings,
    catalog.blueprints.find((item) => item.name === name)?.target
  );

describe("production presets", () => {
  const presets = productionPresets(catalog);

  it("has one preset per production item and blueprint, with its building", () => {
    const items = [...catalog.productionItems, ...blueprintsByTarget(catalog)];
    expect(presets.map((p) => p.name)).toEqual(items.map((i) => i.name));
    expect(presets.map((p) => p.building)).toEqual(
      items.map((i) => i.building)
    );
    expect(
      presets.some((p) => p.building === "foundry" && p.name === "Iron Bars")
    ).toBe(true);
  });

  it("marks blueprints with the building and level they construct", () => {
    const blueprint = presets.find((p) => p.name.includes("Blueprint"))!;
    const target = catalog.blueprints.find(
      (item) => item.name === blueprint.name
    )!.target;
    expect(blueprint.building).toBe("runology-tower");
    expect(blueprint.blueprint).toEqual(target);
  });

  it("matches the production flow's base resource totals, keyed by symbol", () => {
    for (const preset of presets) {
      const totals = sumBaseResources(flowOf(preset.name, {}));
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
    const fire = productionPresets(catalog, "fire");
    for (const preset of fire) {
      const totals = sumBaseResources(
        flowOf(preset.name, affinitySettings("fire"))
      );
      expect(preset.decExtra).toBe(totals.get("DEC") ?? 0);
    }
    // At least one crafted item's recipe changes with the affinity.
    expect(fire.map((p) => p.input)).not.toEqual(presets.map((p) => p.input));
  });

  it("keeps pooled intermediates whole when not limited to base resources", () => {
    const pooled = new Set(["PLANK", "IBAR", "TBAR", "CBAR", "RBAR", "VBAR"]);
    const whole = productionPresets(catalog, "life", pooled);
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
    const flow = flowOf(presets[0].name, affinitySettings("life"));
    const base = sumBaseResources(flow);
    const bySymbol = sumFlowInputs(flow);
    expect([...bySymbol.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(
      [...base.values()].reduce((a, b) => a + b, 0),
      6
    );
  });

  it("keeps Research whole for blueprints when not limited to base resources", () => {
    const name = "Mill Blueprint (Level 2)";
    const whole = productionPresets(
      catalog,
      "life",
      keepWholeSymbols(["LATHEMEAL"])
    ).find((p) => p.name === name)!;
    // The tower recipe: 2,000 Research plus 1,000 Lathemeal as food.
    expect(whole.input).toEqual({ RESEARCH: 2000, LATHEMEAL: 1000 });
    const base = presets.find((p) => p.name === name)!;
    expect(base.input.RESEARCH).toBeUndefined();
    expect(base.input.VIRTULIUM).toBeGreaterThan(0);
  });

  it("scales a preset to a quantity", () => {
    const preset = {
      name: "x",
      building: "mill" as const,
      input: { WOOD: 0.1, GRAIN: 15 },
      decExtra: 2,
    };
    expect(scalePreset(preset, 3)).toEqual({
      ...preset,
      input: { WOOD: 0.3, GRAIN: 45 },
      decExtra: 6,
    });
  });

  it("uses SPL symbols, never display names", () => {
    for (const preset of presets) {
      for (const key of Object.keys(preset.input)) {
        expect(key).toMatch(/^[A-Z_]+$/);
      }
    }
  });
});
