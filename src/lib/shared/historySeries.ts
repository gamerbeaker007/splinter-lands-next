import {
  bucketByPeriod,
  bucketBySymbol,
  ChartPeriod,
  dayOf,
} from "@/lib/shared/chartPeriod";
import { BurnCardsDataPoint } from "@/types/burn";

/** Boosted harvest PP per resource (end of period). */
export type HarvestPPPoint = {
  date: string;
  token_symbol: string;
  total_harvest_pp: number;
};

/** Active deed counts (end of period). */
export type ActivityPoint = {
  date: string;
  active_based_on_pp: number;
  active_based_on_in_use: number;
};

/** Date-sorted resource tracking rows → harvest PP per resource per period. */
export function bucketHarvestPP(
  rows: readonly {
    date: Date | string;
    token_symbol: string;
    total_harvest_pp: number;
  }[],
  period: ChartPeriod
): HarvestPPPoint[] {
  const daily = rows.map((row) => ({
    date: dayOf(row.date),
    token_symbol: row.token_symbol,
    total_harvest_pp: row.total_harvest_pp,
  }));
  return bucketBySymbol(
    daily,
    period,
    (row) => row.token_symbol,
    (date, _symbol, list) => ({ ...list.at(-1)!, date })
  );
}

/** Date-sorted active rows → active deed counts per period. */
export function bucketActivity(
  rows: readonly {
    date: Date | string;
    active_based_on_pp: number;
    active_based_on_in_use: number;
  }[],
  period: ChartPeriod
): ActivityPoint[] {
  const daily = rows.map((row) => ({
    date: dayOf(row.date),
    active_based_on_pp: row.active_based_on_pp,
    active_based_on_in_use: row.active_based_on_in_use,
  }));
  return bucketByPeriod(daily, period, (date, list) => ({
    ...list.at(-1)!,
    date,
  }));
}

/** Tokens plotted in the burn chart and shown in the overview cards. */
export const BURN_TOKENS = ["GLINT", "DEC", "MERITS", "CINDER"] as const;

export type BurnHistory = {
  /** Every token's balance on the latest day. */
  latest: BurnCardsDataPoint[];
  /** BURN_TOKENS balances per period (end of period). */
  series: BurnCardsDataPoint[];
};

/**
 * Date-sorted burned token balances → latest day plus chart series. The
 * worker stores one account ($BURNED_CARDS), so there is one row per token
 * per day.
 */
export function bucketBurnBalances(
  rows: readonly {
    date: Date | string;
    token: string;
    balance: unknown;
  }[],
  period: ChartPeriod
): BurnHistory {
  const perDay = new Map<string, BurnCardsDataPoint>();
  for (const row of rows) {
    const date = dayOf(row.date);
    perDay.set(`${date}|${row.token}`, {
      date,
      token: row.token,
      balance: Number(row.balance),
    });
  }
  const daily = [...perDay.values()];
  const latestDate = daily.at(-1)?.date;
  const tokens = new Set<string>(BURN_TOKENS);
  const series = bucketBySymbol(
    daily.filter((point) => tokens.has(point.token)),
    period,
    (point) => point.token,
    (date, _token, list) => ({ ...list.at(-1)!, date })
  );
  return {
    latest: daily.filter((point) => point.date === latestDate),
    series,
  };
}
