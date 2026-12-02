"use server";

import { getAllResourceSupplyData } from "@/lib/backend/api/internal/resource-supply-data";
import { getAllResourceTrackingdata } from "@/lib/backend/api/internal/resource-tracking-data";
import { getAllTradeHubData } from "@/lib/backend/api/internal/trade-hub-data";
import { computeResourceSupplyHistory } from "@/lib/backend/helpers/resourceSupplyOverview";
import { ResourceSupplyOverview } from "@/types/resourceSupplyOverview";

/**
 * Supply overview for every stored day. Deltas and rolling means need the
 * neighbouring days, so the whole (cached) history is always computed.
 */
export async function getAllResourceSupply(): Promise<
  ResourceSupplyOverview[]
> {
  const [supply, tracking, tradeHub] = await Promise.all([
    getAllResourceSupplyData(),
    getAllResourceTrackingdata(),
    getAllTradeHubData(),
  ]);
  return computeResourceSupplyHistory(
    supply ?? [],
    tracking ?? [],
    tradeHub ?? []
  );
}
