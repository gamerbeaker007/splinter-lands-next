// Not a server action module. Derived from the raw trade hub cache:
// recomputed only when that cache is reloaded.
import { bucketTradeHubPrices } from "@/lib/shared/tradeHubPricePeriod";
import {
  bucketTradeHubHistory,
  computeTradeHubDaily,
} from "@/lib/shared/tradeHubHistoryPeriod";
import { createDerivedCache, createPeriodCache } from "./derived-cache";
import { getAllTradeHubData } from "./trade-hub-data-cache";

const loadRaw = async () => [await getAllTradeHubData()] as const;

/** Price points per pool for one period (conversion charts). */
export const getTradeHubPriceHistory = createPeriodCache(
  "trade-hub-prices",
  loadRaw,
  ([rows], period) => bucketTradeHubPrices(rows, period)
);

// Totals (cumulative burn, 20-day SMA/EMA) need the whole daily history.
const tradeHubDaily = createDerivedCache("trade-hub-daily", loadRaw, ([rows]) =>
  computeTradeHubDaily(rows)
);

/** Burn, volume and pool series for one period (trade hub page). */
export const getTradeHubHistory = createPeriodCache(
  "trade-hub-history",
  async () => [await tradeHubDaily()] as const,
  ([daily], period) => bucketTradeHubHistory(daily, period)
);
