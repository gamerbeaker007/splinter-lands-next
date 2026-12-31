"use server";

import {
  findOpenListings,
  validateListingRefs,
} from "@/lib/backend/services/marketListingCheck";
import { runOnBehalf } from "@/lib/backend/services/onBehalfService";
import { validatePrices } from "@/lib/backend/services/serviceBroadcastGuard";
import type { OnBehalfApproval } from "@/lib/shared/onBehalfApproval";
import { buildMarketPurchaseOnBehalfOp } from "@/lib/shared/operations/opBuilders";
import { chunk } from "@/lib/shared/chunk";
import {
  MAX_ITEM_SIZE_IN_OPERATION,
  type MarketListingRef,
  type OnBehalfResult,
} from "@/types/landManager";

export interface PurchaseItem extends MarketListingRef {
  /** Listing price in DEC — summed per broadcast chunk for the op's `price`. */
  price_dec: number;
}

/**
 * Buys listings for the logged-in player with `sm_market_purchase` ops signed
 * by the land-service account. Every check is in `runOnBehalf`.
 *
 * Each op carries a `price` equal to the summed DEC of its items, guarding
 * against listing price changes between plan and broadcast.
 */
export async function purchaseOnBehalfOf(
  account: string,
  items: PurchaseItem[],
  approval: OnBehalfApproval
): Promise<OnBehalfResult> {
  const invalid =
    validateListingRefs(items) ?? validatePrices(items.map((i) => i.price_dec));
  if (invalid) return { success: false, txIds: [], error: invalid };

  return runOnBehalf({
    account,
    action: "buy",
    items,
    approval,
    findExisting: () => findOpenListings(items, "sell"),
    buildOps: (service, player) =>
      chunk(items, MAX_ITEM_SIZE_IN_OPERATION).map((group) =>
        buildMarketPurchaseOnBehalfOp(
          service,
          player,
          group.map((i) => i.market_id),
          group.reduce((sum, i) => sum + i.price_dec, 0)
        )
      ),
  });
}
