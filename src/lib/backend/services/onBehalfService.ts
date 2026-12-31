/**
 * The one path to an operation signed by the land-service account —
 * server-side only. Does NOT have the "use server" directive.
 */
import { requireFreshPlayer } from "@/lib/backend/auth/requireFreshPlayer";
import { verifyOnBehalfApproval } from "@/lib/backend/auth/verifyOnBehalfApproval";
import logger from "@/lib/backend/log/logger.server";
import type {
  OnBehalfAction,
  OnBehalfApproval,
  OnBehalfItem,
} from "@/lib/shared/onBehalfApproval";
import type { OnBehalfResult } from "@/types/landManager";
import type { Operation } from "@hiveio/dhive";
import { broadcastOpsAsService } from "./hiveBroadcastService";
import {
  validateMarketIds,
  withServiceBroadcastSlot,
} from "./serviceBroadcastGuard";
import {
  getPurchaseAuthorityInfo,
  getRentalAuthorityInfo,
  getServiceAccount,
  isServiceBroadcastConfigured,
} from "./splAuthorityService";

interface OnBehalfRequest {
  /** The account the calling tab acts for: compared, never trusted. */
  account: string;
  action: OnBehalfAction;
  items: OnBehalfItem[];
  approval: OnBehalfApproval;
  /** The ids among `items` that really exist, read live from SPL. */
  findExisting: (player: string) => Promise<Set<string>>;
  buildOps: (service: string, player: string) => [string, object][];
}

const fail = (error: string): OnBehalfResult => ({
  success: false,
  txIds: [],
  error,
});

/**
 * Checks, in this order, before anything is signed:
 *  1. the SPL token, live with SPL, and that it is the calling tab's account
 *  2. the listing ids' format and number
 *  3. the player's posting-key signature under exactly this action
 *  4. the authority the player granted on SPL
 *  5. that every listing exists
 */
export async function runOnBehalf({
  account,
  action,
  items,
  approval,
  findExisting,
  buildOps,
}: OnBehalfRequest): Promise<OnBehalfResult> {
  const verified = await requireFreshPlayer(account);
  if (!verified) {
    return fail(`Not logged in as @${account}. Reload the page and try again.`);
  }
  const player = verified.toLowerCase();

  const service = getServiceAccount();
  if (!service || !isServiceBroadcastConfigured()) {
    return fail("Land-service account is not configured on the server.");
  }

  const marketIds = items.map((i) => i.market_id);
  const invalid = validateMarketIds(marketIds);
  if (invalid) return fail(invalid);
  if (marketIds.length === 0) return fail("No market IDs.");

  let refused: string | null;
  try {
    refused = await verifyOnBehalfApproval(player, action, items, approval);
  } catch (error) {
    logger.warn(
      `[on-behalf] signature check failed for ${player}: ${error instanceof Error ? error.message : error}`
    );
    refused = "Could not check your signature with Hive. Please try again.";
  }
  if (refused) return fail(refused);

  const authority = action === "buy" ? "purchase" : "rental";
  const { authorized } =
    authority === "rental"
      ? await getRentalAuthorityInfo(player)
      : await getPurchaseAuthorityInfo(player);
  if (!authorized) {
    return fail(
      `@${service} does not have ${authority} authority for @${player}. Grant it at https://splinterlands.com/?p=account_security and refresh.`
    );
  }

  const result = await withServiceBroadcastSlot(player, async () => {
    let existing: Set<string>;
    try {
      existing = await findExisting(player);
    } catch (error) {
      logger.warn(
        `[on-behalf] listing check failed for ${player}: ${error instanceof Error ? error.message : error}`
      );
      return fail(
        "Could not check the listings with Splinterlands. Nothing was sent, please try again."
      );
    }
    const missing = marketIds.filter((id) => !existing.has(id)).length;
    if (missing > 0) {
      return fail(
        `${missing} of ${marketIds.length} listings are no longer available. Nothing was sent, search again.`
      );
    }
    return broadcastOpsAsService(buildOps(service, player) as Operation[]);
  });
  return (
    result ?? fail("Another buy or rent is still running. Try again shortly.")
  );
}
