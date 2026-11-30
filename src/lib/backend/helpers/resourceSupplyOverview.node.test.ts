import { Prisma } from "@/generated/prisma/client";
import type {
  ResourceHubMetrics,
  ResourceSupply,
  ResourceTracking,
} from "@/generated/prisma/client";
import { describe, expect, it } from "vitest";
import { computeResourceSupplyOverview } from "./resourceSupplyOverview";

const date = new Date("2026-01-01");
const tracking: ResourceTracking = {
  date,
  token_symbol: "GRAIN",
  total_harvest_pp: 0,
  total_base_pp_after_cap: 0,
  rewards_per_hour: 0,
  cost_per_h_grain: 0,
  cost_per_h_wood: 0,
  cost_per_h_stone: 0,
  cost_per_h_iron: 0,
  costs_per_hour: null,
};

describe("supply overview", () => {
  it("uses the same aggregate snapshot for the region and pool values", () => {
    const supply: ResourceSupply = {
      date,
      resource: "GRAIN",
      total_supply: new Prisma.Decimal("11.75"),
      in_region: new Prisma.Decimal("10.5"),
      in_lp: new Prisma.Decimal("1.25"),
    };
    const pool = {
      token_symbol: "GRAIN",
      resource_quantity: "5",
    } as ResourceHubMetrics;
    const result = computeResourceSupplyOverview(
      "2026-01-01",
      [supply],
      [tracking],
      [pool]
    );
    expect(result.resource.GRAIN).toMatchObject({
      supply: 10.5,
      trade_hub_supply: 1.25,
    });
  });

  it("retains the original interpretation of historical snapshots", () => {
    const supply: ResourceSupply = {
      date,
      resource: "GRAIN",
      total_supply: new Prisma.Decimal(10),
      in_region: null,
      in_lp: null,
    };
    const pool = {
      token_symbol: "GRAIN",
      resource_quantity: "5",
    } as ResourceHubMetrics;
    const result = computeResourceSupplyOverview(
      "2026-01-01",
      [supply],
      [tracking],
      [pool]
    );
    expect(result.resource.GRAIN).toMatchObject({
      supply: 10,
      trade_hub_supply: 5,
    });
  });
});
