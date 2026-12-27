import { describe, expect, it } from "vitest";
import { StakingDetail, WorksiteDetail } from "@/generated/prisma/client";
import { toProductionRow } from "@/components/land-manager/production/productionTypes";
import { filterDeeds, getPlotWorksiteType } from "@/lib/filters";
import { DeedComplete } from "@/types/deed";
import { mapRegionDataToDeedComplete } from "./deedMapping";
import { createSplReads } from "./spl/splReads";
import { enrichWithProductionInfo, summarizeDeedsData } from "./deedEnrichment";

const deed = (worksite: Partial<WorksiteDetail>, extra = {}) =>
  ({
    deed_uid: "deed",
    resource_symbol: "IRON",
    worksiteDetail: {
      token_symbol: "IRON",
      worksite_type: "Ore Mine",
      rewards_per_hour: 50,
      site_efficiency: 1,
      resource_recipe: [],
      grain_req_per_hour: 0,
      is_construction: false,
      ...worksite,
    } as WorksiteDetail,
    stakingDetail: { total_base_pp_after_cap: 100_000 } as StakingDetail,
    ...extra,
  }) as DeedComplete;

describe("deed production enrichment", () => {
  it("counts in-use deeds and positive harvest PP independently", () => {
    const deeds = [
      deed({}, { in_use: true, stakingDetail: { total_harvest_pp: 10 } }),
      deed({}, { in_use: true, stakingDetail: { total_harvest_pp: 0 } }),
      deed({}, { in_use: false, stakingDetail: { total_harvest_pp: 1 } }),
      deed({}, { in_use: null, stakingDetail: null }),
      deed({}, { in_use: false, stakingDetail: { total_harvest_pp: -1 } }),
    ];

    expect(summarizeDeedsData(deeds)).toMatchObject({
      deedsCount: 5,
      deedsInUse: 2,
      deedsWithHarvestPP: 2,
    });
    expect(summarizeDeedsData([])).toMatchObject({
      deedsCount: 0,
      deedsInUse: 0,
      deedsWithHarvestPP: 0,
    });
  });

  it("prices the after-tax ore split using the planner's minimum case", async () => {
    const [result] = await enrichWithProductionInfo(
      [deed({})],
      { IRON: 1, TIN: 2, COPPER: 3, RHODIUM: 4, VANADIUM: 5 },
      async () => ({ taxes: [], capacity: 100 })
    );
    const rows = result.productionInfo!.produce;
    expect(rows.reduce((sum, row) => sum + row.amount, 0)).toBeCloseTo(45);
    expect(rows.find((row) => row.resource === "IRON")!.amount).toBeCloseTo(
      31.5
    );
    expect(
      rows.find((row) => String(row.resource) === "TIN")!.amount
    ).toBeCloseTo(9.45);
    expect(result.productionInfo!.netDEC).toBeCloseTo(
      rows.reduce((sum, row) => sum + row.sellPriceDEC, 0)
    );
  });

  it("does not split iron on construction projects", async () => {
    const [result] = await enrichWithProductionInfo(
      [deed({ is_construction: true })],
      { IRON: 1 },
      async () => ({ taxes: [], capacity: 100 })
    );
    expect(result.productionInfo!.produce).toHaveLength(1);
    expect(result.productionInfo!.produce[0].resource).toBe("IRON");
  });

  it("includes trifoil from the worksite and prices the vault at sell value", async () => {
    const [result] = await enrichWithProductionInfo(
      [
        deed({
          token_symbol: "TAX",
          worksite_type: "KEEP",
          projected_amount_received: 2,
        }),
      ],
      { TRIFOIL: 10, WOOD: 3, GRAIN: 0.01 },
      async () => ({ taxes: [{ token: "WOOD", balance: 5 }], capacity: 100 })
    );
    expect(result.productionInfo!.produce).toEqual([
      expect.objectContaining({ resource: "TRIFOIL", amount: 2 }),
      expect.objectContaining({ resource: "WOOD", amount: 5 }),
    ]);
    expect(result.productionInfo!.netDEC).toBeCloseTo((20 + 15 - 10) * 0.95);
  });

  it("merges TRIFOIL already settled into the vault with the keep's projected mint into one row", async () => {
    const [result] = await enrichWithProductionInfo(
      [
        deed({
          token_symbol: "TAX",
          worksite_type: "KEEP",
          projected_amount_received: 22.675,
        }),
      ],
      { TRIFOIL: 10, WOOD: 3, GRAIN: 0.01 },
      async () => ({
        taxes: [
          { token: "TRIFOIL", balance: 0.936 },
          { token: "WOOD", balance: 5 },
        ],
        capacity: 100,
      })
    );
    const produce = result.productionInfo!.produce;
    expect(produce.filter((r) => String(r.resource) === "TRIFOIL")).toEqual([
      expect.objectContaining({ amount: 22.675 + 0.936 }),
    ]);
    expect(produce).toHaveLength(2);
  });
});

