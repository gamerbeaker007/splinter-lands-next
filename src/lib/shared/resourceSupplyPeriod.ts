import {
  bucketByPeriod,
  ChartPeriod,
  lastValue,
  meanValue,
  sumValue,
} from "@/lib/shared/chartPeriod";
import { resourceRank } from "@/lib/shared/resourceGroups";
import {
  ResourceSupplyOverview,
  ResourceSupplyRow,
} from "@/types/resourceSupplyOverview";

/**
 * Groups the daily supply history into periods, keyed by the period's first
 * day. Daily metrics (deltas, 7-day means) are computed on the daily rows
 * before this, so nothing here needs neighbouring periods.
 *
 * - Supply (a balance): end-of-period value.
 * - Rates (production, consumption): mean per day over the period.
 * - net_change: summed, i.e. the measured change over the period.
 */
export function bucketResourceSupply(
  daily: readonly ResourceSupplyOverview[],
  period: ChartPeriod
): ResourceSupplyOverview[] {
  return bucketByPeriod(daily, period, (start, days) => {
    if (period === "daily") return days[0];

    const symbols = [
      ...new Set(days.flatMap((d) => Object.keys(d.resource))),
    ].sort((a, b) => resourceRank(a) - resourceRank(b) || a.localeCompare(b));
    const resource: Record<string, ResourceSupplyRow> = {};
    for (const symbol of symbols) {
      const rows = days
        .map((d) => d.resource[symbol])
        .filter((r): r is ResourceSupplyRow => r !== undefined);
      const last = rows.at(-1)!;
      const pick = (field: keyof ResourceSupplyRow) =>
        rows.map((r) => r[field] as number | null);
      resource[symbol] = {
        kind: last.kind,
        supply: lastValue(pick("supply")),
        trade_hub_supply: lastValue(pick("trade_hub_supply")),
        total_supply: lastValue(pick("total_supply")),
        daily_production: meanValue(pick("daily_production")),
        worksite_consume: meanValue(pick("worksite_consume")),
        consumes: last.consumes,
        net_change: sumValue(pick("net_change")),
        window_production: meanValue(pick("window_production")),
        window_worksite_consume: meanValue(pick("window_worksite_consume")),
        implied_consume: meanValue(pick("implied_consume")),
        implied_consume_7d: meanValue(pick("implied_consume_7d")),
        other_consume_7d: meanValue(pick("other_consume_7d")),
        days_7d: last.days_7d,
      };
    }
    return { date: start, resource };
  });
}
