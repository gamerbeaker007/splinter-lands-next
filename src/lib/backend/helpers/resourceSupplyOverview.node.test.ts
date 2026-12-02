import { Prisma } from "@/generated/prisma/client";
import type {
  ResourceHubMetrics,
  ResourceSupply,
  ResourceTracking,
} from "@/generated/prisma/client";
import { describe, expect, it } from "vitest";
import { computeResourceSupplyHistory } from "./resourceSupplyOverview";

function supply(
  date: string,
  resource: string,
  region: number,
  lp: number | null = 0,
  legacy = false
): ResourceSupply {
  return {
    date: new Date(date),
    resource,
    total_supply: new Prisma.Decimal(region + (lp ?? 0)),
    in_region: legacy ? null : new Prisma.Decimal(region),
    in_lp: legacy ? null : lp === null ? null : new Prisma.Decimal(lp),
  };
}

function tracking(
  date: string,
  token_symbol: string,
  perHour: number,
  costs: Record<string, number> = {}
): ResourceTracking {
  return {
    date: new Date(date),
    token_symbol,
    total_harvest_pp: 0,
    total_base_pp_after_cap: 0,
    rewards_per_hour: perHour,
    cost_per_h_grain: costs.GRAIN ?? 0,
    cost_per_h_wood: costs.WOOD ?? 0,
    cost_per_h_stone: costs.STONE ?? 0,
    cost_per_h_iron: costs.IRON ?? 0,
    costs_per_hour: costs,
  };
}

const ORES = ["IRON", "TIN", "COPPER", "RHODIUM", "VANADIUM"];

describe("supply history", () => {
  it("uses the aggregate snapshot for the region and pool values", () => {
    const pool = {
      date: new Date("2026-01-01"),
      token_symbol: "GRAIN",
      resource_quantity: "5",
    } as unknown as ResourceHubMetrics;
    const [day] = computeResourceSupplyHistory(
      [supply("2026-01-01", "GRAIN", 10.5, 1.25)],
      [],
      [pool]
    );
    expect(day.resource.GRAIN).toMatchObject({
      supply: 10.5,
      trade_hub_supply: 1.25,
      total_supply: 11.75,
    });
  });

  it("keeps legacy snapshots but never compares them", () => {
    const pool = {
      date: new Date("2026-01-01"),
      token_symbol: "GRAIN",
      resource_quantity: "5",
    } as unknown as ResourceHubMetrics;
    const history = computeResourceSupplyHistory(
      [
        supply("2026-01-01", "GRAIN", 10, null, true),
        supply("2026-01-02", "GRAIN", 100),
      ],
      [],
      [pool]
    );
    expect(history[0].resource.GRAIN).toMatchObject({
      supply: 10,
      trade_hub_supply: 5,
    });
    expect(history[1].resource.GRAIN.net_change).toBeNull();
  });

  it("derives total consumption from the supply balance", () => {
    const history = computeResourceSupplyHistory(
      [
        supply("2026-01-01", "WOOD", 1000, 100),
        supply("2026-01-02", "WOOD", 1050, 90),
      ],
      [
        tracking("2026-01-01", "WOOD", 10, { GRAIN: 1 }),
        tracking("2026-01-02", "WOOD", 20, { GRAIN: 1 }),
        tracking("2026-01-02", "SPS", 1, { WOOD: 2 }),
      ],
      []
    );
    const wood = history[1].resource.WOOD;
    // production over the day: mean(240, 480) = 360; net change: +40
    expect(wood.net_change).toBe(40);
    expect(wood.window_production).toBe(360);
    expect(wood.implied_consume).toBe(320);
    // SPS consumed 48 WOOD only on day 2: mean(0 absent, 48) = 48
    expect(wood.window_worksite_consume).toBe(48);
    expect(wood.implied_consume_7d).toBe(320);
    expect(wood.other_consume_7d).toBe(272);
    expect(wood.days_7d).toBe(1);
    expect(wood.consumes).toEqual({ GRAIN: 24 });
  });

  it("skips gaps between snapshot days", () => {
    const history = computeResourceSupplyHistory(
      [supply("2026-01-01", "WOOD", 1000), supply("2026-01-03", "WOOD", 900)],
      [tracking("2026-01-03", "WOOD", 1)],
      []
    );
    expect(history[1].resource.WOOD.net_change).toBeNull();
    expect(history[1].resource.WOOD.implied_consume_7d).toBeNull();
  });

  it("averages the days that have a balance in the last 7 days", () => {
    const rows = [1000, 1010, 1030, 1030].map((amount, i) =>
      supply(`2026-01-0${i + 1}`, "STONE", amount)
    );
    const prod = [1, 2, 3, 4].map((_, i) =>
      tracking(`2026-01-0${i + 1}`, "STONE", 1)
    );
    const history = computeResourceSupplyHistory(rows, prod, []);
    // implied per day: 24-10, 24-20, 24-0
    expect(history[3].resource.STONE.implied_consume_7d).toBeCloseTo(14);
    expect(history[3].resource.STONE.days_7d).toBe(3);
  });

  it("groups the ores and ignores the planner IRON copy of ORE", () => {
    const day = (date: string, amount: number) =>
      ORES.map((ore) => supply(date, ore, amount));
    const history = computeResourceSupplyHistory(
      [...day("2026-01-01", 100), ...day("2026-01-02", 110)],
      [
        tracking("2026-01-01", "ORE", 10, { GRAIN: 5 }),
        tracking("2026-01-01", "IRON", 10, { GRAIN: 5 }),
        tracking("2026-01-02", "ORE", 10, { GRAIN: 5 }),
        tracking("2026-01-02", "IRON", 10, { GRAIN: 5 }),
        tracking("2026-01-02", "SPS", 1, { IRON: 1 }),
      ],
      []
    );
    const { resource } = history[1];
    expect(Object.keys(resource)).toEqual(["ORE", ...ORES, "SPS"]);
    expect(resource.ORE).toMatchObject({
      kind: "ore_group",
      total_supply: 550,
      net_change: 50,
      daily_production: 240,
      worksite_consume: 24,
      implied_consume: 190,
    });
    expect(resource.IRON).toMatchObject({
      kind: "ore",
      net_change: 10,
      daily_production: null,
      implied_consume: null,
    });
    expect(resource.SPS.consumes).toEqual({ IRON: 24 });
  });

  it("shows refined goods with supply and net change only", () => {
    const history = computeResourceSupplyHistory(
      [supply("2026-01-01", "PLANK", 5), supply("2026-01-02", "PLANK", 8)],
      [],
      []
    );
    expect(history[1].resource.PLANK).toMatchObject({
      kind: "other",
      net_change: 3,
      daily_production: null,
      implied_consume: null,
    });
  });
});
