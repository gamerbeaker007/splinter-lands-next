"use server";

import {
  findCurrentRentals,
  findOpenListings,
  validateListingRefs,
} from "@/lib/backend/services/marketListingCheck";
import { runOnBehalf } from "@/lib/backend/services/onBehalfService";
import { validateMarketIds } from "@/lib/backend/services/serviceBroadcastGuard";
import type { OnBehalfApproval } from "@/lib/shared/onBehalfApproval";
import {
  buildRenewRentalOnBehalfOp,
  buildRentOnBehalfOp,
} from "@/lib/shared/operations/opBuilders";
import { chunk } from "@/lib/shared/chunk";
import {
  MAX_ITEM_SIZE_IN_OPERATION,
  type MarketListingRef,
  type OnBehalfResult,
} from "@/types/landManager";

/**
 * Rents listings for the logged-in player with `sm_market_rent` ops signed by
 * the land-service account. Every check is in `runOnBehalf`.
 */
export async function rentOnBehalfOf(
  account: string,
  listings: MarketListingRef[],
  approval: OnBehalfApproval
): Promise<OnBehalfResult> {
  const invalid = validateListingRefs(listings);
  if (invalid) return { success: false, txIds: [], error: invalid };
  const marketIds = listings.map((l) => l.market_id);

  return runOnBehalf({
    account,
    action: "rent",
    items: listings.map(({ market_id }) => ({ market_id })),
    approval,
    findExisting: () => findOpenListings(listings, "rent"),
    buildOps: (service, player) =>
      chunk(marketIds, MAX_ITEM_SIZE_IN_OPERATION).map((ids) =>
        buildRentOnBehalfOp(service, player, ids)
      ),
  });
}

/** Renews cards the logged-in player already rents (`sm_market_renew_rental`). */
export async function renewRentalsOnBehalfOf(
  account: string,
  marketIds: string[],
  approval: OnBehalfApproval
): Promise<OnBehalfResult> {
  const invalid = validateMarketIds(marketIds);
  if (invalid) return { success: false, txIds: [], error: invalid };

  return runOnBehalf({
    account,
    action: "renew",
    items: marketIds.map((market_id) => ({ market_id })),
    approval,
    findExisting: findCurrentRentals,
    buildOps: (service, player) =>
      chunk(marketIds, MAX_ITEM_SIZE_IN_OPERATION).map((ids) =>
        buildRenewRentalOnBehalfOp(service, player, ids)
      ),
  });
}
