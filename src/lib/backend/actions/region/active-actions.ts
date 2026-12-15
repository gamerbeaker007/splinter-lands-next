"use server";

import { getActivityHistory } from "@/lib/backend/api/internal/region-history-cache";
import { ChartPeriod, isChartPeriod } from "@/lib/shared/chartPeriod";
import { ActivityPoint } from "@/lib/shared/historySeries";
import { FilterInput } from "@/types/filters";
import { getActiveDeedCountByRegion as getActiveDeedCountByRegionService } from "@/lib/backend/services/regionService";

/**
 * Get active deed count by region.
 */
export async function getActiveDeedCountByRegion(
  filters: FilterInput = {}
): Promise<Record<string, { active: number; inactive: number }>> {
  const result = await getActiveDeedCountByRegionService(filters);
  return result;
}

/** Active deed counts for one period (activity chart). */
export async function getActivitySeries(
  period: ChartPeriod
): Promise<ActivityPoint[]> {
  if (!isChartPeriod(period)) throw new Error("Invalid period");
  return getActivityHistory(period);
}
