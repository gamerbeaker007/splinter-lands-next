import {
  bucketByPeriod,
  bucketBySymbol,
  ChartPeriod,
  dayOf,
  lastValue,
  meanValue,
  sumValue,
} from "@/lib/shared/chartPeriod";
import { paddedEMA, paddedSMA } from "@/lib/shared/priceUtils";

const AVERAGE_DAYS = 20;

/** All pools together, per point. */
export type TradeHubTotalPoint = {
  date: string;
  /** DEC burned (sum over the period). */
  burned: number;
  /** DEC burned since the first snapshot, at the end of the period. */
  cumulative: number;
  /** 20-day averages of the daily burn; daily view only. */
  sma20: number | null;
  ema20: number | null;
  /** 24 h DEC volume of all pools (mean over the period). */
  dec_volume: number;
};

/** One pool, per point. */
export type TradeHubPoolPoint = {
  date: string;
  token_symbol: string;
  /** 24 h volumes: mean over the period. */
  resource_volume: number;
  dec_volume: number;
  /** DEC burned: sum over the period. */
  burned: number;
  /** Pool balances: end of the period. */
  resource_quantity: number;
  dec_quantity: number;
};

export type TradeHubHistory = {
  totals: TradeHubTotalPoint[];
  pools: TradeHubPoolPoint[];
};

type HubRow = {
  date: Date | string;
  token_symbol: string;
  resource_volume_1: number | null;
  dec_volume_1: number | null;
  burned_dec: number | null;
  resource_quantity: string;
  dec_quantity: string;
};

/** Same length as `values`, null until a full window exists. */
function windowed(values: number[], calc: typeof paddedSMA) {
  if (values.length === 0) return [];
  return calc(values, AVERAGE_DAYS).slice(-values.length) as (number | null)[];
}

/**
 * Date-sorted trade hub rows → one point per day. Cumulative burn and the
 * 20-day averages need every earlier day, so they are computed here over the
 * full history before any period grouping.
 */
export function computeTradeHubDaily(rows: readonly HubRow[]): TradeHubHistory {
  const pools: TradeHubPoolPoint[] = rows.map((row) => ({
    date: dayOf(row.date),
    token_symbol: row.token_symbol,
    resource_volume: Number(row.resource_volume_1 ?? 0),
    dec_volume: Number(row.dec_volume_1 ?? 0),
    burned: row.burned_dec ?? 0,
    resource_quantity: Number(row.resource_quantity),
    dec_quantity: Number(row.dec_quantity),
  }));

  const byDay = new Map<string, { burned: number; dec_volume: number }>();
  for (const pool of pools) {
    const day = byDay.get(pool.date) ?? { burned: 0, dec_volume: 0 };
    day.burned += pool.burned;
    day.dec_volume += pool.dec_volume;
    byDay.set(pool.date, day);
  }
  const days = [...byDay].sort(([a], [b]) => a.localeCompare(b));
  const burns = days.map(([, day]) => day.burned);
  const sma = windowed(burns, paddedSMA);
  const ema = windowed(burns, paddedEMA);
  let cumulative = 0;
  const totals = days.map(([date, day], i) => {
    cumulative += day.burned;
    return {
      date,
      burned: day.burned,
      cumulative,
      sma20: sma[i] ?? null,
      ema20: ema[i] ?? null,
      dec_volume: day.dec_volume,
    };
  });

  return { totals, pools };
}

/** Groups the daily trade hub history into one period. */
export function bucketTradeHubHistory(
  daily: TradeHubHistory,
  period: ChartPeriod
): TradeHubHistory {
  const totals = bucketByPeriod(daily.totals, period, (date, days) =>
    period === "daily"
      ? days[0]
      : {
          date,
          burned: sumValue(days.map((d) => d.burned)) ?? 0,
          cumulative: days.at(-1)!.cumulative,
          sma20: null,
          ema20: null,
          dec_volume: meanValue(days.map((d) => d.dec_volume)) ?? 0,
        }
  );
  const pools = bucketBySymbol(
    daily.pools,
    period,
    (row) => row.token_symbol,
    (date, token_symbol, rows) =>
      period === "daily"
        ? rows.at(-1)!
        : {
            date,
            token_symbol,
            resource_volume: meanValue(rows.map((r) => r.resource_volume)) ?? 0,
            dec_volume: meanValue(rows.map((r) => r.dec_volume)) ?? 0,
            burned: sumValue(rows.map((r) => r.burned)) ?? 0,
            resource_quantity:
              lastValue(rows.map((r) => r.resource_quantity)) ?? 0,
            dec_quantity: lastValue(rows.map((r) => r.dec_quantity)) ?? 0,
          }
  );
  return { totals, pools };
}
