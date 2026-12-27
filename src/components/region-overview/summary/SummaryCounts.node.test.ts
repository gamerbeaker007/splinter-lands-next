import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { land_under_construction_icon_url } from "@/lib/shared/statics_icon_urls";
import { MAGICAL_WORKSITES, worksiteIconMap } from "@/types/planner/primitives";
import BuildingLevelTile from "./BuildingLevelTile";
import BuildingTypeTile from "./BuildingTypeTile";
import WorksiteTypeTile from "./WorksiteTypeTile";

describe("summary counts", () => {
  it("uses shared images for magical worksites and Outpost, with an unknown fallback", () => {
    const data = Object.fromEntries(
      [
        ...MAGICAL_WORKSITES.map(({ name }) => name),
        "Grain Farm",
        "unknown",
      ].map((name) => [name, 1])
    );
    const markup = renderToStaticMarkup(
      createElement(WorksiteTypeTile, { data })
    );
    for (const { name } of MAGICAL_WORKSITES) {
      expect(markup).toContain(encodeURIComponent(worksiteIconMap[name]));
    }
    expect(markup).toContain(encodeURIComponent(worksiteIconMap["Grain Farm"]));
    expect(markup).toContain(
      encodeURIComponent(land_under_construction_icon_url)
    );
  });

  it("shows incompatible plot definitions even when there are none", () => {
    const markup = renderToStaticMarkup(
      createElement(WorksiteTypeTile, {
        data: {},
        incompatiblePlotDefinitions: 0,
        incompatibleLand2Plots: 0,
      })
    );
    expect(markup).toContain("Land 1.75 incompatible plots: 0");
    expect(markup).toContain("Land 2.0 incompatible plots: 0");
  });

  it("shows building names and counts, including unfamiliar types", () => {
    const markup = renderToStaticMarkup(
      createElement(BuildingTypeTile, { data: { furnace: 2, newtype: 1 } })
    );
    expect(markup).toContain("Blast Furnace");
    expect(markup).toContain("newtype");
    expect(markup).toContain("(2)");
    expect(markup).toContain("(1)");
  });

  it("shows every building with its levels, and keeps plots without one", () => {
    const markup = renderToStaticMarkup(
      createElement(BuildingLevelTile, {
        data: { mill: { 1: 6, 2: 5 }, tower: { 0: 3 }, newtype: { 1: 1 } },
      })
    );
    for (const text of ["Mill", "Aura Lab", "newtype", "L1: 6", "L2: 5"]) {
      expect(markup).toContain(text);
    }
    expect(markup.match(/L5: 0/g)).toHaveLength(9);
    expect(markup.match(/No level: 3/g)).toHaveLength(1);
  });
});
