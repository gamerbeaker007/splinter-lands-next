import { fetchLandResourcesPools } from "@/lib/backend/api/spl/spl-land-api";
import { getPrices } from "@/lib/backend/api/spl/spl-prices-api";
import logger from "@/lib/backend/log/logger.server";
import { Prices, SplPriceData } from "@/types/price";
import type { SplLandPool } from "@/types/spl/landPools";

function getPrice(
  landResourcePrices: Prices,
  prices: SplPriceData,
  token: string
): number {
  if (token === "RESEARCH") return 0;
  if (token === "SPS" || token === "VOUCHER") {
    return prices[token === "SPS" ? "sps" : "voucher"] / prices.dec;
  }

  const price = landResourcePrices[token];
  if (!Number.isFinite(price) || price <= 0) {
    throw new Error(`Missing dec_price for token ${token}`);
  }
  return 1 / price;
}

type PriceOptions = {
  requireLiquidity?: boolean;
  requireLiquidityFor?: readonly string[];
  /**
   * Also price every trade hub pool (magical resources, ores, refined, ...).
   * Extra pools without liquidity are skipped instead of failing the call.
   */
  allPools?: boolean;
};

export async function getResourceDECPrices(
  keys?: readonly string[],
  options?: PriceOptions
) {
  const [prices, pools] = await Promise.all([
    getPrices(),
    fetchLandResourcesPools(),
  ]);
  return unitDECPrices(prices, pools, keys, options);
}

/**
 * Every trade hub pool symbol (liquid or not) with the DEC prices of the ones
 * that can be priced, from a single pools read.
 */
export async function getTradeHubPrices(): Promise<{
  prices: Prices;
  pools: string[];
}> {
  const [prices, pools] = await Promise.all([
    getPrices(),
    fetchLandResourcesPools(),
  ]);
  return {
    prices: unitDECPrices(prices, pools, undefined, { allPools: true }),
    pools: pools.map((pool) => pool.token_symbol),
  };
}

function unitDECPrices(
  prices: SplPriceData,
  pools: SplLandPool[],
  keys?: readonly string[],
  options?: PriceOptions
): Prices {
  const landPrices: Prices = Object.fromEntries(
    pools.map((pool) => [pool.token_symbol, pool.dec_price])
  );
  const auraPool = pools.find((pool) => pool.token_symbol === "AURA");
  const auraReserve = Number(auraPool?.resource_quantity);
  const decReserve = Number(auraPool?.dec_quantity);
  const auraAvailable =
    !!auraPool &&
    Number.isFinite(auraReserve) &&
    auraReserve > 0 &&
    Number.isFinite(decReserve) &&
    decReserve > 0 &&
    Number.isFinite(auraPool.dec_price) &&
    auraPool.dec_price > 0;

  const baseKeys = keys ?? [
    "GRAIN",
    "WOOD",
    "STONE",
    "IRON",
    "RESEARCH",
    "AURA",
    "SPS",
    "VOUCHER",
  ];
  const extraPoolKeys = options?.allPools
    ? pools
        .map((pool) => pool.token_symbol)
        .filter((symbol) => !baseKeys.includes(symbol))
    : [];

  const unitPrices: Prices = {};
  for (const key of [...baseKeys, ...extraPoolKeys]) {
    if (
      (options?.requireLiquidity ||
        options?.requireLiquidityFor?.includes(key) ||
        extraPoolKeys.includes(key)) &&
      key !== "RESEARCH" &&
      key !== "SPS" &&
      key !== "VOUCHER"
    ) {
      const pool = pools.find((item) => item.token_symbol === key);
      const resourceReserve = Number(pool?.resource_quantity);
      const poolDecReserve = Number(pool?.dec_quantity);
      if (
        !pool ||
        !Number.isFinite(resourceReserve) ||
        resourceReserve <= 0 ||
        !Number.isFinite(poolDecReserve) ||
        poolDecReserve <= 0 ||
        !Number.isFinite(pool.dec_price) ||
        pool.dec_price <= 0
      ) {
        logger.warn(
          `${key} price unavailable: the trade hub pool is missing, empty, or invalid`
        );
        continue;
      }
    }
    if (key === "AURA" && !auraAvailable) {
      logger.warn(
        "AURA price unavailable: the trade hub pool is missing, empty, or invalid"
      );
      continue;
    }
    unitPrices[key] = getPrice(landPrices, prices, key);
  }
  return unitPrices;
}
