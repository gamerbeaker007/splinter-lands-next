import { describe, expect, it } from "vitest";
import { PERIOD_CAPS } from "./chartPeriod";
import {
  bucketActivity,
  bucketBurnBalances,
  bucketHarvestPP,
} from "./historySeries";
import {
  bucketTradeHubHistory,
  computeTradeHubDaily,
} from "./tradeHubHistoryPeriod";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

function hub(date: string, symbol: string, burned: number, decVol: number) {
  return {
    date: day(date),
    token_symbol: symbol,
    resource_volume_1: 1,
    dec_volume_1: decVol,
    burned_dec: burned,
    resource_quantity: "100",
    dec_quantity: String(burned * 10),
  };
}

describe("trade hub history", () => {
  // 30 days in November, two pools each burning 1 and 2 DEC per day.
  const rows = Array.from({ length: 30 }, (_, i) => {
    const date = `2026-11-${String(i + 1).padStart(2, "0")}`;
    return [hub(date, "WOOD", 1, 10), hub(date, "STONE", 2, 20)];
  }).flat();
  const daily = computeTradeHubDaily(rows);

  it("computes totals and 20-day averages over the full daily history", () => {
    expect(daily.totals).toHaveLength(30);
    expect(daily.totals[0]).toMatchObject({ burned: 3, cumulative: 3 });
    expect(daily.totals[0].sma20).toBeNull();
    expect(daily.totals[19].sma20).toBe(3);
    expect(daily.totals.at(-1)!.cumulative).toBe(90);
  });

  it("returns fewer than 20 days without averages instead of misaligned ones", () => {
    const short = computeTradeHubDaily(rows.slice(0, 4));
    expect(short.totals.map((t) => t.sma20)).toEqual([null, null]);
  });

  it("caps daily points, keeping cumulative burn since the start", () => {
    const long = computeTradeHubDaily(
      Array.from({ length: 120 }, (_, i) =>
        hub(
          new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
          "WOOD",
          1,
          1
        )
      )
    );
    const view = bucketTradeHubHistory(long, "daily");
    expect(view.totals).toHaveLength(PERIOD_CAPS.daily);
    expect(view.pools).toHaveLength(PERIOD_CAPS.daily);
    expect(view.totals.at(-1)!.cumulative).toBe(120);
  });

  it("sums burn, averages volume and keeps end-of-period quantities", () => {
    const [nov] = bucketTradeHubHistory(daily, "monthly").totals;
    expect(nov).toMatchObject({
      date: "2026-11-01",
      burned: 90,
      cumulative: 90,
      dec_volume: 30,
      sma20: null,
    });
    const pools = bucketTradeHubHistory(daily, "monthly").pools;
    expect(pools).toEqual([
      expect.objectContaining({
        token_symbol: "WOOD",
        burned: 30,
        dec_volume: 10,
        dec_quantity: 10,
      }),
      expect.objectContaining({ token_symbol: "STONE", burned: 60 }),
    ]);
  });
});

describe("end-of-period series", () => {
  it("keeps the last harvest PP per resource per period", () => {
    const out = bucketHarvestPP(
      [
        { date: day("2026-11-01"), token_symbol: "WOOD", total_harvest_pp: 1 },
        { date: day("2026-11-30"), token_symbol: "WOOD", total_harvest_pp: 5 },
        { date: day("2026-12-01"), token_symbol: "WOOD", total_harvest_pp: 7 },
      ],
      "monthly"
    );
    expect(out).toEqual([
      { date: "2026-11-01", token_symbol: "WOOD", total_harvest_pp: 5 },
      { date: "2026-12-01", token_symbol: "WOOD", total_harvest_pp: 7 },
    ]);
  });

  it("keeps the last activity counts per period", () => {
    const out = bucketActivity(
      [
        {
          date: day("2025-03-01"),
          active_based_on_pp: 1,
          active_based_on_in_use: 2,
        },
        {
          date: day("2025-12-31"),
          active_based_on_pp: 3,
          active_based_on_in_use: 4,
        },
      ],
      "yearly"
    );
    expect(out).toEqual([
      { date: "2025-01-01", active_based_on_pp: 3, active_based_on_in_use: 4 },
    ]);
  });

  it("splits burn balances into the latest day and the chart tokens", () => {
    const out = bucketBurnBalances(
      [
        { date: day("2026-11-01"), token: "DEC", balance: "-1" },
        { date: day("2026-11-02"), token: "DEC", balance: "-2" },
        { date: day("2026-11-02"), token: "OTHER", balance: "-9" },
      ],
      "monthly"
    );
    expect(out.latest.map((p) => p.token)).toEqual(["DEC", "OTHER"]);
    expect(out.series).toEqual([
      { date: "2026-11-01", token: "DEC", balance: -2 },
    ]);
  });
});
