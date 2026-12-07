// Not a server action module. Period series derived from the raw resource
// tracking, active and burn caches: recomputed only when those caches reload.
import {
  bucketActivity,
  bucketBurnBalances,
  bucketHarvestPP,
} from "@/lib/shared/historySeries";
import { getAllActiveData } from "./active-data-cache";
import { getAllBurnData } from "./burn-data-cache";
import { createPeriodCache } from "./derived-cache";
import { getAllResourceTrackingdata } from "./resource-tracking-data-cache";

export const getHarvestPPHistory = createPeriodCache(
  "harvest-pp",
  async () => [await getAllResourceTrackingdata()] as const,
  ([rows], period) => bucketHarvestPP(rows, period)
);

export const getActivityHistory = createPeriodCache(
  "activity",
  async () => [await getAllActiveData()] as const,
  ([rows], period) => bucketActivity(rows, period)
);

export const getBurnHistory = createPeriodCache(
  "burn",
  async () => [await getAllBurnData()] as const,
  ([rows], period) => bucketBurnBalances(rows, period)
);