describe("player deed worksite and building filters", () => {
  it("counts legacy research and aura plots without the corresponding building once", () => {
    const deeds = [
      deed({ worksite_type: "Research Hut" }, { resource_symbol: "RESEARCH" }),
      deed({ worksite_type: "Aura Lab" }, { resource_symbol: "AURA" }),
      deed({}, { resource_symbol: "research", worksiteDetail: null }),
      deed({}, { resource_symbol: "AURA", building_type: "tower" }),
      deed(
        {},
        {
          resource_symbol: null,
          structure_type: "Research Hut",
          worksiteDetail: null,
        }
      ),
      deed({}, { resource_symbol: "RESEARCH", building_type: "tower" }),
      deed(
        {},
        { resource_symbol: "AURA", buildingDetail: { building_type: "aura" } }
      ),
      deed({ worksite_type: "Ore Mine" }, { resource_symbol: "IRON" }),
    ];

    expect(summarizeDeedsData(deeds).incompatibleLand2Plots).toBe(5);
  });

  it("counts Land 1.75 resource/land_stats mismatches and each building once", () => {
    const ore = '{ "resources": ["ore"] }';
    const grain = '{ "resources": ["grain"] }';
    const wood = '{ "resources": ["wood"] }';
    const deeds = [
      // production example: GRAIN on an ore deed, no worksite
      deed(
        {},
        { resource_symbol: "GRAIN", land_stats: ore, worksiteDetail: null }
      ),
      // WOOD on a grain deed
      deed({}, { resource_symbol: "WOOD", land_stats: grain }),
      // matches, ORE/IRON alias included
      deed({}, { resource_symbol: "GRAIN", land_stats: grain }),
      deed({}, { resource_symbol: "IRON", land_stats: ore }),
      deed({}, { resource_symbol: "ORE", land_stats: ore }),
      // never terrain-bound: Keep/Castle TAX, Outpost ESSENCE, SPS
      deed({}, { resource_symbol: "TAX", land_stats: wood }),
      deed({}, { resource_symbol: "ESSENCE", land_stats: ore }),
      deed({}, { resource_symbol: "SPS", land_stats: grain }),
      // no land_stats to compare against
      deed({}, { resource_symbol: "GRAIN", land_stats: null }),
      deed(
        { worksite_type: "Ore Mine" },
        {
          building_type: "mill",
          buildingDetail: { building_type: "mill" },
        }
      ),
      deed({}, { building_type: "furnace", worksiteDetail: null }),
      deed(
        {},
        { buildingDetail: { building_type: null }, worksiteDetail: null }
      ),
    ];

    expect(summarizeDeedsData(deeds)).toMatchObject({
      incompatiblePlotDefinitions: 2,
      buildings: { mill: 1, furnace: 1, Unknown: 1 },
    });
  });

  it("uses Land 2.0 worksite details in summaries", () => {
    // mavs-sl shapes: the name lives in worksiteDetail and structure_type
    const keep = deed(
      { worksite_type: "KEEP", token_symbol: "TAX" },
      {
        structure_type: "KEEP",
        resource_symbol: "TAX",
        land_stats: '{ "resources": ["wood"] }',
      }
    );
    const outpost = deed(
      { worksite_type: "Outpost", token_symbol: "ESSENCE" },
      {
        structure_type: "Outpost",
        resource_symbol: "ESSENCE",
        land_stats: '{ "resources": ["ore"] }',
      }
    );
    const farm = deed(
      { worksite_type: "Grain Farm", token_symbol: "GRAIN" },
      {
        structure_type: "Grain Farm",
        resource_symbol: "GRAIN",
        land_stats: '{ "resources": ["grain"] }',
      }
    );

    expect(summarizeDeedsData([keep, outpost, farm])).toMatchObject({
      incompatiblePlotDefinitions: 0,
      worksites: { KEEP: 1, Outpost: 1, "Grain Farm": 1 },
    });
  });

  it("counts construction and buildings apart from worksites", () => {
    const worksiteBuild = deed(
      { worksite_type: "", is_construction: true },
      { structure_type: "Construction" }
    );
    const buildingBuild = deed(
      { worksite_type: "", is_construction: true },
      {
        structure_type: "Construction",
        building_type: "mill",
      }
    );
    const mill = deed(
      {},
      {
        structure_type: "Mill",
        building_type: "mill",
        worksiteDetail: null,
        buildingDetail: { building_type: "mill" },
      }
    );

    expect(
      summarizeDeedsData([worksiteBuild, buildingBuild, mill])
    ).toMatchObject({ worksites: { Construction: 1 }, buildings: { mill: 2 } });
    expect(
      summarizeDeedsData([worksiteBuild, buildingBuild, mill]).worksites
    ).toEqual({ Construction: 1 });
  });

  it("counts buildings per level, without a level as 0", () => {
    const building = (building_type: string, building_level?: number) =>
      deed(
        {},
        {
          building_type,
          worksiteDetail: null,
          buildingDetail: { building_type, building_level },
        }
      );
    expect(
      summarizeDeedsData([
        building("mill", 1),
        building("mill", 1),
        building("mill", 2),
        building("tower"),
      ]).buildingLevels
    ).toEqual({ mill: { 1: 2, 2: 1 }, tower: { 0: 1 } });
  });

  it("uses the detail worksite in summaries and production rows", () => {
    const updated = deed({ worksite_type: "Ore Mine" });
    const detailOnly = deed({ worksite_type: "Logging Camp" });
    const noWorksite = deed({}, { worksiteDetail: null });
    const emptyWorksite = deed({ worksite_type: "" });

    expect(
      summarizeDeedsData([updated, detailOnly, noWorksite, emptyWorksite])
        .worksites
    ).toEqual({
      "Ore Mine": 1,
      "Logging Camp": 1,
      unknown: 2,
    });
    expect(toProductionRow(updated, 0).worksiteType).toBe("Ore Mine");
    expect(toProductionRow(detailOnly, 0).worksiteType).toBe("Logging Camp");
  });

  it("reads a lone deed's worksite from structure_type, never a building or construction", () => {
    const plot = (fields: Record<string, string | null>) =>
      getPlotWorksiteType({
        structure_type: null,
        building_type: null,
        ...fields,
      });
    expect(plot({ structure_type: "KEEP" })).toBe("KEEP");
    expect(plot({ structure_type: "Outpost" })).toBe("Outpost");
    expect(plot({ structure_type: "Grain Farm" })).toBe("Grain Farm");
    expect(plot({ structure_type: "Construction" })).toBeNull();
    expect(plot({ structure_type: "Mill", building_type: "mill" })).toBeNull();
    expect(
      plot({ structure_type: "Construction", building_type: "mill" })
    ).toBeNull();
    expect(plot({ structure_type: "Quarry" })).toBe("Quarry");
    expect(plot({})).toBeNull();
  });

  it("filters by worksite detail without rewriting the deed and attaches building details", async () => {
    const raw = await createSplReads(async () => ({
      status: "success",
      data: {
        deeds: [
          { deed_uid: "keep", player: "player", structure_type: "KEEP" },
          { deed_uid: "missing", player: "player", structure_type: "KEEP" },
          {
            deed_uid: "castle",
            player: "player",
            structure_type: "CASTLE",
          },
          {
            deed_uid: "mine",
            player: "player",
            structure_type: "Ore Mine",
          },
          {
            deed_uid: "mill",
            player: "player",
            structure_type: "Mill",
            building_type: "mill",
          },
          { deed_uid: "empty", player: "player", structure_type: null },
        ],
        building_details: [
          { deed_uid: "mill", building_type: "mill", building_level: 2 },
        ],
        worksite_details: [
          { deed_uid: "keep", worksite_type: "KEEP" },
          { deed_uid: "castle", worksite_type: "CASTLE" },
          { deed_uid: "mine", worksite_type: "Ore Mine" },
        ],
        staking_details: [],
        has_more: false,
      },
    })).fetchRegionDataPlayer("player");
    const deeds = mapRegionDataToDeedComplete(raw);
    const ids = (filter: Parameters<typeof filterDeeds>[1]) =>
      filterDeeds(deeds, filter).map((item) => item.deed_uid);

    expect(ids({ filter_worksites: ["KEEP"] })).toEqual(["keep"]);
    expect(ids({ filter_worksites: ["CASTLE", "Ore Mine"] })).toEqual([
      "castle",
      "mine",
    ]);
    expect(ids({ filter_worksites: ["Quarry"] })).toEqual([]);
    expect(ids({ filter_buildings: ["mill"] })).toEqual(["mill"]);
    expect(
      deeds.find((item) => item.deed_uid === "mill")?.buildingDetail
    ).toMatchObject({
      building_type: "mill",
      building_level: 2,
    });
    expect(
      deeds.find((item) => item.deed_uid === "keep")?.buildingDetail
    ).toBeNull();
    expect(ids({ filter_developed: true })).toEqual([
      "keep",
      "missing",
      "castle",
      "mine",
      "mill",
    ]);
    expect(ids({ filter_developed: false })).toEqual(["empty"]);
  });

  it("normalizes empty detail arrays and rejects invalid envelopes and detail lists", async () => {
    const read = (body: unknown) =>
      createSplReads(async () => body).fetchRegionDataPlayer("player");
    const empty = {
      deeds: [],
      building_details: null,
      worksite_details: null,
      staking_details: null,
      has_more: false,
    };
    expect(await read({ status: "success", data: empty })).toEqual({
      deeds: [],
      building_details: [],
      worksite_details: [],
      staking_details: [],
    });
    await expect(read({ status: "error", data: empty })).rejects.toThrow();
    await expect(read({ status: "success", data: {} })).rejects.toThrow();
    for (const field of [
      "building_details",
      "worksite_details",
      "staking_details",
    ]) {
      await expect(
        read({
          status: "success",
          data: {
            deeds: [{ player: "player" }],
            building_details: [],
            worksite_details: [],
            staking_details: [],
            [field]: {},
          },
        })
      ).rejects.toThrow();
    }
  });

  it("rejects deed lists with a null or missing player", async () => {
    const read = (deed: unknown) =>
      createSplReads(async () => ({
        status: "success",
        data: {
          deeds: [deed],
          building_details: [],
          worksite_details: [],
          staking_details: [],
        },
      })).fetchRegionDataPlayer("player");
    await expect(read({ player: null })).rejects.toThrow();
    await expect(read({})).rejects.toThrow();
  });

  it("returns null for an unknown plot but rejects failed single-deed responses", async () => {
    const read = (body: unknown) =>
      createSplReads(async () => body).fetchDeed(1);
    await expect(read({ status: "success" })).resolves.toBeNull();
    await expect(
      read({
        status: "success",
        data: { plot_id: 1, deed_uid: "deed", player: "player" },
      })
    ).resolves.toEqual({ plot_id: 1, deed_uid: "deed", player: "player" });
    await expect(read({ status: "error" })).rejects.toThrow();
    await expect(read({ status: "success", data: [] })).rejects.toThrow();
    await expect(
      read({
        status: "success",
        data: { plot_id: 2, deed_uid: "deed", player: "player" },
      })
    ).rejects.toThrow();
    await expect(
      read({
        status: "success",
        data: { plot_id: 1, deed_uid: "deed", player: null },
      })
    ).rejects.toThrow();
  });
});

