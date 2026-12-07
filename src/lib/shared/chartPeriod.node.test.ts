import { describe, expect, it } from "vitest";
import {
  bucketByPeriod,
  lastValue,
  meanValue,
  PERIOD_CAPS,
  periodStart,
  sumValue,
} from "./chartPeriod";
import { bucketResourceSupply } from "./resourceSupplyPeriod";
import { bucketTradeHubPrices } from "./tradeHubPricePeriod";
import {
  ResourceSupplyOverview,
  ResourceSupplyRow,
} from "@/types/resourceSupplyOverview";

function days(from: string, count: number): string[] {
  const start = Date.parse(`${from}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) =>
    new Date(start + i * 86_400_000).toISOString().slice(0, 10)
  );
}

describe("periodStart", () => {
  it("maps a date to the first day of its bucket", () => {
    // 2026-12-06 is a Sunday, 2026-12-07 a Monday.
    expect(periodStart("2026-12-06", "weekly")).toBe("2026-11-30");
    expect(periodStart("2026-12-07", "weekly")).toBe("2026-12-07");
    expect(periodStart("2026-12-07", "monthly")).toBe("2026-12-01");
    expect(periodStart("2026-12-07", "yearly")).toBe("2026-01-01");
    expect(periodStart("2026-12-07", "daily")).toBe("2026-12-07");
  });
});

describe("bucketByPeriod", () => {
  const entries = days("2024-01-01", 3 * 365).map((date) => ({ date }));

  it.each(["daily", "weekly", "monthly", "yearly"] as const)(
    "caps %s at its own limit, keeping the newest buckets",
    (period) => {
      const out = bucketByPeriod(entries, period, (start, list) => ({
        start,
        n: list.length,
      }));
      expect(out.length).toBeLessThanOrEqual(PERIOD_CAPS[period]);
      expect(out.at(-1)!.start).toBe(periodStart(entries.at(-1)!.date, period));
    }
  );

  it("returns 36 months for three years of days", () => {
    const out = bucketByPeriod(entries, "monthly", (start) => start);
    expect(out).toHaveLength(36);
    expect(out[0]).toBe("2024-01-01");
  });
});

describe("value reducers", () => {
  it("skips missing values", () => {
    expect(lastValue([1, 2, null])).toBe(2);
    expect(meanValue([1, null, 3])).toBe(2);
    expect(sumValue([1, null, 3])).toBe(4);
    expect(lastValue([null])).toBeNull();
    expect(meanValue([])).toBeNull();
    expect(sumValue([undefined])).toBeNull();
  });
});

function row(total: number, production: number, net: number | null) {
  return {
    kind: "worksite",
    supply: total,
    trade_hub_supply: 0,
    total_supply: total,
    daily_production: production,
    worksite_consume: 1,
    consumes: {},
    net_change: net,
    window_production: production,
    window_worksite_consume: 1,
    implied_consume: 2,
    implied_consume_7d: 2,
    other_consume_7d: 1,
    days_7d: 7,
  } satisfies ResourceSupplyRow;
}

describe("bucketResourceSupply", () => {
  const history: ResourceSupplyOverview[] = [
    { date: "2026-11-29", resource: { WOOD: row(100, 10, null) } },
    { date: "2026-11-30", resource: { WOOD: row(110, 20, 10) } },
    { date: "2026-12-01", resource: { WOOD: row(105, 30, -5) } },
  ];

  it("takes end-of-period supply, mean rates and summed net change", () => {
    const [nov, dec] = bucketResourceSupply(history, "monthly");
    expect(nov.date).toBe("2026-11-01");
    expect(nov.resource.WOOD.total_supply).toBe(110);
    expect(nov.resource.WOOD.daily_production).toBe(15);
    expect(nov.resource.WOOD.net_change).toBe(10);
    expect(dec.resource.WOOD.total_supply).toBe(105);
  });

  it("returns daily entries unchanged, capped at 90", () => {
    expect(bucketResourceSupply(history, "daily")).toEqual(history);
  });
});

describe("bucketTradeHubPrices", () => {
  const rows = [
    ["2026-11-29", "WOOD", 1],
    ["2026-11-29", "STONE", 5],
    ["2026-11-30", "WOOD", 2],
    ["2026-12-01", "WOOD", 3],
  ].map(([date, token_symbol, price]) => ({
    date: new Date(`${date}T00:00:00Z`),
    token_symbol: token_symbol as string,
    factor: price as number,
    resource_price: price as number,
    dec_price: 1 / (price as number),
    dec_usd_value: 0.001,
  }));

  it("keeps each pool's end-of-period price", () => {
    const monthly = bucketTradeHubPrices(rows, "monthly");
    expect(monthly).toEqual([
      expect.objectContaining({
        date: "2026-11-01",
        token_symbol: "WOOD",
        resource_price: 2,
      }),
      expect.objectContaining({
        date: "2026-11-01",
        token_symbol: "STONE",
        resource_price: 5,
      }),
      expect.objectContaining({
        date: "2026-12-01",
        token_symbol: "WOOD",
        resource_price: 3,
      }),
    ]);
  });

  it("sends only the plotted fields with string dates", () => {
    const [point] = bucketTradeHubPrices(rows, "daily");
    expect(Object.keys(point).sort()).toEqual(
      [
        "date",
        "dec_price",
        "dec_usd_value",
        "factor",
        "resource_price",
        "token_symbol",
      ].sort()
    );
    expect(point.date).toBe("2026-11-29");
  });
});
