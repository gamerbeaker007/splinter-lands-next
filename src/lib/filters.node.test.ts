import type { DeedComplete } from "@/types/deed";
import { describe, expect, it } from "vitest";
import { filterDeeds } from "./filters";

const deed = (uid: string, patch: Record<string, unknown>) =>
  ({
    deed_uid: uid,
    region_number: 1,
    tract_number: 1,
    plot_number: 1,
    buildingDetail: null,
    worksiteDetail: null,
    stakingDetail: null,
    ...patch,
  }) as unknown as DeedComplete;

const uids = (deeds: DeedComplete[]) => deeds.map((d) => d.deed_uid);

describe("building filters", () => {
  const browserMill = deed("browser-mill", {
    buildingDetail: { building_type: "mill", is_construction: false },
  });
  const dbMill = deed("db-mill", { building_type: "mill" });
  const sawmillBuilding = deed("sawmill-construction", {
    buildingDetail: { building_type: "sawmill", is_construction: true },
  });
  const quarry = deed("quarry", {
    worksiteDetail: { worksite_type: "Quarry", is_construction: false },
  });
  const all = [browserMill, dbMill, sawmillBuilding, quarry];

  it("matches the building type on the deed or its building detail", () => {
    expect(uids(filterDeeds(all, { filter_buildings: ["mill"] }))).toEqual([
      "browser-mill",
      "db-mill",
    ]);
  });

  it("counts a building under construction as under construction", () => {
    expect(uids(filterDeeds(all, { filter_under_construction: true }))).toEqual(
      ["sawmill-construction"]
    );
  });

  it("also reads the deed's structure_type", () => {
    const building = deed("structure-only", { structure_type: "Construction" });
    expect(
      uids(filterDeeds([building, quarry], { filter_under_construction: true }))
    ).toEqual(["structure-only"]);
  });
});
