// Not a server action module. Derived from the raw resource supply, tracking
// and trade hub caches: recomputed only when one of them is reloaded.
import { ChartPeriod, PERIOD_CAPS } from "@/lib/shared/chartPeriod";
import { bucketResourceSupply } from "@/lib/shared/resourceSupplyPeriod";
import { ResourceSupplyOverview } from "@/types/resourceSupplyOverview";
import { computeResourceSupplyHistory } from "../../helpers/resourceSupplyOverview";
import { createDerivedCache, createPeriodCache } from "./derived-cache";
import { getAllResourceSupplyData } from "./resource-supply-data-cache";
import { getAllResourceTrackingdata } from "./resource-tracking-data-cache";
import { getAllTradeHubData } from "./trade-hub-data-cache";

// Each raw array is a dependency: the same object until its cache reloads.
const dailyHistory = createDerivedCache(
  "resource-supply-daily",
  () =>
    Promise.all([
      getAllResourceSupplyData(),
      getAllResourceTrackingdata(),
      getAllTradeHubData(),
    ] as const),
  ([supply, tracking, tradeHub]) =>
    computeResourceSupplyHistory(supply, tracking, tradeHub)
);

// Keyed on the daily history: it is the same array until a raw cache reloads.
const periodHistory = createPeriodCache(
  "resource-supply-period",
  async () => [await dailyHistory()] as const,
  ([daily], period) => bucketResourceSupply(daily, period)
);

/** The last PERIOD_CAPS.daily days, unaggregated (cards and day table). */
export async function getRecentResourceSupplyHistory(): Promise<
  ResourceSupplyOverview[]
> {
  return (await dailyHistory()).slice(-PERIOD_CAPS.daily);
}

/** Chart series for one period, capped at PERIOD_CAPS[period] points. */
export async function getResourceSupplyHistory(
  period: ChartPeriod
): Promise<ResourceSupplyOverview[]> {
  return periodHistory(period);
}
