"use server";

import * as history from "@/lib/backend/api/internal/resource-supply-history-cache";
import { ChartPeriod, isChartPeriod } from "@/lib/shared/chartPeriod";
import { ResourceSupplyOverview } from "@/types/resourceSupplyOverview";

/**
 * The last 90 days, one entry per day (latest-day cards and the day table).
 * Deltas and rolling means are computed on the full cached history first.
 */
export async function getRecentResourceSupply(): Promise<
  ResourceSupplyOverview[]
> {
  return history.getRecentResourceSupplyHistory();
}

/** Chart series for one period: daily, weekly, monthly or yearly. */
export async function getResourceSupplySeries(
  period: ChartPeriod
): Promise<ResourceSupplyOverview[]> {
  if (!isChartPeriod(period)) throw new Error("Invalid period");
  return history.getResourceSupplyHistory(period);
}
