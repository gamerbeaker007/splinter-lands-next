import {
  bucketBySymbol,
  ChartPeriod,
  dayOf,
  lastValue,
} from "@/lib/shared/chartPeriod";

/** The trade hub fields the conversion charts plot, one per pool per point. */
export type TradeHubPricePoint = {
  date: string;
  token_symbol: string;
  factor: number | null;
  resource_price: number;
  dec_price: number;
  dec_usd_value: number;
};

type PriceRow = Omit<TradeHubPricePoint, "date"> & { date: Date | string };

/**
 * Date-sorted daily trade hub rows → price points per period, keyed by the
 * period's first day. Prices are levels: each pool's end-of-period values.
 */
export function bucketTradeHubPrices(
  rows: readonly PriceRow[],
  period: ChartPeriod
): TradeHubPricePoint[] {
  const daily = rows.map((row) => ({ ...row, date: dayOf(row.date) }));
  return bucketBySymbol(
    daily,
    period,
    (row) => row.token_symbol,
    (date, token_symbol, list) => {
      const last = list.at(-1)!;
      return {
        date,
        token_symbol,
        factor: lastValue(list.map((r) => r.factor)),
        resource_price: last.resource_price,
        dec_price: last.dec_price,
        dec_usd_value: last.dec_usd_value,
      };
    }
  );
}
