import { fetchLandResourcesPools } from "@/lib/backend/api/spl/spl-land-api";
import { getPrices } from "@/lib/backend/api/spl/spl-prices-api";
import { Prices, SplPriceData } from "@/types/price";
import type { SplLandPool } from "@/types/spl/landPools";

/**
 * An empty or missing pool still reports `dec_price: 1`; only a pool holding
 * both the resource and DEC gives a real price.
 */
function isLiquid(pool: SplLandPool): boolean {
  return (
    Number(pool.resource_quantity) > 0 &&
    Number(pool.dec_quantity) > 0 &&
    pool.dec_price > 0
  );
}

/**
 * DEC per unit: every liquid trade hub pool (`dec_price` is resource per DEC),
 * plus SPS and VOUCHER from the prices API (they have no land pool). RESEARCH
 * can't be traded, so it is worth 0. A resource without a liquid pool is left
 * out: callers treat a missing price as "unavailable".
 */
function unitDECPrices(prices: SplPriceData, pools: SplLandPool[]): Prices {
  const unitPrices: Prices = {
    RESEARCH: 0,
    SPS: prices.sps / prices.dec,
    VOUCHER: prices.voucher / prices.dec,
  };
  for (const pool of pools) {
    if (isLiquid(pool)) unitPrices[pool.token_symbol] = 1 / pool.dec_price;
  }
  return unitPrices;
}

export async function getResourceDECPrices(): Promise<Prices> {
  const [prices, pools] = await Promise.all([
    getPrices(),
    fetchLandResourcesPools(),
  ]);
  return unitDECPrices(prices, pools);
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
    prices: unitDECPrices(prices, pools),
    pools: pools.map((pool) => pool.token_symbol),
  };
}
