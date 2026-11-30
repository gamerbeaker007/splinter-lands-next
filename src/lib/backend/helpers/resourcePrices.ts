import { fetchLandResourcesPools } from "@/lib/backend/api/spl/spl-land-api";
import { getPrices } from "@/lib/backend/api/spl/spl-prices-api";
import logger from "@/lib/backend/log/logger.server";
import { Prices, SplPriceData } from "@/types/price";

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

export async function getResourceDECPrices(
  keys?: readonly string[],
  options?: {
    requireLiquidity?: boolean;
    requireLiquidityFor?: readonly string[];
  }
) {
  const [prices, pools] = await Promise.all([
    getPrices(),
    fetchLandResourcesPools(),
  ]);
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

  const unitPrices: Prices = {};
  for (const key of keys ?? [
    "GRAIN",
    "WOOD",
    "STONE",
    "IRON",
    "RESEARCH",
    "AURA",
    "SPS",
    "VOUCHER",
  ]) {
    if (
      (options?.requireLiquidity ||
        options?.requireLiquidityFor?.includes(key)) &&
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
