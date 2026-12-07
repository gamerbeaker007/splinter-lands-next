// Not a server action module: forced reloads and invalidation must not be
// callable from the browser. The burn action reads through this cache.
import { DailyBurnedTokenBalance } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import logger from "../../log/logger.server";

const cache = globalThis as unknown as {
  __burnCache: DailyBurnedTokenBalance[] | null;
  __burnPromise: Promise<DailyBurnedTokenBalance[]> | null;
};

cache.__burnCache ??= null;
cache.__burnPromise ??= null;

/** Every daily burned token balance, oldest first. */
export async function getAllBurnData(
  forceWait: boolean = false
): Promise<DailyBurnedTokenBalance[]> {
  if (forceWait) cache.__burnCache = null;
  if (cache.__burnCache) return cache.__burnCache;
  if (cache.__burnPromise) return cache.__burnPromise;

  logger.info("🔄 Fetching burned token balances from database...");
  cache.__burnPromise = prisma.dailyBurnedTokenBalance.findMany({
    orderBy: [{ date: "asc" }, { player: "asc" }, { token: "asc" }],
  });
  try {
    cache.__burnCache = await cache.__burnPromise;
  } finally {
    cache.__burnPromise = null;
  }
  logger.info(`✅ Cached ${cache.__burnCache.length} burned token balances`);
  return cache.__burnCache;
}

export async function invalidateBurnDataCache(): Promise<void> {
  logger.info("🗑️ Invalidating burned token balance cache");
  cache.__burnCache = null;
  cache.__burnPromise = null;
}
