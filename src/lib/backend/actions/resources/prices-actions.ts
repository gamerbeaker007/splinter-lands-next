"use server";
import { getCachedSplPriceData } from "@/lib/backend/services/tokenService";
import { Prices, SplPriceData } from "@/types/price";
import { cacheLife } from "next/cache";
import {
  getResourceDECPrices,
  getTradeHubPrices,
} from "../../helpers/resourcePrices";

/**
 * Get resource prices with hourly cache.
 */
export async function getActualResourcePrices(): Promise<Prices> {
  "use cache";
  cacheLife("seconds");

  const data = await getResourceDECPrices();
  return data;
}

/**
 * Every trade hub pool symbol and the DEC price of each liquid one (plus SPS
 * and VOUCHER), for the resource conversion page. Shared by every visitor
 * (server cache).
 */
export async function getTradeHubResourcePrices(): Promise<{
  prices: Prices;
  pools: string[];
}> {
  "use cache";
  cacheLife("seconds");

  return getTradeHubPrices();
}

/**
 * Get token prices with hourly cache.
 */
export async function getTokenPrices(): Promise<SplPriceData> {
  const data = await getCachedSplPriceData(false);

  // Convert Prices to SplPriceData
  const splPriceData: SplPriceData = {
    hive: data.hive ?? 0,
    hbd: data.hbd ?? 0,
    sps: data.sps ?? 0,
    dec: data.dec ?? 0,
    voucher: data.voucher ?? 0,
  };

  return splPriceData;
}
