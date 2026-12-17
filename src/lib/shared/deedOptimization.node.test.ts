import { describe, expect, it } from "vitest";
import { StakingDetail, WorksiteDetail } from "@/generated/prisma/client";
import { DeedComplete } from "@/types/deed";
import {
  isOptimizable,
  optimizeDeeds,
  summarizeOptimizations,
} from "./deedOptimization";

const deed = (
  worksite: string,
  token: string,
  extra: Partial<DeedComplete> = {},
  staking: Partial<StakingDetail> = {}
) =>
  ({
    deed_uid: `${worksite}-${extra.plot_id ?? 1}`,
    plot_id: 1,
    deed_type: "Plains",
    plot_status: "natural",
    magic_type: null,
    worksiteDetail: {
      token_symbol: token,
      worksite_type: worksite,
      resource_recipe: [],
      is_construction: false,
    } as unknown as WorksiteDetail,
    stakingDetail: {
      total_base_pp_after_cap: 10_000,
      total_harvest_pp: 20_000,
      total_terrain_boost_pp: 0,
      total_deed_status_token_boost_pp: 0,
      total_card_abilities_boost_pp: 0,
      grain_food_discount: 0,
      lite_food_discount: 0,
      ...staking,
    } as StakingDetail,
    ...extra,
  }) as DeedComplete;

const spsRatio = 0.01;
const prices = { GRAIN: 0.01, SPS: 50, WOOD: 1, STONE: 1, VIRTULIUM: 0.1 };

describe("deed optimization", () => {
  it("offers the worksites the plot allows and flags a better one", () => {
    const [opt] = optimizeDeeds({
      deeds: [deed("Grain Farm", "GRAIN")],
      prices,
      spsRatio,
    });
    expect(opt.options.map((o) => o.worksite).sort()).toEqual([
      "Grain Farm",
      "Shard Mine",
    ]);
    expect(opt.current.worksite).toBe("Grain Farm");
    expect(opt.best.worksite).toBe("Shard Mine");
    expect(opt.gainDEC).toBeCloseTo(opt.best.netDEC - opt.current.netDEC);
    expect(isOptimizable(opt)).toBe(true);
    // 20k harvest PP × 0.01 SPS × 0.9 after tax
    expect(opt.best.produce[0].amount).toBeCloseTo(180);
  });

  it("keeps the current worksite when it is already the best", () => {
    const [opt] = optimizeDeeds({
      deeds: [deed("Grain Farm", "GRAIN")],
      prices: { ...prices, SPS: 0.0001, GRAIN: 10 },
      spsRatio,
    });
    expect(opt.best.isCurrent).toBe(true);
    expect(opt.gainDEC).toBe(0);
    expect(isOptimizable(opt)).toBe(false);
  });

  it("moves the deed status and card ability boosts with the worksite", () => {
    const [opt] = optimizeDeeds({
      deeds: [
        deed(
          "Shard Mine",
          "SPS",
          { plot_status: "occupied" },
          {
            total_harvest_pp: 25_000,
            total_deed_status_token_boost_pp: 10_000,
            total_card_abilities_boost_pp: 1_000,
          }
        ),
      ],
      prices,
      spsRatio,
    });
    const outpost = opt.options.find((o) => o.worksite === "Outpost")!;
    const shard = opt.options.find((o) => o.worksite === "Shard Mine")!;
    expect(shard.harvestPP).toBe(25_000);
    expect(outpost.harvestPP).toBe(14_000);
  });

  it("offers the magical worksite of the plot's element only", () => {
    const [opt] = optimizeDeeds({
      deeds: [
        deed("Grain Farm", "GRAIN", {
          plot_status: "magical",
          magic_type: "life",
        }),
      ],
      prices,
      spsRatio,
    });
    const names = opt.options.map((o) => o.worksite);
    expect(names).toContain("Sky Nimbus");
    expect(names).not.toContain("Ember Forge");
  });

  it("leaves out keeps, castles and buildings, and sorts by gain", () => {
    const opts = optimizeDeeds({
      deeds: [
        deed("KEEP", "TAX", { plot_status: "kingdom", plot_id: 2 }),
        deed("Grain Farm", "GRAIN", {
          plot_id: 3,
          building_type: "tower",
        }),
        deed("Grain Farm", "GRAIN", { plot_id: 4 }, { total_harvest_pp: 1 }),
        deed("Grain Farm", "GRAIN", { plot_id: 5 }),
      ],
      prices,
      spsRatio,
    });
    expect(opts.map((o) => o.deed.plot_id)).toEqual([5, 4]);
    // A 1 PP plot's gain is below the noise threshold.
    expect(summarizeOptimizations(opts)).toMatchObject({
      plots: 2,
      optimizable: 1,
    });
  });

  it("excludes SPS as a target but keeps a running Shard Mine as current", () => {
    const [grain] = optimizeDeeds({
      deeds: [deed("Grain Farm", "GRAIN")],
      prices,
      spsRatio,
      excludeResources: ["SPS"],
    });
    expect(grain.options.map((o) => o.worksite)).toEqual(["Grain Farm"]);
    expect(isOptimizable(grain)).toBe(false);

    const [shard] = optimizeDeeds({
      deeds: [deed("Shard Mine", "SPS")],
      prices: { ...prices, SPS: 0.0001, GRAIN: 10 },
      spsRatio,
      excludeResources: ["SPS"],
    });
    expect(shard.current.worksite).toBe("Shard Mine");
    expect(shard.best.worksite).toBe("Grain Farm");
    expect(isOptimizable(shard)).toBe(true);
  });
});
