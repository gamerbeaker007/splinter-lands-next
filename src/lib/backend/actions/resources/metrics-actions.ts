"use server";

import { getHarvestPPHistory } from "@/lib/backend/api/internal/region-history-cache";
import { ChartPeriod, isChartPeriod } from "@/lib/shared/chartPeriod";
import { HarvestPPPoint } from "@/lib/shared/historySeries";

/** Boosted harvest PP per resource for one period. */
export async function getHarvestPPSeries(
  period: ChartPeriod
): Promise<HarvestPPPoint[]> {
  if (!isChartPeriod(period)) throw new Error("Invalid period");
  return getHarvestPPHistory(period);
}
