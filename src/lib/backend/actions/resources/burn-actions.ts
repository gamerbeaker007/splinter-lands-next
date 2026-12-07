"use server";

import { getBurnHistory } from "@/lib/backend/api/internal/region-history-cache";
import { ChartPeriod, isChartPeriod } from "@/lib/shared/chartPeriod";
import { BurnHistory } from "@/lib/shared/historySeries";

/**
 * Burned token balances: the latest day for the overview cards and the chart
 * series for one period. Served from a cache the refresh route reloads.
 */
export async function getBurnedBalances(
  period: ChartPeriod
): Promise<BurnHistory> {
  if (!isChartPeriod(period)) throw new Error("Invalid period");
  return getBurnHistory(period);
}
