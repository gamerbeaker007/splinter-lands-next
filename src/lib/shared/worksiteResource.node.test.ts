import { describe, expect, it } from "vitest";
import { oreSplitMinCase } from "@/lib/shared/oreSplit";
import {
  compareResources,
  orderByResource,
  worksiteProductionResource,
  worksiteResource,
  worksiteRewardShares,
} from "./worksiteResource";

const deed = (
  token: string | null,
  worksite_type: string | null = null,
  structure_type: string | null = null
) => ({
  structure_type,
  worksiteDetail:
    token === null ? null : { token_symbol: token, worksite_type },
});

describe("worksiteResource", () => {
  it("accounts an ore mine reporting IRON as ORE", () => {
    expect(worksiteResource(deed("IRON", "Ore Mine"))).toBe("ORE");
    expect(worksiteResource(deed("IRON", "", "Ore Mine"))).toBe("ORE");
  });

  it("keeps every other token", () => {
    expect(worksiteResource(deed("GRAIN", "Grain Farm"))).toBe("GRAIN");
    expect(worksiteResource(deed("TAX", "KEEP"))).toBe("TAX");
    expect(worksiteResource(deed(null))).toBe("");
  });
});

describe("orderByResource", () => {
  it("orders known resources first and keeps unknown keys", () => {
    expect(
      Object.keys(orderByResource({ NEW: 1, STONE: 2, ORE: 3, GRAIN: 4 }))
    ).toEqual(["GRAIN", "STONE", "ORE", "NEW"]);
  });
});

describe("production charts", () => {
  it("shows a Keep/Castle as TRIFOIL and an ore mine as ORE", () => {
    expect(worksiteProductionResource(deed("TAX", "KEEP"))).toBe("TRIFOIL");
    expect(worksiteProductionResource(deed("IRON", "Ore Mine"))).toBe("ORE");
  });

  it("splits ore mine rewards into the individual ores at the base PP", () => {
    const mine = {
      ...deed("IRON", "Ore Mine"),
      stakingDetail: { total_base_pp_after_cap: 40_000 },
    };
    expect(worksiteRewardShares(mine)).toEqual(oreSplitMinCase(40_000));
    expect(worksiteRewardShares(deed("TAX", "CASTLE"))).toEqual({
      TRIFOIL: 1,
    });
  });

  it("orders the individual ores right after ORE", () => {
    expect(
      ["SPS", "TIN", "GRAIN", "IRON", "ORE"].sort(compareResources)
    ).toEqual(["GRAIN", "ORE", "IRON", "TIN", "SPS"]);
  });
});