describe("ore deed filter", () => {
  it("matches ore and legacy iron symbols without matching other resources", () => {
    const iron = deed({});
    const ore = deed({}, { resource_symbol: "ORE" });
    const wood = deed({}, { resource_symbol: "WOOD" });
    expect(
      filterDeeds([iron, ore, wood], { filter_resources: ["ORE"] })
    ).toEqual([iron, ore]);
  });

  describe("DEC stake summaries", () => {
    it("counts regional worksite stake once and each discounted building stake once", () => {
      const deeds = [
        {
          deed_uid: "worksite",
          player: "player",
          region_uid: "region",
          stakingDetail: {
            total_dec_staked: 100_000,
            total_dec_stake_needed: 40_000,
            total_dec_stake_in_use: 35_000,
            dec_stake_needed_discount: -0.2,
            building_dec_staked: 0,
          },
        },
        {
          deed_uid: "building",
          player: "player",
          region_uid: "region",
          stakingDetail: {
            total_dec_staked: 100_000,
            total_dec_stake_needed: 0,
            total_dec_stake_in_use: 0,
            dec_stake_needed_discount: -0.1,
            building_dec_staked: 45_000,
          },
          buildingDetail: { building_dec_staked: 45_000 },
        },
        {
          deed_uid: "building2",
          player: "player",
          region_uid: "region",
          stakingDetail: {
            total_dec_staked: 100_000,
            building_dec_staked: 50_000,
          },
          buildingDetail: { building_dec_staked: 50_000 },
        },
      ] as DeedComplete[];

      expect(summarizeDeedsData(deeds)).toMatchObject({
        totalDecStaked: 195_000,
        totalBuildingDecStaked: 95_000,
        totalDecNeeded: 135_000,
        totalDecInUse: 130_000,
        totalDecSaved: 15_000,
      });
    });

    it("uses the building detail when staking details are absent", () => {
      const deeds = [
        {
          deed_uid: "building",
          player: "player",
          region_uid: "region",
          stakingDetail: null,
          buildingDetail: { building_dec_staked: 45_000 },
        },
        {
          deed_uid: "worksite",
          player: "player",
          region_uid: "region",
          stakingDetail: { total_dec_staked: 10_000 },
        },
      ] as DeedComplete[];
      expect(summarizeDeedsData(deeds)).toMatchObject({
        totalDecStaked: 55_000,
        totalDecNeeded: 45_000,
        totalDecInUse: 45_000,
        totalDecSaved: 5_000,
      });
    });

    it("distinguishes a free building from an unknown building stake", () => {
      const deeds = [
        {
          deed_uid: "free",
          player: "player",
          region_uid: "region",
          stakingDetail: { building_dec_staked: 0 },
          buildingDetail: { building_dec_staked: 0 },
        },
        {
          deed_uid: "unknown",
          player: "player",
          region_uid: "region",
          stakingDetail: null,
          buildingDetail: { building_dec_staked: null },
        },
      ] as DeedComplete[];
      expect(summarizeDeedsData(deeds).totalDecSaved).toBe(50_000);
    });
  });
});
