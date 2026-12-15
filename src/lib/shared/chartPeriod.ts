/**
 * Time buckets for daily history charts. Data stays stored per day; charts
 * ask for one period and get at most PERIOD_CAPS[period] points per series.
 */
export const CHART_PERIODS = ["daily", "weekly", "monthly", "yearly"] as const;
export type ChartPeriod = (typeof CHART_PERIODS)[number];

export const DEFAULT_CHART_PERIOD: ChartPeriod = "daily";

/** Most recent buckets returned per period. */
export const PERIOD_CAPS: Record<ChartPeriod, number> = {
  daily: 90,
  weekly: 104,
  monthly: 36,
  yearly: 10,
};

export const PERIOD_LABELS: Record<ChartPeriod, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
};

/** Unit for "per period" chart titles, e.g. "Net change per month". */
export const PERIOD_UNITS: Record<ChartPeriod, string> = {
  daily: "day",
  weekly: "week",
  monthly: "month",
  yearly: "year",
};

export function isChartPeriod(value: unknown): value is ChartPeriod {
  return (
    typeof value === "string" &&
    (CHART_PERIODS as readonly string[]).includes(value)
  );
}

/**
 * First day of the bucket holding `date` (YYYY-MM-DD, UTC): the day itself,
 * the Monday of its ISO week, the 1st of its month or January 1st.
 */
export function periodStart(date: string, period: ChartPeriod): string {
  switch (period) {
    case "daily":
      return date;
    case "weekly": {
      const d = new Date(`${date}T00:00:00Z`);
      const sinceMonday = (d.getUTCDay() + 6) % 7;
      d.setUTCDate(d.getUTCDate() - sinceMonday);
      return d.toISOString().slice(0, 10);
    }
    case "monthly":
      return `${date.slice(0, 7)}-01`;
    case "yearly":
      return `${date.slice(0, 4)}-01-01`;
  }
}

/**
 * Groups date-sorted entries into buckets, merges each bucket and keeps the
 * last PERIOD_CAPS[period] buckets. `merge` gets the bucket's start date and
 * its entries in date order. Daily returns the entries unmerged.
 */
export function bucketByPeriod<T extends { date: string }, R>(
  entries: readonly T[],
  period: ChartPeriod,
  merge: (start: string, entries: T[]) => R
): R[] {
  const buckets = new Map<string, T[]>();
  for (const entry of entries) {
    const key = periodStart(entry.date, period);
    const bucket = buckets.get(key);
    if (bucket) bucket.push(entry);
    else buckets.set(key, [entry]);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-PERIOD_CAPS[period])
    .map(([start, bucket]) => merge(start, bucket));
}

/** Last finite value (end of period), or null. */
export function lastValue(
  values: readonly (number | null | undefined)[]
): number | null {
  for (let i = values.length - 1; i >= 0; i--) {
    const v = values[i];
    if (typeof v === "number" && Number.isFinite(v)) return v;
  }
  return null;
}

/** Mean of the finite values, or null when there are none. */
export function meanValue(
  values: readonly (number | null | undefined)[]
): number | null {
  let sum = 0;
  let count = 0;
  for (const v of values) {
    if (typeof v === "number" && Number.isFinite(v)) {
      sum += v;
      count++;
    }
  }
  return count === 0 ? null : sum / count;
}

/** Sum of the finite values, or null when there are none. */
export function sumValue(
  values: readonly (number | null | undefined)[]
): number | null {
  let sum = 0;
  let count = 0;
  for (const v of values) {
    if (typeof v === "number" && Number.isFinite(v)) {
      sum += v;
      count++;
    }
  }
  return count === 0 ? null : sum;
}

/** YYYY-MM-DD of a Prisma `@db.Date` value or an ISO string. */
export function dayOf(date: Date | string): string {
  return typeof date === "string"
    ? date.slice(0, 10)
    : date.toISOString().slice(0, 10);
}

/**
 * Like bucketByPeriod for rows holding one value per symbol per day: each
 * period yields one merged row per symbol, in first-seen symbol order.
 */
export function bucketBySymbol<T extends { date: string }, R>(
  rows: readonly T[],
  period: ChartPeriod,
  symbolOf: (row: T) => string,
  merge: (start: string, symbol: string, rows: T[]) => R
): R[] {
  return bucketByPeriod(rows, period, (start, bucket) => {
    const bySymbol = new Map<string, T[]>();
    for (const row of bucket) {
      const symbol = symbolOf(row);
      const list = bySymbol.get(symbol);
      if (list) list.push(row);
      else bySymbol.set(symbol, [row]);
    }
    return [...bySymbol].map(([symbol, list]) => merge(start, symbol, list));
  }).flat();
}
